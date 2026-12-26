// Shared pieces for the scripts: network, wallets, Zama SDK, and one function per step of a sealed launch.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  createPublicClient, createWalletClient, decodeEventLog, encodeAbiParameters, getAddress, getCreate2Address, http, keccak256, parseAbi, toHex,
  zeroAddress, type Account, type Address, type Hex, type PublicClient, type TransactionReceipt, type WalletClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { bscTestnet as viemBscTestnet } from "viem/chains";
import { cleartext, MemoryStorage, ZamaSDK } from "@zama-fhe/sdk";
import { anvil, bscTestnet as zamaBscTestnet } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { node } from "@zama-fhe/sdk/node";
import { sealedAssetAbi, sealedLauncherAbi, sealedLauncherFactoryAbi } from "./abi";

export const LOCAL = process.env.NETWORK === "local";
export const PORTAL: Address = "0x000042108465206185A077Edc3F3fd2b49060000";
export const TOKEN_IMPL: Address = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
export const TEST_USD: Address = "0x190C989D5665a0e404B444b53CAE9AbCfb600157";
export const ROUTER: Address = "0xD99D1c33F9fC3444f8101754aBC46c52416550D1";
export const DEMO_META = "bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku";

// The stack that @fhevm/forge puts on a local node signs for its own made-up gateway, not for the one in the SDK preset.
const zamaLocal = {
  ...anvil, id: 97, gatewayChainId: 100_733_346_448_153,
  verifyingContractAddressInputVerification: "0x6189F6c0c3E40B4a3c72ec86262295D78d845297", verifyingContractAddressDecryption: "0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721",
};
const rpc = LOCAL ? process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8546" : process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
export const chain = LOCAL ? { ...viemBscTestnet, name: "Local fork" } : viemBscTestnet;
export const pub = createPublicClient({ chain, transport: http(rpc), pollingInterval: LOCAL ? 100 : 1_500 }) as PublicClient;
export const FACTORY = getAddress(
  process.env.FACTORY ?? JSON.parse(readFileSync(resolve(import.meta.dirname, `../../deployments/${LOCAL ? "local" : "bsc-testnet"}.json`), "utf8")).factory,
);

export interface Actor { name: string; address: Address; wallet: WalletClient; account: Account | Address; sdk: ZamaSDK }

function actor(name: string, account: Account | Address): Actor {
  const wallet = createWalletClient({ account, chain, transport: http(rpc) });
  const preset = LOCAL ? zamaLocal : zamaBscTestnet;
  const sdk = new ZamaSDK(createConfig({
    chains: [{ ...preset, network: rpc } as typeof zamaBscTestnet],
    publicClient: pub, walletClient: wallet, storage: new MemoryStorage(), relayers: { [preset.id]: LOCAL ? cleartext() : node() } as never,
  }));
  return { name, address: getAddress(typeof account === "string" ? account : account.address), wallet, account, sdk };
}

/** Creator first, then depositors. Testnet keys come from the environment, local ones are anvil's unlocked accounts. */
export async function actors(keys = ["DEPLOYER_KEY", "USER1_KEY", "USER2_KEY", "USER3_KEY", "USER4_KEY"]): Promise<Actor[]> {
  if (LOCAL) {
    const accounts = (await pub.request({ method: "eth_accounts" as never })) as Address[];
    return accounts.map((a, i) => actor(i === 0 ? "deployer" : `demo ${i}`, getAddress(a)));
  }
  return keys.map((k) => {
    if (!process.env[k]) throw new Error(`${k} is not set`);
    return actor(k.replace("_KEY", "").toLowerCase(), privateKeyToAccount(process.env[k] as Hex));
  });
}

const usdAbi = parseAbi(["function mint(address,uint256)", "function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)"]);
export { usdAbi };

