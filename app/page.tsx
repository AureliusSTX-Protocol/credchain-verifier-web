import { verifyCredential } from "../lib/verify";

type SearchParams = { tokenId?: string; hash?: string };

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { tokenId = "", hash = "" } = await searchParams;
  const result = await verifyCredential(tokenId, hash);
  const className = result.ok ? "ok" : "bad";

  return (
    <main>
      <h1>CredChain Verifier</h1>
      <div className="card">
        <p><strong>Token ID:</strong> {tokenId || "N/A"}</p>
        <p><strong>Submitted Hash:</strong> {hash || "N/A"}</p>
        <p className={className}><strong>Status:</strong> {result.message}</p>
      </div>
    </main>
  );
}
