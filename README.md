# CredChain Verifier Web

Public verification page for credential QR codes.

## MVP Features
- Parse query params from QR payload (`tokenId`, `owner`, `hash`)
- Query Soroban contract for owner + metadata
- Compare expected hash to on-chain hash
- Show a clear verification status

## Stack
- Next.js + TypeScript
- `@stellar/stellar-sdk`

## Run
1. `npm install`
2. Copy `.env.example` to `.env.local`
3. `npm run dev`

