import { useReadContract, useReadContracts } from 'wagmi';
import type { Address } from 'viem';
import { fairLaunchAbi } from '../abi/FairLaunch';
import { useFairLaunchAddress } from './deployment';

export const LAUNCH_GRACE = 86_400;

export type Phase = 'upcoming' | 'live' | 'ready' | 'refundable' | 'launched' | 'failed';

export interface LaunchData {
  creator: Address;
  startTime: bigint;
  endTime: bigint;
  status: number;
  minRaise: bigint;
  maxRaise: bigint;
  perWalletCap: bigint;
  totalRaised: bigint;
  creatorDeposit: bigint;
  creatorUnlockTime: bigint;
  gateToken: Address;
  gateMinBalance: bigint;
  token: Address;
  tokensBought: bigint;
  bnbLeftover: bigint;
  fee: bigint;
  depositorCount: bigint;
}

export interface TokenConfigData {
  name: string;
  symbol: string;
  meta: string;
  salt: `0x${string}`;
  taxed: boolean;
  buyTaxBps: number;
  sellTaxBps: number;
  taxDuration: bigint;
  antiFarmerDuration: bigint;
  mktBps: number;
  deflationBps: number;
  dividendBps: number;
  lpBps: number;
  minimumShareBalance: bigint;
  dividendToken: Address;
  beneficiary: Address;
}

export interface LaunchRow {
  id: number;
  launch: LaunchData;
  token: TokenConfigData;
}

/** Mirrors the contract: Status { None, Open, Launched, Failed } plus time-derived sub-states of Open. */
export function phaseOf(l: LaunchData, now: number): Phase {
  if (l.status === 2) return 'launched';
  if (l.status === 3) return 'failed';
  const start = Number(l.startTime);
  const end = Number(l.endTime);
  const filled = l.totalRaised >= l.maxRaise;
  if (now > end + LAUNCH_GRACE) return 'refundable';
  if (now < start && !filled) return 'upcoming';
  if (now < end && !filled) return 'live';
  if (l.totalRaised < l.minRaise) return now >= end ? 'refundable' : 'live';
  return 'ready';
}

const REFRESH = { refetchInterval: 4_000 } as const;

export function useLaunchCount() {
  const address = useFairLaunchAddress();
  return useReadContract({ address, abi: fairLaunchAbi, functionName: 'launchCount', query: { enabled: !!address, ...REFRESH } });
}

export function useLaunches() {
  const address = useFairLaunchAddress();
  const count = useLaunchCount();
  const n = Number(count.data ?? 0n);
  const ids = Array.from({ length: n }, (_, i) => n - i);
  const reads = useReadContracts({
    contracts: ids.flatMap((id) => [
      { address, abi: fairLaunchAbi, functionName: 'getLaunch', args: [BigInt(id)] } as const,
      { address, abi: fairLaunchAbi, functionName: 'getTokenConfig', args: [BigInt(id)] } as const,
    ]),
    query: { enabled: !!address && n > 0, ...REFRESH },
  });
  const rows: LaunchRow[] = [];
  if (reads.data) {
    ids.forEach((id, i) => {
      const l = reads.data[i * 2];
      const t = reads.data[i * 2 + 1];
      if (l?.status === 'success' && t?.status === 'success') {
        rows.push({ id, launch: l.result as unknown as LaunchData, token: t.result as unknown as TokenConfigData });
      }
    });
  }
  return {
    rows,
    count: n,
    isLoading: count.isLoading || (n > 0 && reads.isLoading),
    error: count.error ?? reads.error,
  };
}

