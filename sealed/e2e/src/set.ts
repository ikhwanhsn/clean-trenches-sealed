// The cases run.ts leaves out, on BSC testnet or the local fork: more committed than the maximum, too few wallets, a holder who lets one
// address read their number and takes it back, and one launch that stays open for a week so that visitors can join.
//   pnpm testnet:set          writes deployments/bsc-testnet-set.json
//   OPEN_ONLY=1 pnpm testnet:set      only a new open launch, for when the last one has closed. OPEN_NAME and OPEN_SYMBOL name
//                                     it, OPEN_DELAY opens it that many seconds from now (at most seven days)
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Address } from "viem";
import { actors, closeAndLaunch, create, FACTORY, launcherAt, LOCAL, privateDecrypt, pub, seal, sealedAssetAbi, send, TEST_USD, txs, usdAbi } from "./lib";

const [creator, a, b, c, d] = LOCAL ? (await actors()).slice(1) : await actors();
const USD = 1_000_000n;
const launchers: Address[] = [];
const make = async (terms: Parameters<typeof create>[1]) => {
  const { launcher } = await create(creator!, terms);
  launchers.push(launcher);
  return launcher;
};

if (!process.env.OPEN_ONLY) {
  const over = await make({ name: "Over The Top", symbol: "OVER", minRaise: 1_600n * USD, maxRaise: 2_000n * USD, duration: 420 });
  for (const [w, n] of [[a, 1_000n], [b, 900n], [c, 500n], [d, 100n]] as const) await seal(w!, over, n * USD);
  const item = [{ encryptedValue: await pub.readContract({ ...launcherAt(over), functionName: "sealedAmountOf", args: [a!.address] }), contractAddress: over }];
  await assert.rejects(d!.sdk.decryption.delegatedDecryptValues(item, a!.address));
  const give = await a!.sdk.delegations.delegateDecryption({ contractAddress: over, delegateAddress: d!.address, expirationDate: new Date(Date.now() + 7 * 86_400_000) });
  txs.push({ step: `${a!.name}: let ${d!.name} read the number`, hash: give.txHash, gas: (await pub.waitForTransactionReceipt({ hash: give.txHash })).gasUsed });
  assert.equal(Object.values(await d!.sdk.decryption.delegatedDecryptValues(item, a!.address))[0], 1_000n * USD);
  console.log("ok  an address that got access reads the number");
  await assert.rejects(b!.sdk.decryption.delegatedDecryptValues(item, a!.address));
  if (LOCAL) await pub.request({ method: "evm_mine" as never, params: [] as never });
  const back = await a!.sdk.delegations.revokeDelegation({ contractAddress: over, delegateAddress: d!.address });
  txs.push({ step: `${a!.name}: take the access back`, hash: back.txHash, gas: (await pub.waitForTransactionReceipt({ hash: back.txHash })).gasUsed });
  await assert.rejects(d!.sdk.decryption.delegatedDecryptValues(item, a!.address));
  console.log("ok  another address cannot, and neither can the first one once access is taken back");
  assert.equal(await closeAndLaunch(b!, over), 2_500n * USD);
  await send(b!, "claim for three wallets", { ...launcherAt(over), functionName: "claim", args: [[a!.address, b!.address, c!.address]] });
  await send(b!, "claim for the fourth wallet", { ...launcherAt(over), functionName: "claim", args: [[d!.address]] });
  const cash = await pub.readContract({ ...launcherAt(over), functionName: "cash" });
  const change = await privateDecrypt(d!, await pub.readContract({ address: cash, abi: sealedAssetAbi, functionName: "confidentialBalanceOf", args: [d!.address] }), cash);
  // Shares are rounded down, so a millionth of a dollar can stay behind.
  assert.ok(change >= 920n * USD - 1n, `change ${change}`);
  console.log("ok  2,500 USD committed, 2,000 used: every wallet got a fifth of its number back, plus what it had not committed");

  const few = await make({ name: "Empty Shaft", symbol: "EMPTY", duration: 300 });
  for (const w of [a, b]) await seal(w!, few, 900n * USD);
  await closeAndLaunch(b!, few);
  const before = await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [b!.address] });
  await send(b!, "refund for both wallets", { ...launcherAt(few), functionName: "refund", args: [[a!.address, b!.address]] });
  assert.equal((await pub.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [b!.address] })) - before, 1_000n * 10n ** 18n);
  console.log("ok  two wallets are too few: nothing was opened, whole envelopes back");
}

const delay = Number(process.env.OPEN_DELAY ?? 0);
const open = await make({ name: process.env.OPEN_NAME ?? "Open Trench", symbol: process.env.OPEN_SYMBOL ?? "OPEN", maxRaise: 20_000n * USD, duration: 7 * 86_400, startDelay: delay });
if (!delay) for (const [w, n] of [[a, 820n], [b, 640n], [c, 470n]] as const) await seal(w!, open, n * USD);
console.log(`ok  ${open} is open for seven days${delay ? `, starting in ${delay} seconds` : ""}`);

const out = resolve(import.meta.dirname, `../../deployments/${LOCAL ? "local" : "bsc-testnet"}-${process.env.OPEN_ONLY ? `open-${(process.env.OPEN_SYMBOL ?? "OPEN").toLowerCase()}` : "set"}.json`);
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), factory: FACTORY, launchers, txs: txs.map((t) => ({ ...t, gas: Number(t.gas) })) }, null, 2) + "\n");
console.log(`all checks passed, ${txs.length} transactions`);
process.exit(0);
