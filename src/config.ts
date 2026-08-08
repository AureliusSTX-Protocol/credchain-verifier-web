import "dotenv/config";

function requireEnv(name: string): string {
  const val = process.env[name];
  if (!val) throw new Error(`Missing env var: ${name}`);
  return val;
}

const network = process.env.STELLAR_NETWORK || "testnet";

export const config = {
  network,
  rpcUrl: requireEnv("STELLAR_RPC_URL"),
  contractId: requireEnv("STELLAR_CONTRACT_ID"),
  readSourceAccount: process.env.STELLAR_READ_SOURCE_ACCOUNT || "",
  databaseUrl: requireEnv("DATABASE_URL"),
  port: parseInt(process.env.API_PORT || "3001", 10),
  host: process.env.API_HOST || "0.0.0.0",
  indexerPollIntervalMs: parseInt(process.env.INDEXER_POLL_INTERVAL_MS || "5000", 10),
  indexerStartLedger: parseInt(process.env.INDEXER_START_LEDGER || "0", 10),
  discordWebhookSecret: process.env.DISCORD_WEBHOOK_SECRET || "changeme",
  logLevel: process.env.LOG_LEVEL || "info",
};
