import { createConnector } from 'wagmi';
import { createWalletClient, getAddress, http, numberToHex, type Address, type Hex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { LOCAL, LOCAL_RPC, SEALED_CHAIN, TESTNET_RPC } from './net';

/**
 * A throwaway wallet for people who want to try a sealed launch without installing anything. Its key is made here and stays
 * in this browser's storage, so it is for test money only and exists only on BSC testnet and the local fork.
 */
export const TEST_WALLET = 'sealedTest';
const KEY = 'ct.testWalletKey';
const ON = 'ct.testWalletOn';

function account(make = false) {
  let key = localStorage.getItem(KEY) as Hex | null;
  if (!key && make) localStorage.setItem(KEY, (key = generatePrivateKey()));
  return key ? privateKeyToAccount(key) : null;
}

interface Tx { to?: Address; data?: Hex; value?: Hex; gas?: Hex; nonce?: Hex }

/** Public RPC nodes can be a few blocks apart, so one may not know yet about gas that just arrived or the last transaction. Both refusals mean nothing was sent. */
async function whenCaughtUp<T>(send: () => Promise<T>): Promise<T> {
  for (let left = 5; ; left--) {
    try { return await send(); } catch (e) {
      if (!left || !/insufficient funds|exceeds the balance|nonce too low|lower than the current nonce/i.test((e as Error).message)) throw e;
      await new Promise((r) => setTimeout(r, 1_500));
    }
  }
}

export function testWallet() {
  const provider = {
    async request({ method, params }: { method: string; params?: unknown }): Promise<unknown> {
      const me = account();
      const client = createWalletClient({ account: me ?? undefined, chain: SEALED_CHAIN, transport: http(LOCAL ? `${window.location.origin}${LOCAL_RPC}` : TESTNET_RPC) });
      const p = (params ?? []) as unknown[];
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return me ? [me.address] : [];
      if (method === 'eth_chainId') return numberToHex(SEALED_CHAIN.id);
      if (method === 'wallet_switchEthereumChain') return null;
      if (!me) throw new Error('No test wallet in this browser.');
      if (method === 'eth_sendTransaction') {
        const t = p[0] as Tx;
        return whenCaughtUp(() => client.sendTransaction({ account: me, chain: SEALED_CHAIN, to: t.to, data: t.data, value: t.value ? BigInt(t.value) : 0n, gas: t.gas ? BigInt(t.gas) : undefined }));
      }
      if (method === 'eth_signTypedData_v4') return me.signTypedData(typeof p[1] === 'string' ? JSON.parse(p[1]) : p[1]);
      if (method === 'personal_sign') return me.signMessage({ message: { raw: p[0] as Hex } });
      return client.request({ method, params } as never);
    },
    on() {},
    removeListener() {},
  };
  return createConnector<typeof provider>((config) => ({
    id: TEST_WALLET,
    name: 'Test wallet',
    type: TEST_WALLET,
    async connect() {
      const me = account(true)!;
      localStorage.setItem(ON, '1');
      return { accounts: [me.address], chainId: SEALED_CHAIN.id } as never;
    },
    async disconnect() { localStorage.removeItem(ON); },
    async getAccounts() { const me = account(); return me ? [me.address] : []; },
    async getChainId() { return SEALED_CHAIN.id; },
    async getProvider() { return provider; },
    async isAuthorized() { return localStorage.getItem(ON) === '1' && !!account(); },
    onAccountsChanged(a) { config.emitter.emit('change', { accounts: a.map((x) => getAddress(x)) }); },
    onChainChanged() {},
    onDisconnect() { config.emitter.emit('disconnect'); },
  }));
}

/** Ask our server for a little test BNB. Throws the reason as a word the page turns into a message. */
export async function askForGas(address: Address): Promise<Hex> {
  const res = await fetch('/api/sealed-gas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { hash?: Hex; error?: string } | null;
  if (body?.hash) return body.hash;
  throw new Error(`gas:${body?.error ?? 'off'}`);
}
