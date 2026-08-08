# StellarPass API

REST API and event indexer for StellarPass — wallet-native community access control.

## Architecture

Two independently runnable processes:

- **API server** — Fastify HTTP server serving community data, access verification, events, and webhook endpoints.
- **Indexer worker** — Polls Soroban RPC events, stores normalized events, and updates read models.

## Quick Start

```bash
npm install
cp .env.example .env
# Set DATABASE_URL and STELLAR_CONTRACT_ID in .env

docker compose up -d db
npm run migrate
npm run dev
```

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | API and indexer health |
| GET | `/communities` | List communities (cursor paginated) |
| GET | `/communities/:id` | Get community details |
| GET | `/communities/:id/members/:wallet/access` | Check access (indexed or chain) |
| GET | `/events` | List contract events |
| POST | `/webhooks/discord/verify` | Discord webhook verification (chain-only) |
| POST | `/auth/challenge` | Request wallet auth challenge |
| POST | `/auth/verify` | Verify challenge and create session |
| PATCH | `/communities/:id/metadata` | Update community metadata (authenticated) |

## Database

PostgreSQL is required. Run migrations with:

```bash
npm run migrate        # Apply schema
npm run migrate:dev    # Apply + seed test data
```

## Indexer

```bash
npm run indexer            # Start polling
npm run indexer:replay     # Replay from configured start ledger
```

## Environment

See `.env.example` for all configuration.

## License

MIT
