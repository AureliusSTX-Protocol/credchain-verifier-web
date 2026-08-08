import type { FastifyInstance } from "fastify";
import { query } from "../db/pool.js";

export async function eventRoutes(app: FastifyInstance) {
  app.get("/events", async (req, reply) => {
    const q = req.query as Record<string, string>;
    const cursor = q.cursor;
    const limit = Math.min(parseInt(q.limit || "50"), 100);
    const offset = cursor ? parseInt(cursor, 10) : 0;
    const communityId = q.community_id ? BigInt(q.community_id) : null;
    const member = q.member || null;

    let where = "WHERE 1=1";
    const params: unknown[] = [];
    let idx = 1;

    if (communityId !== null) {
      where += ` AND community_id = $${idx++}`;
      params.push(Number(communityId));
    }
    if (member) {
      where += ` AND member = $${idx++}`;
      params.push(member);
    }

    params.push(limit + 1, offset);

    const result = await query(
      `SELECT id, event_id, event_type, community_id, member, admin, role, old_role, expires_at, wasm_hash, ledger, tx_hash, indexed_at
       FROM contract_events ${where} ORDER BY ledger DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      params,
    );

    const hasMore = result.rows.length > limit;
    const data = result.rows.slice(0, limit);

    reply.send({
      data: data.map((r) => ({
        id: String(r.id),
        type: r.event_type,
        communityId: r.community_id ? Number(r.community_id) : null,
        member: r.member,
        admin: r.admin,
        role: r.role,
        oldRole: r.old_role,
        expiresAt: r.expires_at ? Number(r.expires_at) : null,
        wasmHash: r.wasm_hash,
        ledger: r.ledger,
        timestamp: r.indexed_at,
      })),
      cursor: hasMore ? String(offset + limit) : undefined,
      hasMore,
    });
  });
}