export interface TxNote { step: string; hash: Hex; gas: bigint }
export const txs: TxNote[] = [];
export async function send(who: Actor, step: string, req: { address: Address; abi: readonly unknown[]; functionName: string; args?: readonly unknown[]; value?: bigint }): Promise<TransactionReceipt> {
  const { request } = await pub.simulateContract({ ...req, account: who.account } as never);
  // Leave some room: an encrypted operation can cost slightly more in the next block than in the estimate.
  const gas = await pub.estimateContractGas({ ...req, account: who.account } as never);
  const hash = await who.wallet.writeContract({ ...(request as object), gas: (gas * 12n) / 10n } as never);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${step} reverted: ${hash}`);
  txs.push({ step, hash, gas: receipt.gasUsed });
  console.log(`${step.padEnd(46)} ${hash}  gas ${receipt.gasUsed}`);
  return receipt;
}

export function mineSalt(): { salt: Hex; token: Address } {
  const code = `0x3d602d80600a3d3981f3363d3d373d3d3d363d73${TOKEN_IMPL.slice(2).toLowerCase()}5af43d82803e903d91602b57fd5bf3` as Hex;
  const bytecodeHash = keccak256(code);
  let n = BigInt(keccak256(toHex(`${Date.now()}${Math.random()}`)));
  for (;;) {
    const salt = toHex(n++ & ((1n << 256n) - 1n), { size: 32 });
    const token = getCreate2Address({ from: PORTAL, salt, bytecodeHash });
    if (token.toLowerCase().endsWith("7777")) return { salt, token };
  }
}

export const DEFAULTS = {
  name: "Sealed Cat", symbol: "SCAT", meta: DEMO_META, quote: TEST_USD, envelope: 1_000_000_000n, minRaise: 1_600_000_000n, maxRaise: 5_000_000_000n,
  minWallets: 3, startDelay: 0, duration: 300, buyTaxBps: 100, sellTaxBps: 100, taxDuration: 31_536_000, creatorTaxBps: 4_000, burnBps: 3_000,
  liquidityBps: 3_000, beneficiary: zeroAddress as Address, gateToken: zeroAddress as Address, gateMinBalance: 0n, creatorDeposit: 0n, creatorLock: 0,
};
export type Terms = typeof DEFAULTS;

const configType = [{ type: "tuple", components: (sealedLauncherAbi.find((x) => x.type === "function" && x.name === "config") as unknown as { outputs: { components: unknown[] }[] }).outputs[0]!.components }] as never;

export async function create(creator: Actor, terms: Partial<Terms> = {}): Promise<{ launcher: Address; token: Address }> {
  const c = { ...DEFAULTS, ...terms };
  const { salt, token } = mineSalt();
  const saltFee = await pub.readContract({ address: PORTAL, abi: parseAbi(["function SALT_LOCK_FEE() view returns (uint256)"]), functionName: "SALT_LOCK_FEE" });
  const data = (encodeAbiParameters as (t: never, v: unknown[]) => Hex)(configType, [{ ...c, salt }]);
  const receipt = await send(creator, `create ${c.symbol} (Portal.newLauncher)`, {
    address: PORTAL, abi: parseAbi(["function newLauncher(address,bytes) payable returns (address)"]), functionName: "newLauncher",
    args: [FACTORY, data], value: saltFee + (c.quote === zeroAddress ? c.creatorDeposit * 10n ** 9n : 0n),
  });
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== FACTORY.toLowerCase()) continue;
    const ev = decodeEventLog({ abi: sealedLauncherFactoryAbi, data: log.data, topics: log.topics });
    if (ev.eventName === "SealedLaunchCreated") return { launcher: ev.args.launcher, token };
  }
  throw new Error("SealedLaunchCreated not found");
}

const L = (address: Address) => ({ address, abi: sealedLauncherAbi }) as const;

export async function encrypt(who: Actor, contract: Address, value: bigint) {
  const t = Date.now();
  const { encryptedValues, inputProof } = await who.sdk.encrypt({ values: [{ value, type: "euint64" }], contractAddress: getAddress(contract), userAddress: who.address });
  console.log(`  ${who.name} encrypted an amount in ${Date.now() - t} ms`);
  return [encryptedValues[0]!, inputProof] as const;
}

export async function seal(who: Actor, launcher: Address, amount: bigint) {
  const [cfg, envelope, has] = await Promise.all([
    pub.readContract({ ...L(launcher), functionName: "config" }), pub.readContract({ ...L(launcher), functionName: "envelopeValue" }),
    pub.readContract({ ...L(launcher), functionName: "hasEnvelope", args: [who.address] }),
  ]);
  const native = cfg.quote === zeroAddress;
  if (!native && !has) {
    await send(who, `${who.name}: mint test USD`, { address: cfg.quote, abi: usdAbi, functionName: "mint", args: [who.address, envelope] });
    await send(who, `${who.name}: approve`, { address: cfg.quote, abi: usdAbi, functionName: "approve", args: [launcher, envelope] });
  }
  const input = await encrypt(who, launcher, amount);
  await send(who, `${who.name}: seal${has ? " again (new amount)" : ""}`, { ...L(launcher), functionName: "seal", args: [...input], value: native && !has ? envelope : 0n });
}

/** Zama's key holders may need a few seconds after the block, so try for a while. */
export async function publicDecrypt(who: Actor, handle: Hex): Promise<{ value: bigint; proof: Hex }> {
  const t = Date.now();
  for (let i = 0; ; i++) {
    try {
      const r = await who.sdk.decryption.decryptPublicValues([handle]);
      console.log(`  public decryption with proof in ${Date.now() - t} ms`);
      return { value: BigInt(r.clearValues[handle] as bigint), proof: r.decryptionProof };
    } catch (e) {
      if (i > 20) throw e;
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}

export async function privateDecrypt(who: Actor, handle: Hex, contractAddress: Address): Promise<bigint> {
  for (let i = 0; ; i++) {
    try {
      return BigInt((await who.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: getAddress(contractAddress) }]))[handle] as bigint);
    } catch (e) {
      if (i > 10) throw e;
      await new Promise((r) => setTimeout(r, 3_000));
    }
  }
}

export async function chainNow() { return (await pub.getBlock()).timestamp; }
export async function waitUntil(ts: bigint) {
  if (LOCAL) {
    const now = await chainNow();
    if (ts > now) await pub.request({ method: "evm_increaseTime" as never, params: [Number(ts - now) + 1] as never });
    await pub.request({ method: "evm_mine" as never, params: [] as never });
    return;
  }
  while ((await chainNow()) < ts) await new Promise((r) => setTimeout(r, 3_000));
}

export async function closeAndLaunch(who: Actor, launcher: Address) {
  await waitUntil(await pub.readContract({ ...L(launcher), functionName: "endTime" }));
  await send(who, "close", { ...L(launcher), functionName: "close" });
  if ((await pub.readContract({ ...L(launcher), functionName: "phase" })) === 5) return 0n;
  const handle = await pub.readContract({ ...L(launcher), functionName: "revealHandle" });
  const { value, proof } = await publicDecrypt(who, handle);
  await send(who, value ? "finalize: launch on Flap" : "finalize: minimum missed", { ...L(launcher), functionName: "finalize", args: [value, proof] });
  return value;
}

/** Turn a confidential balance into the public asset: request, decrypt with proof, pay out. */
export async function unwrapAll(who: Actor, asset: Address, label: string): Promise<bigint> {
  const A = { address: asset, abi: sealedAssetAbi } as const;
  await send(who, `${who.name}: take out ${label}`, { ...A, functionName: "unwrapAll", args: [who.address] });
  const [id] = await pub.readContract({ ...A, functionName: "openUnwraps", args: [who.address] });
  const { value, proof } = await publicDecrypt(who, id!);
  await send(who, `${who.name}: receive ${label}`, { ...A, functionName: "finalizeUnwrap", args: [id!, value, proof] });
  return value;
}

export const launcherAt = L;
export { sealedAssetAbi, sealedLauncherAbi, sealedLauncherFactoryAbi };
