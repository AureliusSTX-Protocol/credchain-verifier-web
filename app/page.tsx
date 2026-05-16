"use client";

import { useEffect, useState } from "react";
import { verifyCredential } from "../lib/verify";

type VerifyState = {
  loading: boolean;
  ok: boolean | null;
  message: string;
};

type QueryState = {
  tokenId: string;
  hash: string;
};

const initialState: VerifyState = {
  loading: true,
  ok: null,
  message: "Waiting for credential parameters..."
};

export default function Page() {
  const [state, setState] = useState<VerifyState>(initialState);
  const [query, setQuery] = useState<QueryState>({ tokenId: "", hash: "" });

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const tokenId = params.get("tokenId") || "";
    const hash = params.get("hash") || "";
    setQuery({ tokenId, hash });

    async function run() {
      setState({
        loading: true,
        ok: null,
        message: "Verifying credential..."
      });

      const result = await verifyCredential(tokenId, hash);
      if (!active) return;

      setState({
        loading: false,
        ok: result.ok,
        message: result.message
      });
    }

    void run();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <h1>CredChain Verifier</h1>
      <div className="card">
        <p><strong>Token ID:</strong> {query.tokenId || "N/A"}</p>
        <p><strong>Submitted Hash:</strong> {query.hash || "N/A"}</p>
        <p className={state.ok ? "ok" : "bad"}>
          <strong>Status:</strong> {state.message}
        </p>
        {state.loading ? <p>Checking the Stellar ledger...</p> : null}
      </div>
    </main>
  );
}
