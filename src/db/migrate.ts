import fs from "node:fs";
import path from "node:path";
import { pool } from "./pool.js";
import { config } from "../config.js";

async function migrate() {
  const sql = fs.readFileSync(path.join(import.meta.dirname, "schema.sql"), "utf-8");
  console.log("Running migrations...");
  await pool.query(sql);

  await pool.query(`
    INSERT INTO indexer_checkpoints (id, latest_ledger)
    VALUES (1, $1)
    ON CONFLICT (id) DO NOTHING
  `, [config.indexerStartLedger]);

  if (process.argv.includes("--seed")) {
    console.log("Seeding test data...");
    await pool.query(`
      INSERT INTO communities (community_id, admin, name, created_at)
      VALUES (1, 'GDEMOADMINEXAMPLE', 'Demo Community', 0)
      ON CONFLICT (community_id) DO NOTHING
    `);
  }

  console.log("Migrations complete.");
  await pool.end();
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
