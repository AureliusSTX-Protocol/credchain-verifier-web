import type { FastifyInstance } from "fastify";
import { query } from "../db/pool.js";
import { getIndexerStatus } from "../indexer/worker.js";
import { config } from "../config.js";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (_req, reply) => {
    const indexer = await getIndexerStatus();
    let dbHealthy = false;
    try {
      await query("SELECT 1");
      dbHealthy = true;
    } catch { /* */ }

    reply.send({
      healthy: dbHealthy,
      indexer,
      contractId: config.contractId,
      network: config.network,
    });
  });
}
