import { useEffect, useState } from 'react';
import { useBlock, useReadContract, useReadContracts } from 'wagmi';
import { useQuery } from '@tanstack/react-query';
import { formatUnits, zeroAddress, zeroHash, type Address, type Hex } from 'viem';
import { sealedLauncherAbi, sealedLauncherFactoryAbi } from './abi';
import { EARLIER, LOCAL, loadFactory, PORTAL } from './net';

/** Same order as SealedLauncher.Phase. */
export const PHASES = ['upcoming', 'open', 'ended', 'decrypting', 'launched', 'refunding'] as const;
export type SealedPhase = (typeof PHASES)[number];

export interface SealedConfig {
  name: string; symbol: string; meta: string; salt: Hex; quote: Address; envelope: bigint; minRaise: bigint; maxRaise: bigint;
  minWallets: number; startDelay: number; duration: number; buyTaxBps: number; sellTaxBps: number; taxDuration: number;
  creatorTaxBps: number; burnBps: number; liquidityBps: number; beneficiary: Address; gateToken: Address; gateMinBalance: bigint;
  creatorDeposit: bigint; creatorLock: number;
}
export interface Sealed {
  address: Address; config: SealedConfig; rawPhase: number; start: number; end: number; wallets: number; creator: Address; quoteRate: bigint;
  total: bigint; poolUsed: bigint; fee: bigint; token: Address; pool: Address; shares: Address; cash: Address; reveal: Hex; creatorSettled: boolean;
  /** Zama opened a zero: the total was under the minimum and stays sealed. */
  missed: boolean;
}

const FIELDS = ['config', 'phase', 'startTime', 'endTime', 'walletCount', 'creator', 'quoteRate', 'total', 'poolUsed', 'fee', 'token', 'pool', 'shares', 'cash', 'revealHandle', 'creatorSettled', 'minimumMissed'] as const;
const call = (address: Address, functionName: string, args?: unknown[]) => ({ address, abi: sealedLauncherAbi, functionName, args }) as never;

function toSealed(address: Address, r: unknown[]): Sealed {
  const [config, rawPhase, start, end, wallets, creator, quoteRate, total, poolUsed, fee, token, pool, shares, cash, reveal, creatorSettled, missed] = r as never[];
  return { address, config, rawPhase: Number(rawPhase), start: Number(start), end: Number(end), wallets: Number(wallets), creator, quoteRate, total, poolUsed, fee, token, pool, shares, cash, reveal, creatorSettled, missed };
}

/** The contract's phase, moved on by the clock so the page does not wait for the next poll. */
export function phaseAt(s: Sealed, now: number): SealedPhase {
  const p = PHASES[s.rawPhase];
  if (p === 'launched' || p === 'refunding') return p;
  if (now >= s.end + 86_400) return 'refunding';
  if (p === 'decrypting') return p;
  return now < s.start ? 'upcoming' : now < s.end ? 'open' : 'ended';
}

/** The launch asked Zama to open the total but was not finished in time, so anyone can still get it opened. */
export const openedLate = (s: Sealed, phase: SealedPhase) => phase === 'refunding' && !s.missed && s.reveal !== zeroHash;

export function useFactory() {
  return useQuery({ queryKey: ['sealed-factory'], queryFn: loadFactory, staleTime: 15_000, refetchInterval: LOCAL ? 15_000 : false });
}

