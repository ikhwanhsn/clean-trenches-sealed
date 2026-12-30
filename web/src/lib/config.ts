import { bsc, bscTestnet } from 'viem/chains';
import { defineChain, type Address, type Chain } from 'viem';

export type Mode = 'mainnet' | 'fork' | 'testnet';

/** The local fork needs an anvil node behind /rpc, so a public build does not offer it unless asked to. */
export const FORK_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_FORK === 'true';

export const TESTNET_FAIRLAUNCH = (import.meta.env.VITE_FAIRLAUNCH_TESTNET || '') as Address | '';

/** Without our contract on the testnet there is nothing to do there, and the market pages would only stop working. */
export const TESTNET_ENABLED = !!TESTNET_FAIRLAUNCH || import.meta.env.DEV;

/** Our account on X, without the @. It is the only community account that exists, and the contact on the legal pages. */
export const X_HANDLE = 'cleantrenches';
export const X_URL = `https://x.com/${X_HANDLE}`;
/** Channels that are not open. The footer names them as "coming soon" without a link, so nobody looks for a handle we do not own. */
export const CHANNELS_SOON = ['Telegram', 'Discord'] as const;

/** A second way to write to us, next to X: an email address or a link. Empty until the owner has one. */
export const CONTACT: string = String(import.meta.env.VITE_CONTACT ?? '').trim();

const MODE_KEY = 'ct.mode';

export function getMode(): Mode {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(MODE_KEY) : null;
  const known = (m: unknown): m is Mode => m === 'mainnet' || (m === 'testnet' && TESTNET_ENABLED) || (m === 'fork' && FORK_ENABLED);
  if (known(stored)) return stored;
  return known(import.meta.env.VITE_DEFAULT_MODE) ? import.meta.env.VITE_DEFAULT_MODE : 'mainnet';
}

export function setMode(mode: Mode) {
  localStorage.setItem(MODE_KEY, mode);
  window.location.reload();
}

export const MODE: Mode = getMode();

export const forkRpcUrl = () => `${window.location.origin}/rpc`;

/** Local anvil fork of BSC mainnet. Same chain id (56), so real wallets are never offered in this mode. */
export const bscFork = defineChain({
  id: 56,
  name: 'BSC fork (local)',
  nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: { default: { http: ['/rpc'] } },
  blockExplorers: { default: { name: 'BscScan', url: 'https://bscscan.com' } },
  contracts: { multicall3: { address: '0xca11bde05977b3631167028862be2a173976ca11', blockCreated: 15921452 } },
});

export const testnetRpc: string = import.meta.env.VITE_TESTNET_RPC || 'https://bsc-testnet-rpc.publicnode.com';

/** Public endpoints for reads from the browser: quotes and balances. */
export const mainnetRpcs: string[] = String(import.meta.env.VITE_BSC_RPC || 'https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org').split(',').map((s) => s.trim()).filter(Boolean);

export const CHAIN: Chain = MODE === 'fork' ? bscFork : MODE === 'mainnet' ? bsc : bscTestnet;

export const explorerUrl = MODE === 'testnet' ? 'https://testnet.bscscan.com' : 'https://bscscan.com';

/** Placeholder metadata CID used by the fork demo (same as contracts/script/Seed.s.sol). */
export const DEMO_META_CID = 'bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku';

export const IPFS_GATEWAY = 'https://flap.mypinata.cloud/ipfs/';
