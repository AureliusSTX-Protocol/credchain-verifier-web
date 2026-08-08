import type { FastifyInstance } from "fastify";
import { query } from "../db/pool.js";
import { config } from "../config.js";

export async function webhookRoutes(app: FastifyInstance) {
  app.post("/webhooks/discord/verify", async (req, reply) => {
    const secret = req.headers["x-webhook-secret"];
    if (!secret || secret !== config.discordWebhookSecret) {
      reply.code(401);
      return { error: "Invalid webhook secret" };
    }

    const body = req.body as { wallet: string; community_id: number; guild_id?: string };

    if (!body.wallet || !body.community_id) {
      reply.code(400);
      return { error: "wallet and community_id required" };
    }

    const { rpc: stellarRpc } = await import("@stellar/stellar-sdk");
    const rpcServer = new stellarRpc.Server(config.rpcUrl);

    try {
      const result = await rpcServer.queryContract<boolean>(
        config.contractId,
        "has_access",
        { member: body.wallet, community_id: body.community_id },
      );
      const hasAccess = result.isReadCall && result.result === true;

      await query(
        `INSERT INTO webhook_verification_logs (community_id, wallet, guild_id, has_access, verification_source)
         VALUES ($1, $2, $3, $4, 'chain')`,
        [body.community_id, body.wallet, body.guild_id || null, hasAccess],
      );

      reply.send({
        communityId: body.community_id,
        wallet: body.wallet,
        hasAccess,
        role: hasAccess ? "member" : null,
        source: "chain",
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      reply.code(502);
      return { error: "Chain verification failed" };
    }
  });
}
