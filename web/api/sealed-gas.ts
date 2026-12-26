import { createPublicClient, createWalletClient, getAddress, http, isAddress, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

/**
 * Free gas for one-click test wallets: POST { address } sends a new wallet a little tBNB on BSC testnet. Runs as a Vercel
 * function at /api/sealed-gas, and inside the dev server for the local fork. BSC testnet only.
 *
 * Env: GAS_KEY (a wallet that holds only the tBNB to give away), GAS_AMOUNT (default 0.001), GAS_MAX_SENDS (default 40).
 * It keeps no records. What limits it is on chain: only wallets that never sent anything and hold nothing are paid, and
 * payments go out one by one, and
 * the giving wallet stops for good after GAS_MAX_SENDS transactions or when it is empty.
 */
export interface GasEnv { GAS_KEY?: string; GAS_AMOUNT?: string; GAS_MAX_SENDS?: string; BSC_TESTNET_RPC_URL?: string }
export type GasError = 'off' | 'address' | 'used' | 'empty' | 'busy';

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const no = (status: number, error: GasError) => reply(status, { error });

/** Requests that reach the same server wait here for each other. */
let line: Promise<unknown> = Promise.resolve();

export async function giveGas(request: Request, env: GasEnv): Promise<Response> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(env.GAS_KEY ?? '')) return no(503, 'off');
  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  if (typeof body?.address !== 'string' || !isAddress(body.address)) return no(400, 'address');
  const to = getAddress(body.address);
  const amount = parseEther(env.GAS_AMOUNT || '0.001');
  const giver = privateKeyToAccount(env.GAS_KEY as `0x${string}`);
  const transport = http(env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com');
  const pub = createPublicClient({ chain: bscTestnet, transport });
  const isNew = async () => {
    const [sent, balance, code] = await Promise.all([pub.getTransactionCount({ address: to }), pub.getBalance({ address: to }), pub.getCode({ address: to })]);
    return sent === 0 && balance === 0n && !code;
  };
  const pay = async () => {
    // One payment at a time. While the last one is not in a block, its receiver still looks new.
    let nonce = -1;
    for (let tries = 0; nonce < 0; tries++) {
      const [mined, sent] = await Promise.all([pub.getTransactionCount({ address: giver.address }), pub.getTransactionCount({ address: giver.address, blockTag: 'pending' })]);
      if (sent <= mined) nonce = mined;
      else if (tries >= 10) return no(503, 'busy');
      else await new Promise((r) => setTimeout(r, 700));
    }
    // Asked after the nonce: a payment that slips in between has the same nonce, and only one of the two can go through.
    if (!(await isNew())) return no(409, 'used');
    if (!(nonce < Number(env.GAS_MAX_SENDS || 40)) || (await pub.getBalance({ address: giver.address })) < amount + parseEther('0.0001')) return no(503, 'empty');
    const hash = await createWalletClient({ account: giver, chain: bscTestnet, transport }).sendTransaction({ to, value: amount, nonce, gas: 21_000n });
    return reply(200, { hash });
  };
  try {
    if ((await pub.getChainId()) !== bscTestnet.id) return no(503, 'off');
    if (!(await isNew())) return no(409, 'used');
    const turn = line.then(pay);
    line = turn.catch(() => {});
    return await turn;
  } catch (e) {
    console.error((e as Error).message.split('\n')[0]);
    return no(502, 'busy');
  }
}

export const POST = (request: Request) => giveGas(request, process.env as GasEnv);