export function useLaunch(id: number) {
  const address = useFairLaunchAddress();
  const r = useReadContracts({
    contracts: [
      { address, abi: fairLaunchAbi, functionName: 'getLaunch', args: [BigInt(id)] },
      { address, abi: fairLaunchAbi, functionName: 'getTokenConfig', args: [BigInt(id)] },
    ],
    query: { enabled: !!address && id > 0, ...REFRESH },
  });
  const l = r.data?.[0];
  const t = r.data?.[1];
  const launch = l?.status === 'success' ? (l.result as unknown as LaunchData) : undefined;
  const token = t?.status === 'success' ? (t.result as unknown as TokenConfigData) : undefined;
  return { launch: launch && launch.status !== 0 ? launch : undefined, token, isLoading: r.isLoading, refetch: r.refetch, notFound: id === 0 || (!!launch && launch.status === 0) };
}

/** Contract immutables / constants used by the create form and salt miner. */
export function useProtocol() {
  const address = useFairLaunchAddress();
  const r = useReadContracts({
    contracts: [
      { address, abi: fairLaunchAbi, functionName: 'portal' },
      { address, abi: fairLaunchAbi, functionName: 'treasury' },
      { address, abi: fairLaunchAbi, functionName: 'feeBps' },
      { address, abi: fairLaunchAbi, functionName: 'maxRaiseLimit' },
      { address, abi: fairLaunchAbi, functionName: 'taxTokenImpl' },
      { address, abi: fairLaunchAbi, functionName: 'standardTokenImpl' },
      { address, abi: fairLaunchAbi, functionName: 'MIN_DEPOSIT' },
    ],
    allowFailure: false,
    query: { enabled: !!address, staleTime: 60_000 },
  });
  const portal = r.data?.[0];
  const saltFee = useReadContract({
    address: portal,
    abi: [{ type: 'function', name: 'SALT_LOCK_FEE', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }] as const,
    functionName: 'SALT_LOCK_FEE',
    query: { enabled: !!portal, staleTime: 60_000 },
  });
  if (!r.data) return { data: undefined, error: r.error, isLoading: r.isLoading };
  const [p, treasury, feeBps, maxRaiseLimit, taxTokenImpl, standardTokenImpl, minDeposit] = r.data;
  return {
    data: { portal: p, treasury, feeBps, maxRaiseLimit, taxTokenImpl, standardTokenImpl, minDeposit, saltLockFee: saltFee.data },
    error: null,
    isLoading: false,
  };
}

export const erc20Abi = [
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
] as const;

const ERRORS: Record<string, string> = {
  NotOpen: 'notOpen',
  WindowClosed: 'windowClosed',
  WindowNotStarted: 'windowNotStarted',
  CapExceeded: 'capExceeded',
  GateNotMet: 'gateNotMet',
  TooEarly: 'tooEarly',
  NothingToClaim: 'nothingToClaim',
  CreatorLocked: 'creatorLocked',
  CreatorCannotDeposit: 'creatorCannotDeposit',
  LaunchMismatch: 'launchMismatch',
  BadConfig: 'badConfig',
};

/** Extract the revert name (e.g. CapExceeded / BadConfig(9)) from a viem error. */
export function revertInfo(err: unknown): { name?: string; key?: string; arg?: string; message: string } {
  const e = err as { shortMessage?: string; message?: string; walk?: (fn: (x: unknown) => boolean) => unknown };
  let name: string | undefined;
  let arg: string | undefined;
  const inner = e?.walk?.((x) => !!(x as { data?: { errorName?: string } })?.data?.errorName) as
    | { data?: { errorName?: string; args?: unknown[] } }
    | undefined;
  if (inner?.data?.errorName) {
    name = inner.data.errorName;
    arg = inner.data.args?.length ? String(inner.data.args[0]) : undefined;
  }
  const msg = e?.shortMessage ?? e?.message ?? String(err);
  if (!name) {
    const m = msg.match(/(NotOpen|WindowClosed|WindowNotStarted|CapExceeded|GateNotMet|TooEarly|NothingToClaim|CreatorLocked|CreatorCannotDeposit|LaunchMismatch|BadConfig)(\((\d+)\))?/);
    if (m) {
      name = m[1];
      arg = m[3];
    }
  }
  return { name, key: name ? ERRORS[name] : undefined, arg, message: msg.split('\n')[0] };
}
