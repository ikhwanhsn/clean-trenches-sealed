// Demo launches for the local fork, one per state, made with real transactions on that fork.
import { actors, chainNow, closeAndLaunch, create, LOCAL, launcherAt, seal, send } from "./lib";
if (!LOCAL) throw new Error("local fork only");
const [, creator, a, b, c, d, e] = await actors();
const USD = 1_000_000n;
const week = 7 * 86_400;

const done = await create(creator!, { name: "Closed Shaft", symbol: "SHAFT" });
for (const [w, n] of [[a, 900n], [b, 650n], [c, 1000n], [d, 380n]] as const) await seal(w!, done.launcher, n * USD);
await closeAndLaunch(a!, done.launcher);
await send(a!, "claim", { ...launcherAt(done.launcher), functionName: "claim", args: [[b!.address, c!.address]] });

const miss = await create(creator!, { name: "Short Rope", symbol: "ROPE" });
for (const w of [a, b, c]) await seal(w!, miss.launcher, 100n * USD);
await closeAndLaunch(a!, miss.launcher);

const wait = await create(creator!, { name: "Night Shift", symbol: "SHIFT" });
for (const [w, n] of [[b, 800n], [c, 700n], [e, 600n]] as const) await seal(w!, wait.launcher, n * USD);
await closeOnly();
const open = await create(creator!, { name: "Sealed Cat", symbol: "SCAT", duration: week, envelope: 1_000n * USD, maxRaise: 6_000n * USD });
for (const [w, n] of [[b, 420n], [c, 1000n], [d, 250n], [e, 900n]] as const) await seal(w!, open.launcher, n * USD);
await create(creator!, { name: "Next Trench", symbol: "NEXT", startDelay: 2 * 86_400, duration: 3_600 });
console.log("seeded five launches at chain time", await chainNow());
process.exit(0);

async function closeOnly() {
  const { waitUntil, pub } = await import("./lib");
  await waitUntil(await pub.readContract({ ...launcherAt(wait.launcher), functionName: "endTime" }));
}
