# Security

Report vulnerabilities privately. See the [organization security policy](https://github.com/StellarPass/.github/blob/main/SECURITY.md).

## API Security

- The API never holds signing keys for communities or members.
- Mutations (grant, revoke) occur on-chain through wallet-signed transactions. The API only indexes and serves derived data.
- Webhook verification requires a shared secret header and performs direct-chain reads.
- Admin metadata editing requires wallet-challenge authentication matching the on-chain community admin.
- Rate limiting is enabled on all public endpoints.
- Never commit `DATABASE_URL`, `DISCORD_WEBHOOK_SECRET`, or production credentials.

## License

MIT
