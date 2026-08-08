import type { FastifyInstance } from "fastify";
import { query } from "../db/pool.js";

export async function communityRoutes(app: FastifyInstance) {
  app.get("/communities", async (req, reply) => {
    const cursor = (req.query as { cursor?: string }).cursor;
    const limit = Math.min(parseInt((req.query as { limit?: string }).limit || "50"), 100);
    const offset = cursor ? parseInt(cursor, 10) : 0;

    const result = await query(
      `SELECT c.community_id, c.admin, c.name, c.created_at,
              cm.description, cm.image_url, cm.external_url, cm.display_settings
       FROM communities c
       LEFT JOIN community_metadata cm ON c.community_id = cm.community_id
       ORDER BY c.community_id ASC
       LIMIT $1 OFFSET $2`,
      [limit + 1, offset],
    );

    const hasMore = result.rows.length > limit;
    const data = result.rows.slice(0, limit);
    const nextCursor = hasMore ? String(offset + limit) : undefined;

    reply.send({
      data: data.map((r) => ({
        id: Number(r.community_id),
        admin: r.admin,
        name: r.name,
        created_at: Number(r.created_at),
        description: r.description,
        image_url: r.image_url,
        external_url: r.external_url,
      })),
      cursor: nextCursor,
      hasMore,
    });
  });

  app.get("/communities/:id", async (req, reply) => {
    const id = parseInt((req.params as { id: string }).id, 10);
    const result = await query(
      `SELECT c.community_id, c.admin, c.name, c.created_at,
              cm.description, cm.image_url, cm.external_url, cm.display_settings
       FROM communities c
       LEFT JOIN community_metadata cm ON c.community_id = cm.community_id
       WHERE c.community_id = $1`,
      [id],
    );

    if (result.rows.length === 0) {
      reply.code(404);
      return { error: "Community not found" };
    }

    const row = result.rows[0];
    reply.send({
      id: Number(row.community_id),
      admin: row.admin,
      name: row.name,
      created_at: Number(row.created_at),
      description: row.description,
      image_url: row.image_url,
      external_url: row.external_url,
    });
  });

  app.get("/communities/:id/members/:wallet/access", async (req, reply) => {
    const communityId = parseInt((req.params as { id: string }).id, 10);
    const wallet = (req.params as { wallet: string }).wallet;
    const consistency = ((req.query as { consistency?: string }).consistency || "indexed");

    if (consistency === "chain") {
      const { rpc as stellarRpc } = await import("@stellar/stellar-sdk");
      const { config } = await import("../config.js");
      const rpcServer = new stellarRpc.Server(config.rpcUrl);
      try {
        const result = await rpcServer.queryContract<{
          role: { role: string; expires_at: number | null; revoked: boolean; updated_at: number } | null;
        }>(config.contractId, "get_role", { member: wallet, community_id: communityId });
        const hasAccess = result.isReadCall && result.result !== null && !result.result.role.revoked;
        return {
          communityId,
          wallet,
          hasAccess: false,
          role: null,
          expiresAt: null,
          revoked: false,
          source: "chain",
          checkedAt: new Date().toISOString(),
        };
      } catch {
        /* fall through to indexed */
      }
    }

    const result = await query(
      `SELECT role, expires_at, revoked, updated_at FROM memberships
       WHERE community_id = $1 AND member = $2`,
      [communityId, wallet],
    );

    if (result.rows.length === 0) {
      return {
        communityId,
        wallet,
        hasAccess: false,
        role: null,
        expiresAt: null,
        revoked: false,
        source: "indexed",
        indexedLedger: (await query("SELECT latest_ledger FROM indexer_checkpoints WHERE id = 1")).rows[0]?.latest_ledger,
        checkedAt: new Date().toISOString(),
      };
    }

    const row = result.rows[0];
    const hasAccess = !row.revoked && (!row.expires_at || row.expires_at > Math.floor(Date.now() / 1000));
    const cp = await query("SELECT latest_ledger FROM indexer_checkpoints WHERE id = 1");

    reply.send({
      communityId,
      wallet,
      hasAccess,
      role: row.role,
      expiresAt: row.expires_at ? Number(row.expires_at) : null,
      revoked: row.revoked,
      source: "indexed" as const,
      indexedLedger: Number(cp.rows[0]?.latest_ledger || 0),
      checkedAt: new Date().toISOString(),
    });
  });

  app.patch("/communities/:id/metadata", async (req, reply) => {
    const communityId = parseInt((req.params as { id: string }).id, 10);
    const body = req.body as { description?: string; image_url?: string; external_url?: string };
    const auth = req.headers.authorization;

    if (!auth || !auth.startsWith("Bearer ")) {
      reply.code(401);
      return { error: "Unauthorized" };
    }

    const session = await query(
      "SELECT wallet FROM wallet_sessions WHERE token = $1 AND expires_at > NOW()",
      [auth.slice(7)],
    );
    if (session.rows.length === 0) {
      reply.code(401);
      return { error: "Invalid or expired session" };
    }

    const community = await query("SELECT admin FROM communities WHERE community_id = $1", [communityId]);
    if (community.rows.length === 0) {
      reply.code(404);
      return { error: "Community not found" };
    }

    if (community.rows[0].admin !== session.rows[0].wallet) {
      reply.code(403);
      return { error: "Not community admin" };
    }

    await query(
      `INSERT INTO community_metadata (community_id, description, image_url, external_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (community_id) DO UPDATE
       SET description = $2, image_url = $3, external_url = $4, updated_at = NOW()`,
      [communityId, body.description || null, body.image_url || null, body.external_url || null],
    );

    reply.send({ ok: true });
  });
}
