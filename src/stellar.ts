import {
  Address,
  Contract,
  rpc as stellarRpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { config } from "./config.js";

const networkPassphrase = config.network === "mainnet"
  ? "Public Global Stellar Network ; September 2015"
  : "Test SDF Network ; September 2015";

const rpcServer = new stellarRpc.Server(config.rpcUrl);

export async function hasDirectChainAccess(wallet: string, communityId: number): Promise<boolean> {
  if (!config.readSourceAccount) {
    throw new Error("STELLAR_READ_SOURCE_ACCOUNT is required for direct contract reads");
  }

  const account = await rpcServer.getAccount(config.readSourceAccount);
  const contract = new Contract(config.contractId);
  const transaction = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase,
  })
    .addOperation(contract.call(
      "has_access",
      Address.fromString(wallet).toScVal(),
      xdr.ScVal.scvU64(new xdr.Uint64(communityId)),
    ))
    .setTimeout(180)
    .build();

  const simulation = await rpcServer.simulateTransaction(transaction);
  if (!stellarRpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
    throw new Error("Unable to simulate StellarPass access check");
  }

  return scValToNative(simulation.result as unknown as xdr.ScVal) === true;
}
