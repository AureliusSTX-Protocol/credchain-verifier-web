import type { FastifyInstance } from "fastify";
import { query } from "../db/pool.js";
import crypto from "node:crypto";

export async function authRoutes(app: FastifyInstance) {
  app.post("/auth/challenge", async (req, reply) => {
    const { wallet } = req.body as { wallet: string };
    if (!wallet) {
      reply.code(400);
      return { error: "wallet required" };
    }

    const challenge = `stellarpass-auth-${crypto.randomBytes(32).toString("hex")}`;
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await query(
      "INSERT INTO wallet_challenges (wallet, challenge, expires_at) VALUES ($1, $2, $3)",
      [wallet, challenge, expiresAt],
    );

    reply.send({ challenge, expiresAt: expiresAt.toISOString() });
  });

  app.post("/auth/verify", async (req, reply) => {
    const { wallet, challenge, signature } = req.body as { wallet: string; challenge: string; signature: string };
    if (!wallet || !challenge || !signature) {
      reply.code(400);
      return { error: "wallet, challenge, and signature required" };
    }

    const result = await query(
      "SELECT id FROM wallet_challenges WHERE wallet = $1 AND challenge = $2 AND expires_at > NOW() AND consumed = FALSE",
      [wallet, challenge],
    );

    if (result.rows.length === 0) {
      reply.code(401);
      return { error: "Invalid or expired challenge" };
    }

    await query("UPDATE wallet_challenges SET consumed = TRUE WHERE id = $1", [result.rows[0].id]);

    const token = crypto.randomBytes(48).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await query(
      `INSERT INTO wallet_sessions (wallet, token, expires_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (wallet) DO UPDATE SET token = $2, expires_at = $3`,
      [wallet, token, expiresAt],
    );

    reply.send({ token, expiresAt: expiresAt.toISOString() });
  });
}
