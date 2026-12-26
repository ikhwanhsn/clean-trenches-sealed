import { createConfig, createConnector, createStorage, http, injected } from 'wagmi';
import { bscTestnet } from 'viem/chains';
import { defineChain, defineTransactionRequest, getAddress, numberToHex, type Address, type Chain } from 'viem';
import { getWalletClient } from 'wagmi/actions';
import testnet from './testnet.json';
import { testWallet } from './testWallet';

/**
 * Sealed launches run on BSC testnet, where Zama and Flap Pool Launch both are, or on a local fork of it.
 * They have their own network setting because the rest of the app forks BSC mainnet.
 */
export type SealedNet = 'local' | 'testnet';
const KEY = 'ct.sealedNet';
const LOCAL_ALLOWED = import.meta.env.DEV || import.meta.env.VITE_SEALED_LOCAL === '1';

function initial(): SealedNet {
  if (!LOCAL_ALLOWED) return 'testnet';
  const stored = localStorage.getItem(KEY);
  if (stored === 'local' || stored === 'testnet') return stored;
  return testnet.factory ? 'testnet' : 'local';
}
export const NET: SealedNet = initial();
export const canSwitchNet = LOCAL_ALLOWED;
export function setNet(n: SealedNet) {
  localStorage.setItem(KEY, n);
  window.location.reload();
}

export const LOCAL = NET === 'local';
export const LOCAL_RPC = '/sealed-rpc';
export const TESTNET_RPC: string = import.meta.env.VITE_TESTNET_RPC || 'https://bsc-testnet-rpc.publicnode.com';

// Without this the request a wallet gets does not say which chain it is for. With it, a wallet on another chain refuses.
const formatters = { transactionRequest: defineTransactionRequest({ format: (r: { chainId?: number }) => (r.chainId ? { chainId: numberToHex(r.chainId) } : {}) as object }) };
const localFork = defineChain({ ...bscTestnet, name: 'BSC testnet fork (local)', rpcUrls: { default: { http: [LOCAL_RPC] } } });
export const SEALED_CHAIN: Chain = { ...(LOCAL ? localFork : bscTestnet), formatters };
export const EXPLORER = 'https://testnet.bscscan.com';

export const PORTAL: Address = '0x000042108465206185A077Edc3F3fd2b49060000';
export const TOKEN_IMPL: Address = '0x7777c57ff7dc441c1715b2e36fa581c48B782222';
export const TEST_USD: Address = '0x190C989D5665a0e404B444b53CAE9AbCfb600157';
/** Zama's access list: who may decrypt what. The local fork has its own copy. */
export const ZAMA_ACL: Address = LOCAL ? '0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D' : '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36';
/** Factories we replaced. Their launches stay listed and still work. */
export const EARLIER = (testnet.earlier as { factory: string }[]).map((x) => x.factory as Address);
/** Three payouts fit into one transaction under Zama's compute limit. */
export const CLAIM_BATCH = 3;

export async function loadFactory(): Promise<Address | null> {
  if (!LOCAL) return ((import.meta.env.VITE_SEALED_FACTORY || testnet.factory) as Address | null) || null;
  const res = await fetch('/sealed-deployment.json', { cache: 'no-store' });
  if (!res.ok) return null;
  return ((await res.json()) as { factory?: Address }).factory ?? null;
}

let nextId = 1;
export async function localRpc<T = unknown>(method: string, params: unknown = []): Promise<T> {
  const res = await fetch(LOCAL_RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }) });
  const json = (await res.json()) as { result?: T; error?: { code: number; message: string; data?: unknown } };
  if (json.error) throw Object.assign(new Error(json.error.message), { code: json.error.code, data: json.error.data });
  return json.result as T;
}

// Wallet for the local fork: anvil signs for its own accounts. Never offered on testnet.
const ACCOUNT_KEY = 'ct.sealedAccount';
const ON_KEY = 'ct.sealedConnected';
let accounts: Address[] = [];
let selected = Number(localStorage.getItem(ACCOUNT_KEY) ?? '2') || 2;
let changed: ((a: Address[]) => void) | null = null;
const load = async () => (accounts.length ? accounts : (accounts = (await localRpc<string[]>('eth_accounts')).map((a) => getAddress(a))));
export const demo = () => ({ accounts, selected });
export function selectDemo(i: number) {
  selected = i;
  localStorage.setItem(ACCOUNT_KEY, String(i));
  if (accounts[i]) changed?.([accounts[i]]);
}

function localWallet() {
  const provider = {
    async request({ method, params }: { method: string; params?: unknown }): Promise<unknown> {
      const me = (await load())[selected];
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [me];
      if (method === 'eth_chainId') return '0x61';
      if (method === 'wallet_switchEthereumChain') return null;
      if (method === 'eth_sendTransaction') return localRpc(method, [{ ...((params as object[])[0] ?? {}), from: me }]);
      return localRpc(method, params ?? []);
    },
    on() {},
    removeListener() {},
  };
  return createConnector<typeof provider>((config) => {
    changed = (a) => config.emitter.emit('change', { accounts: a });
    return {
      id: 'sealedLocal',
      name: 'Demo wallet',
      type: 'sealedLocal',
      async connect() {
        const list = await load();
        if (!list[selected]) selected = 2;
        localStorage.setItem(ON_KEY, '1');
        return { accounts: [list[selected]], chainId: 97 } as never;
      },
      async disconnect() { localStorage.removeItem(ON_KEY); },
      async getAccounts() { return [(await load())[selected]]; },
      async getChainId() { return 97; },
      async getProvider() { return provider; },
      async isAuthorized() { return localStorage.getItem(ON_KEY) === '1'; },
      onAccountsChanged(a) { config.emitter.emit('change', { accounts: a.map((x) => getAddress(x)) }); },
      onChainChanged() {},
      onDisconnect() { config.emitter.emit('disconnect'); },
    };
  });
}

export const sealedWagmi = createConfig({
  chains: [SEALED_CHAIN],
  connectors: [LOCAL ? localWallet() : injected(), testWallet()],
  multiInjectedProviderDiscovery: false,
  storage: createStorage({ storage: localStorage, key: `ct.sealed.${NET}` }),
  transports: { [SEALED_CHAIN.id]: http(LOCAL ? `${window.location.origin}${LOCAL_RPC}` : TESTNET_RPC) },
  pollingInterval: LOCAL ? 1_000 : 3_000,
});

/** Call before asking for a signature: throws while the wallet is on another chain. */
export const needChain = () => getWalletClient(sealedWagmi, { chainId: SEALED_CHAIN.id });
