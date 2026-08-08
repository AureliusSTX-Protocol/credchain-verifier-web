import { rpc as stellarRpc, scValToNative } from "@stellar/stellar-sdk";
import { query } from "../db/pool.js";
import { config } from "../config.js";

const rpcServer = new stellarRpc.Server(config.rpcUrl);

export interface IndexerStatus {
  latestLedger: number;
  latestTimestamp: string;
  lag: number;
}

export async function getIndexerStatus(): Promise<IndexerStatus> {
  const result = await query(
    "SELECT latest_ledger, latest_timestamp FROM indexer_checkpoints WHERE id = 1",
  );
  const row = result.rows[0];
  const checkpointLedger = row ? Number(row.latest_ledger) : 0;
  const latestTimestamp = row?.latest_timestamp || new Date().toISOString();

  let latestNetworkLedger = 0;
  try {
    const ledger = await rpcServer.getLatestLedger();
    latestNetworkLedger = ledger.sequence;
  } catch { /* offline */ }

  return {
    latestLedger: checkpointLedger,
    latestTimestamp,
    lag: Math.max(0, latestNetworkLedger - checkpointLedger),
  };
}

export async function upsertCheckpoint(ledger: number) {
  await query(
    `UPDATE indexer_checkpoints SET latest_ledger = $1, latest_timestamp = NOW(), updated_at = NOW() WHERE id = 1`,
    [ledger],
  );
}

export async function storeEvent(raw: {
  eventId: string;
  type: string;
  data: Record<string, unknown>;
  ledger: number;
  txHash?: string;
}) {
  const fields: Record<string, unknown> = {
    community_id: raw.data.community_id,
    member: raw.data.member,
    admin: raw.data.admin,
    role: raw.data.role,
    old_role: raw.data.old_role,
    expires_at: raw.data.expires_at,
    wasm_hash: raw.data.wasm_hash,
  };

  await query(
    `INSERT INTO contract_events (event_id, event_type, community_id, member, admin, role, old_role, expires_at, wasm_hash, ledger, tx_hash, raw_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (event_id) DO NOTHING`,
    [
      raw.eventId,
      raw.type,
      fields.community_id ? Number(fields.community_id) : null,
      fields.member ? String(fields.member) : null,
      fields.admin ? String(fields.admin) : null,
      fields.role ? String(fields.role) : null,
      fields.old_role ? String(fields.old_role) : null,
      fields.expires_at ? Number(fields.expires_at) : null,
      fields.wasm_hash ? String(fields.wasm_hash) : null,
      raw.ledger,
      raw.txHash || null,
      JSON.stringify(raw.data),
    ],
  );
}

export async function applyEventToProjection(event: {
  type: string;
  data: Record<string, unknown>;
}) {
  const d = event.data;

  switch (event.type) {
    case "community_created":
      await query(
        `INSERT INTO communities (community_id, admin, name, created_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT (community_id) DO UPDATE SET admin = $2, name = $3`,
        [Number(d.community_id), String(d.admin), String(d.name), Number(d.created_at || 0)],
      );
      break;

    case "role_granted":
    case "role_updated":
      await query(
        `INSERT INTO memberships (community_id, member, role, expires_at, revoked, updated_at)
         VALUES ($1, $2, $3, $4, FALSE, $5)
         ON CONFLICT (community_id, member) DO UPDATE
         SET role = $3, expires_at = $4, revoked = FALSE, updated_at = $5`,
        [
          Number(d.community_id),
          String(d.member),
          String(d.role),
          d.expires_at ? Number(d.expires_at) : null,
          Math.floor(Date.now() / 1000),
        ],
      );
      break;

    case "role_revoked":
      await query(
        `UPDATE memberships SET revoked = TRUE, updated_at = $3
         WHERE community_id = $1 AND member = $2`,
        [Number(d.community_id), String(d.member), Math.floor(Date.now() / 1000)],
      );
      break;

    case "contract_upgraded":
      break;
  }
}

export async function pollEvents() {
  try {
    const cp = await query("SELECT latest_ledger FROM indexer_checkpoints WHERE id = 1");
    const startFrom = Number(cp.rows[0]?.latest_ledger || config.indexerStartLedger);

    const events = await rpcServer.getEvents({
      startLedger: startFrom + 1,
      filters: [
        {
          type: "contract",
          contractIds: [config.contractId],
          topics: [["*"]],
        },
      ],
      limit: 100,
    });

    for (const event of events.events) {
      const parsed = parseEvent(event);
      if (parsed) {
        await storeEvent(parsed);
        await applyEventToProjection(parsed);
      }
    }

    if (events.events.length > 0) {
      const maxLedger = Math.max(...events.events.map((e) => e.ledger));
      await upsertCheckpoint(maxLedger);
    }
  } catch (err) {
    console.error("Poll error:", err);
  }
}

function parseEvent(raw: {
  id: string;
  topic: unknown[];
  value: unknown;
  ledger: number;
  txHash: string;
}): { eventId: string; type: string; data: Record<string, unknown>; ledger: number; txHash?: string } | null {
  try {
    const topic0 = typeof raw.topic[0] === "string" ? raw.topic[0] : scValToNative(raw.topic[0] as never);
    const unwrapped = typeof topic0 === "string" ? topic0.toLowerCase() : "unknown";
    return {
      eventId: raw.id,
      type: unwrapped,
      data: typeof raw.value === "object" ? scValToNative(raw.value as never) as Record<string, unknown> : {},
      ledger: raw.ledger,
      txHash: raw.txHash,
    };
  } catch {
    return null;
  }
}
