type VerifyResult = {
  ok: boolean;
  message: string;
};

import * as StellarSdk from "@stellar/stellar-sdk";
import { Buffer } from "buffer";

function isLikelyHex(input: string): boolean {
  return /^[a-fA-F0-9]+$/.test(input);
}

async function callReadOnly(method: string, tokenId: string): Promise<unknown> {
  const contractId = process.env.NEXT_PUBLIC_CREDENTIAL_CONTRACT_ID;
  const source = process.env.NEXT_PUBLIC_VERIFIER_SOURCE_ACCOUNT;
  const rpcUrl = process.env.NEXT_PUBLIC_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org";
  if (!contractId || !source) {
    throw new Error("Missing NEXT_PUBLIC_CREDENTIAL_CONTRACT_ID or NEXT_PUBLIC_VERIFIER_SOURCE_ACCOUNT.");
  }

  const rpc = new StellarSdk.rpc.Server(rpcUrl);
  const horizon = new StellarSdk.Horizon.Server("https://horizon-testnet.stellar.org");
  const account = await horizon.loadAccount(source);
  const contract = new StellarSdk.Contract(contractId);

  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: StellarSdk.Networks.TESTNET
  })
    .addOperation(contract.call(method, StellarSdk.nativeToScVal(Number(tokenId), { type: "u64" })))
    .setTimeout(60)
    .build();

  const sim = (await rpc.simulateTransaction(tx)) as unknown as {
    error?: string;
    result?: { retval?: string };
  };
  if (sim.error) {
    throw new Error(sim.error);
  }
  if (!sim.result?.retval) {
    throw new Error("No simulation return value.");
  }

  const scVal = StellarSdk.xdr.ScVal.fromXDR(sim.result.retval, "base64");
  return StellarSdk.scValToNative(scVal);
}

export async function verifyCredential(tokenId: string, hash: string): Promise<VerifyResult> {
  if (!tokenId || !hash) {
    return { ok: false, message: "Missing tokenId or hash." };
  }
  if (!/^\d+$/.test(tokenId)) {
    return { ok: false, message: "tokenId must be a numeric string." };
  }
  if (!isLikelyHex(hash)) {
    return { ok: false, message: "hash must be hex-encoded." };
  }

  try {
    const metadata = (await callReadOnly("metadata", tokenId)) as {
      credential_hash?: Uint8Array | string;
      credentialHash?: Uint8Array | string;
    };

    const chainHashRaw = metadata?.credential_hash ?? metadata?.credentialHash;
    if (!chainHashRaw) {
      return { ok: false, message: "Credential metadata missing hash on-chain." };
    }

    const chainHex =
      typeof chainHashRaw === "string"
        ? chainHashRaw.toLowerCase()
        : Buffer.from(chainHashRaw).toString("hex").toLowerCase();
    const normalized = hash.toLowerCase();

    if (chainHex === normalized) {
      return { ok: true, message: "Credential verified against Stellar testnet." };
    }
    return { ok: false, message: "Hash mismatch: submitted document is not this credential." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `Verification failed: ${error.message}` : "Verification failed."
    };
  }
}
