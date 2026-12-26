// Closes and launches sealed launches as soon as their window ends, so nobody has to press the button. Anyone can run it: it has no special
// rights, and without it any visitor can do the same from the launch page.
//   pnpm keeper            needs DEPLOYER_KEY (gas only)
import { actors, chainNow, FACTORY, launcherAt, LOCAL, pub, publicDecrypt, sealedLauncherFactoryAbi, send } from "./lib";

const who = (await actors(["DEPLOYER_KEY"]))[0]!;
const done = new Set<string>();
const F = { address: FACTORY, abi: sealedLauncherFactoryAbi } as const;
console.log(`keeper ${who.address} watching ${FACTORY}`);
for (;;) {
  try {
    const count = await pub.readContract({ ...F, functionName: "launcherCount" });
    for (let i = 0n; i < count; i++) {
      const launcher = await pub.readContract({ ...F, functionName: "launchers", args: [i] });
      if (done.has(launcher)) continue;
      const L = launcherAt(launcher);
      let phase = await pub.readContract({ ...L, functionName: "phase" });
      try {
        if (phase === 2) {
          await send(who, `close ${launcher}`, { ...L, functionName: "close" });
          phase = await pub.readContract({ ...L, functionName: "phase" });
        }
        if (phase === 3) {
          const { value, proof } = await publicDecrypt(who, await pub.readContract({ ...L, functionName: "revealHandle" }));
          await send(who, `finalize ${launcher}`, { ...L, functionName: "finalize", args: [value, proof] });
          phase = await pub.readContract({ ...L, functionName: "phase" });
        }
      } catch (e) {
        console.error(await chainNow(), launcher, (e as Error).message.split("\n")[0]);
      }
      if (phase >= 4) done.add(launcher);
    }
  } catch (e) {
    console.error((e as Error).message.split("\n")[0]);
  }
  await new Promise((r) => setTimeout(r, LOCAL ? 2_000 : 10_000));
}
