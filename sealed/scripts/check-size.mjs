// Fails when a contract we deploy is over the 24,576 byte limit. `forge build --sizes` also counts test helpers.
import { readFileSync } from 'node:fs';
const LIMIT = 24_576;
for (const name of ['SealedLauncher', 'SealedLauncherFactory', 'SealedAsset']) {
  const { deployedBytecode } = JSON.parse(readFileSync(new URL(`../contracts/out/${name}.sol/${name}.json`, import.meta.url), 'utf8'));
  const size = (deployedBytecode.object.length - 2) / 2;
  console.log(`${name} ${size} bytes, ${LIMIT - size} left`);
  if (size > LIMIT) process.exitCode = 1;
}
