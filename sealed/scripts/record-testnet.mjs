// Adds the launches of the last scripted BSC testnet run to the list the proof page shows (web/src/sealed/testnet.json).
//   node sealed/scripts/record-testnet.mjs [run.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const at = (p) => resolve(import.meta.dirname, '..', p);
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const run = read(process.argv[2] ?? at('deployments/bsc-testnet-run.json'));
const { factory, deployBlock } = read(at('deployments/bsc-testnet.json'));
if (run.factory.toLowerCase() !== factory.toLowerCase()) throw new Error('this run used another factory');
const groups = [];
for (const { step, hash } of run.txs) {
  if (step.startsWith('create ')) groups.push([]);
  groups.at(-1).push({ step: step.replace(' (Portal.newLauncher)', ''), hash });
}
const launchers = run.launchers ?? [run.launcher, run.missedLauncher];
if (groups.length !== launchers.length) throw new Error('launches and transactions do not match');
const file = at('../web/src/sealed/testnet.json');
const old = read(file);
// After a new deployment the launches of the old factory move to "earlier". The app keeps listing them.
const same = old.factory === factory;
const earlier = same ? old.earlier : [{ factory: old.factory, deployBlock: old.deployBlock, launches: old.launches }, ...old.earlier];
const kept = same ? old.launches.filter((l) => !launchers.includes(l.address)) : [];
const launches = [...kept, ...launchers.map((address, i) => ({ address, txs: groups[i] }))];
writeFileSync(file, `${JSON.stringify({ chainId: 97, network: 'bsc-testnet', factory, deployBlock, launches, earlier }, null, 2)}\n`);
console.log(`${launches.length} launches listed`);
