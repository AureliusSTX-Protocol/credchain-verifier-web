# StellarPass API

The API is StellarPass’s indexed read layer and integration boundary.

It has two runtime responsibilities:

1. **API server**: serves communities, membership projections, activity events, access checks, wallet-authenticated metadata, and the Discord verification mock.
2. **Indexer worker**: polls Soroban RPC events, persists a resumable checkpoint, stores raw events, and updates PostgreSQL projections.

The API does not grant or revoke roles. Those mutations happen in the [`stellarpass-contracts`](https://github.com/StellarPass/stellarpass-contracts) contract through wallet-signed transactions. This repository only indexes the results and owns off-chain display metadata.

## Project Data Flow

```text
Soroban contract
      |
      | contract events
      v
indexer worker -> PostgreSQL read model -> API server
                                      |
                                      v
                       stellarpass-app / SDK / integrations
```

For security-sensitive checks, the API can perform a direct chain read. Normal product screens use indexed data and receive the indexed ledger for freshness context.

## What This Repo Owns

- Indexed communities and current membership projections.
- Immutable contract event history.
- Indexer checkpoints and replay/backfill behavior.
- Community display metadata such as descriptions, images, and external links.
- Wallet challenge/session records for metadata editing.
- Discord-style webhook verification logs.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | API, database, contract, and indexer health |
| `GET` | `/communities` | Cursor-paginated community discovery |
| `GET` | `/communities/:id` | Community details and metadata |
| `GET` | `/communities/:id/members/:wallet/access` | Indexed or direct-chain access check |
| `GET` | `/events` | Filtered contract activity |
| `POST` | `/webhooks/discord/verify` | Chain-only verification mock |
| `POST` | `/auth/challenge` | Start wallet metadata-auth flow |
| `POST` | `/auth/verify` | Create an authenticated session |
| `PATCH` | `/communities/:id/metadata` | Update metadata as the community admin |

`consistency=indexed` is the default for the access endpoint. Use `consistency=chain` when the result controls a protected action.

## Local Development

Prerequisites: Node.js 22+, Docker, and PostgreSQL through the included Compose file.

```bash
npm install
cp .env.example .env
# Set STELLAR_CONTRACT_ID and review the other values.

docker compose up -d db
npm run migrate:dev
npm run dev
```

Run the indexer separately in another terminal:

```bash
npm run indexer
```

Useful commands:

```bash
npm run typecheck
npm run build
npm test
npm run migrate
npm run indexer:replay
```

## Configuration

| Variable | Purpose |
|---|---|
| `STELLAR_NETWORK` | `testnet`, `mainnet`, or local environment label |
| `STELLAR_RPC_URL` | Soroban RPC endpoint |
| `STELLAR_CONTRACT_ID` | Contract deployment to index |
| `STELLAR_READ_SOURCE_ACCOUNT` | Funded public account used for direct read simulations |
| `DATABASE_URL` | PostgreSQL connection string |
| `INDEXER_START_LEDGER` | Initial/replay ledger checkpoint |
| `DISCORD_WEBHOOK_SECRET` | Shared secret for webhook mock |

See `.env.example` for the complete configuration.

## Related Repositories

- [`stellarpass-contracts`](https://github.com/StellarPass/stellarpass-contracts): emits the events indexed here.
- [`stellarpass-sdk`](https://github.com/StellarPass/stellarpass-sdk): typed client for these endpoints.
- [`stellarpass-app`](https://github.com/StellarPass/stellarpass-app): consumes API data for product screens.
- [`stellarpass-devops`](https://github.com/StellarPass/stellarpass-devops): local Compose, deployment scripts, and runbooks.
- [`stellarpass-docs`](https://github.com/StellarPass/stellarpass-docs): API contract and architecture reference.

## License

MIT