export function useFactoryInfo(factory?: Address | null) {
  const F = { address: factory ?? undefined, abi: sealedLauncherFactoryAbi } as const;
  const impl = useReadContract({ ...F, functionName: 'launcherImplementation', query: { enabled: !!factory, staleTime: Infinity } });
  const r = useReadContracts({
    contracts: [
      { address: impl.data, abi: sealedLauncherAbi, functionName: 'feeBps' },
      { address: impl.data, abi: sealedLauncherAbi, functionName: 'treasury' },
      { address: PORTAL, abi: [{ type: 'function', name: 'SALT_LOCK_FEE', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] as const, functionName: 'SALT_LOCK_FEE' },
    ],
    query: { enabled: !!impl.data, staleTime: Infinity },
  });
  return { feeBps: Number(r.data?.[0].result ?? 100), treasury: r.data?.[1].result, saltFee: r.data?.[2].result as bigint | undefined, implementation: impl.data };
}

const F = (address: Address) => ({ address, abi: sealedLauncherFactoryAbi }) as const;
/** The factory new launches use, then the ones it replaced. */
const allFactories = (now?: Address | null): Address[] => (!now ? [] : LOCAL ? [now] : [now, ...EARLIER.filter((f) => f.toLowerCase() !== now.toLowerCase())]);

export function useSealedList(factory?: Address | null) {
  const from = allFactories(factory);
  const count = useReadContracts({ contracts: from.map((f) => ({ ...F(f), functionName: 'launcherCount' }) as const), allowFailure: false, query: { enabled: from.length > 0, refetchInterval: 5_000 } });
  const counts = (count.data ?? []).map(Number);
  const n = counts.reduce((x, y) => x + y, 0);
  const addr = useReadContracts({
    contracts: counts.flatMap((c, k) => Array.from({ length: Math.min(c, 60) }, (_, i) => ({ ...F(from[k]!), functionName: 'launchers', args: [BigInt(Math.max(0, c - 60) + i)] }) as const)),
    query: { enabled: n > 0, staleTime: Infinity },
  });
  const list = (addr.data ?? []).map((a) => a.result as Address | undefined).filter((a): a is Address => !!a);
  const rows = useReadContracts({ contracts: list.flatMap((a) => FIELDS.map((f) => call(a, f))), query: { enabled: list.length > 0, refetchInterval: 5_000 } });
  const data = rows.data as { result?: unknown; status: string }[] | undefined;
  const items = list.flatMap((a, i) => {
    const part = data?.slice(i * FIELDS.length, (i + 1) * FIELDS.length);
    return part?.length && part.every((x) => x.status === 'success') ? [toSealed(a, part.map((x) => x.result))] : [];
  });
  return { items, loading: count.isLoading || (n > 0 && !rows.data && !rows.error), error: count.error ?? addr.error ?? rows.error, total: n };
}

export function useSealed(address: Address, factory?: Address | null) {
  const from = allFactories(factory);
  const known = useReadContracts({ contracts: from.map((f) => ({ ...F(f), functionName: 'isLauncher', args: [address] }) as const), allowFailure: false, query: { enabled: from.length > 0, staleTime: 30_000 } });
  const maker = from[known.data?.indexOf(true) ?? -1];
  const r = useReadContracts({ contracts: FIELDS.map((f) => call(address, f)), query: { enabled: !!maker, refetchInterval: 4_000 } });
  const data = r.data as { result?: unknown; status: string }[] | undefined;
  const ok = data?.every((x) => x.status === 'success');
  return { sealed: ok ? toSealed(address, data!.map((x) => x.result)) : undefined, maker, loading: known.isLoading || (!!maker && r.isLoading), unknown: !!known.data && !maker };
}

export function useMine(s: Sealed, me?: Address) {
  const r = useReadContracts({
    contracts: [call(s.address, 'hasEnvelope', [me ?? zeroAddress]), call(s.address, 'settled', [me ?? zeroAddress]), call(s.address, 'sealedAmountOf', [me ?? zeroAddress])],
    allowFailure: false,
    query: { enabled: !!me, refetchInterval: 4_000 },
  });
  const d = r.data as unknown[] | undefined;
  return { has: d?.[0] === true, settled: d?.[1] === true, handle: (d?.[2] as Hex) ?? zeroHash, ready: !!r.data };
}

const PAGE = 200n;
export function useWallets(s: Sealed) {
  const list = useReadContract({ address: s.address, abi: sealedLauncherAbi, functionName: 'wallets', args: [0n, PAGE], query: { refetchInterval: 5_000 } });
  const addrs = (list.data ?? []) as readonly Address[];
  const paid = useReadContracts({ contracts: addrs.map((a) => call(s.address, 'settled', [a])), query: { enabled: addrs.length > 0, refetchInterval: 5_000 } });
  return addrs.map((address, i) => ({ address, settled: (paid.data as { result?: unknown }[] | undefined)?.[i]?.result === true }));
}

export function useSealedNow(): number {
  const { data: block } = useBlock({ watch: true, query: { refetchInterval: 3_000 } });
  const [wall, setWall] = useState(() => Date.now() / 1000);
  const [drift, setDrift] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setWall(Date.now() / 1000), 1000);
    return () => clearInterval(t);
  }, []);
  const ts = block ? Number(block.timestamp) : 0;
  useEffect(() => {
    // Only the local fork can be ahead of the clock on the wall.
    if (LOCAL && ts) setDrift(Math.max(0, ts - Date.now() / 1000));
  }, [ts]);
  return Math.floor(Math.max(wall + drift, ts));
}

/** How amounts of a quote asset are written. The contracts count BNB in gwei and dollars in millionths. */
export interface Quote { symbol: string; decimals: number; address: Address; native: boolean }
export const quoteOf = (address: Address): Quote =>
  address === zeroAddress ? { symbol: 'test BNB', decimals: 9, address, native: true } : { symbol: 'test USD', decimals: 6, address, native: false };
export const SHARE_DECIMALS = 6;
export const SHARES = 500_000_000n * 1_000_000n;
/** The least a wallet can commit: 1% of the envelope. */
export const leastSeal = (envelope: bigint) => envelope / 100n;
/** What the public can work out about the total before it is opened. */
export function totalRange(s: Sealed): [bigint, bigint] {
  const n = BigInt(s.wallets);
  return [n * leastSeal(s.config.envelope) + s.config.creatorDeposit, n * s.config.envelope + s.config.creatorDeposit];
}

export function fmtUnits(v: bigint, q: { decimals: number }, digits?: number): string {
  const n = Number(formatUnits(v, q.decimals));
  if (n !== 0 && n < 0.0001) return '<0.0001';
  return n.toLocaleString('en-US', { maximumFractionDigits: digits ?? (n >= 1000 ? 0 : n >= 1 ? 2 : 4) });
}
export const num = (v: bigint, q: { decimals: number }) => Number(formatUnits(v, q.decimals));
