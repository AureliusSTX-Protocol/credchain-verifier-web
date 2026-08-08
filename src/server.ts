import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { config } from "./config.js";
import { healthRoutes } from "./routes/health.js";
import { communityRoutes } from "./routes/communities.js";
import { eventRoutes } from "./routes/events.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { authRoutes } from "./routes/auth.js";

const app = Fastify({ logger: { level: config.logLevel } });

await app.register(cors, { origin: true });
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });

await app.register(healthRoutes);
await app.register(communityRoutes);
await app.register(eventRoutes);
await app.register(webhookRoutes);
await app.register(authRoutes);

try {
  await app.listen({ port: config.port, host: config.host });
  console.log(`StellarPass API running on ${config.host}:${config.port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

export default app;
