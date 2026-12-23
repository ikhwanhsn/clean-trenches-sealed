// The whole life of sealed launches, for real: create, seal, change an amount, close, decrypt the total, launch on Flap, claim, take tokens out,
// sell, and a second launch that misses its minimum and refunds. Every claim is checked against the chain.
//   NETWORK=local pnpm e2e      on scripts/sealed-local.sh
//   pnpm e2e                    on BSC testnet (keys in the environment, writes deployments/bsc-testnet-run.json)
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseAbi, type Address } from "viem";
import {
  actors, chain, closeAndLaunch, create, FACTORY, launcherAt, LOCAL, privateDecrypt, pub, ROUTER, seal, sealedAssetAbi, send, TEST_USD, txs, unwrapAll, usdAbi,
} from "./lib";

const [creator, a, b, c] = LOCAL ? (await actors()).slice(1) : await actors();
if (!creator || !a || !b || !c) throw new Error("four wallets needed");
const USD = 1_000_000n;
const erc20 = parseAbi(["function balanceOf(address) view returns (uint256)", "function approve(address,uint256) returns (bool)"]);
console.log(`network ${chain.name}, factory ${FACTORY}, creator ${creator.address}`);

const { launcher, token: predicted } = await create(creator);
const L = launcherAt(launcher);
await seal(a, launcher, 900n * USD);
await seal(b, launcher, 650n * USD);
await seal(c, launcher, 200n * USD);
await seal(c, launcher, 450n * USD);

const handleOf = (w: Address) => pub.readContract({ ...L, functionName: "sealedAmountOf", args: [w] });
assert.equal(await privateDecrypt(a, await handleOf(a.address), launcher), 900n * USD);
console.log("ok  a wallet reads its own amount");
await assert.rejects(b.sdk.decryption.decryptValues([{ encryptedValue: await handleOf(a.address), contractAddress: launcher }]));
console.log("ok  another wallet cannot read it");
await assert.rejects(b.sdk.decryption.decryptPublicValues([await handleOf(a.address)]));
console.log("ok  nobody can open it publicly");

const total = await closeAndLaunch(b, launcher);
assert.equal(total, 2_000n * USD);
const token = await pub.readContract({ ...L, functionName: "token" });
const pool = await pub.readContract({ ...L, functionName: "pool" });
const shares = await pub.readContract({ ...L, functionName: "shares" });
const cash = await pub.readContract({ ...L, functionName: "cash" });
assert.equal(token, predicted);
assert.equal(await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [pool] }), 1_980n * 10n ** 18n);
assert.equal(await pub.readContract({ address: token, abi: erc20, functionName: "balanceOf", args: [pool] }), 500_000_000n * 10n ** 18n);
console.log(`ok  launched on Flap: token ${token}, pool ${pool} with 1,980 USD and half the supply`);

await send(b, "claim for all three wallets", { ...L, functionName: "claim", args: [[a.address, b.address, c.address]] });
const bal = async (who: typeof a, asset: Address) => privateDecrypt(who, await pub.readContract({ address: asset, abi: sealedAssetAbi, functionName: "confidentialBalanceOf", args: [who.address] }), asset);
assert.equal(await bal(a, shares), (900n * 500_000_000n * USD) / 2_000n);
assert.equal(await bal(c, shares), (450n * 500_000_000n * USD) / 2_000n);
console.log("ok  tokens in proportion to what each wallet committed, at one price");
assert.equal((await bal(c, cash)) >= 550n * USD, true);

const got = await unwrapAll(a, shares, "tokens");
const plain = await pub.readContract({ address: token, abi: erc20, functionName: "balanceOf", args: [a.address] });
assert.equal(plain, got * 10n ** 12n);
await send(a, `${a.name}: approve the DEX`, { address: token, abi: erc20, functionName: "approve", args: [ROUTER, plain] });
await send(a, `${a.name}: sell half on PancakeSwap`, {
  address: ROUTER, abi: parseAbi(["function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)"]),
  functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens", args: [plain / 2n, 0n, [token, TEST_USD], a.address, 10n ** 12n],
});
console.log("ok  tokens taken out and traded");

const miss = await create(creator, { name: "Sealed Miss", symbol: "SMISS" });
for (const w of [a, b, c]) await seal(w, miss.launcher, 100n * USD);
assert.equal(await closeAndLaunch(c, miss.launcher), 0n);
const before = await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [a.address] });
await send(b, "refund for all three wallets", { ...launcherAt(miss.launcher), functionName: "refund", args: [[a.address, b.address, c.address]] });
assert.equal((await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [a.address] })) - before, 1_000n * 10n ** 18n);
assert.equal(await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [miss.launcher] }), 0n);
console.log("ok  missed minimum: only a zero was opened, every envelope came back whole");

if (!LOCAL) {
  const out = resolve(import.meta.dirname, "../../deployments/bsc-testnet-run.json");
  writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), factory: FACTORY, launcher, token, pool, shares, cash, missedLauncher: miss.launcher, txs: txs.map((t) => ({ ...t, gas: Number(t.gas) })) }, null, 2) + "\n");
  console.log("wrote", out);
}
console.log(`all checks passed, ${txs.length} transactions`);
process.exit(0);
