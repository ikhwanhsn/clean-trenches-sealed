import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/** Base URL of the public API. Empty in development: Vite proxies /api to the local indexer. */
const RAW = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
export const API_URL = RAW || '/api';
/** The same address in a form other sites can load, for share links, embeds and docs. */
export const API_PUBLIC = RAW || `${window.location.origin}/api`;

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';
export interface Token {
  address: string; name: string; symbol: string; image: string | null;
  links: { website: string | null; twitter: string | null; telegram: string | null };
  createdAt: number | null; creator: string | null; status: 'curve' | 'dex'; progress: number; graduatedAt: number | null;
  quote: { address: string; symbol: string; usd: number | null };
  price: number | null; priceUsd: number | null; marketCapUsd: number | null; liquidityUsd: number | null; athUsd: number | null; belowPeak: number | null;
  change: { m5: number | null; h1: number | null; h24: number | null }; partial24h: boolean;
  volumeUsd: { m5: number; h1: number; h6: number; h24: number; total: number };
  buys24h: number; sells24h: number; traders24h: number; trades: number; traders: number; holders: number; lastTradeAt: number | null;
  buyTaxBps: number; sellTaxBps: number; gated: boolean; vault: { address: string; risk: number; official: boolean } | null;
  score: number | null; grade: Grade | null; confidence: 'low' | 'medium' | 'high' | null; flags: number;
  shares: { bundle: number | null; fresh: number | null; top10: number | null; creator: number | null; linked: number | null };
  cleanTrenches: boolean; scoredAt: string | null;
}
export interface Evidence { kind: 'tx' | 'wallet' | 'token'; ref: string; wallet?: string; share?: number }
export interface Reason { key: string; vars: Record<string, number | string>; points: number; evidence?: Evidence[] }
export interface Signal { id: string; label: string; weight: number; score: number; quality: number; status: 'ok' | 'limited_data'; reasons: Reason[]; explanation: string }
export interface Cluster { id: number; wallets: string[]; links: ('funder' | 'cofunded' | 'transfer' | 'mirror' | 'creator' | 'together')[]; bought: number; holds: number; evidence: Evidence[] }
export interface FairScore {
  score: number; grade: Grade; confidence: 'low' | 'medium' | 'high'; signals: Signal[]; flags: Reason[]; clusters: Cluster[]; computedAt: string;
  summary: { bundleShare: number; bundleHolds: number; freshShare: number; clusterShare: number; clusterHolds: number; ringWallets: number; ringVolumeShare: number; top10Share: number; devShare: number; devBought: number; devSold: number; devStatus: 'none' | 'holding' | 'sold_part' | 'sold_all' };
}
export interface TokenDetail extends Token {
  description: string | null; createdTx: string | null; tokenVersion: number | null; pool: string | null; poolId: string | null; poolKind: string | null; graduatedTx: string | null; historyFrom: 'partial' | 'launch'; gaps: Gap[];
  curve: { raised: number | null; goal: number | null; quoteSymbol: string; soldShare: number | null; sellsAt: number };
  maxBuyBps: number | null; nftGate: string | null;
  tax: { buyBps: number; sellBps: number; receiver: string | null; split: { receiver: number; burn: number; liquidity: number; dividend: number; commission: number } | null; dividendToken: string | null; dividendSymbol: string | null; processor: string | null };
  vaultDetail: { address: string; factory: string | null; risk: number; official: boolean; description: string | null } | null;
  creatorStats: { tokens: number; graduated: number; nonceAtLaunch: number | null };
  fairScore: FairScore | null;
}
/** A time whose trades are not in our figures: still loading, or not available. */
export interface Gap { from: number; to: number; state: 'loading' | 'missing' }
export interface Trade { id: string; at: number; side: 'buy' | 'sell'; venue: 'curve' | 'dex' | 'tax'; wallet: string; amount: number; quote: number; usd: number; priceUsd: number; tx: string; tags: string[] }
export interface Position {
  balance: number; share: number; valueUsd: number; bought: number; sold: number; boughtUsd: number; soldUsd: number; buys: number; sells: number;
  avgBuyUsd: number | null; avgSellUsd: number | null; realizedUsd: number | null; unrealizedUsd: number | null; firstAt: number | null; lastAt: number | null; tags: string[];
}
export interface Holder extends Position { wallet: string; role: 'token' | 'burned' | 'curve' | 'pool' | 'tax' | 'vault' | null }
export interface Buyer {
  order: number; wallet: string; block: number; blockOffset: number; at: number; tx: string; firstShare: number; firstQuote: number; boughtShare: number; soldShare: number; holdsShare: number;
  nonce: number | null; cluster: number | null; tags: string[]; fundedBy: string | null; fundingTx: string | null;
}
export interface LaunchMap { firstBlocks: { blocks: number; share: number; wallets: number } | null; createdBlock: number; createdAt: number; blockSeconds: number; buyers: Buyer[]; clusters: Cluster[] }
export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number; n: number }
export type Outcome = 'graduated' | 'graduated_quiet' | 'too_new' | 'died_first_hour' | 'quiet' | 'trading';
export interface Creator {
  address: string; tokens: number; dropped: number; graduated: number; died: number; dumped: number; active: number; firstAt: number | null; lastAt: number | null; volumeUsd: number; averageScore: number | null; spentUsd: number; receivedUsd: number;
  launches: { token: Token; outcome: Outcome; creatorBoughtShare: number; creatorSoldShare: number; creatorPnlUsd: number | null }[]; next: number | null;
}
export interface MarketStats { partial24h: boolean; partialPools24h: number; launched24h: number; graduated24h: number; volume24hUsd: number; traded24h: number; measured24h: number; flagged24h: number; bundled24h: number; tokensIndexed: number; since: number | null; bnbUsd: number | null; grades: Record<Grade, number> }
export interface SyncStatus { head: number; indexed: number; lagBlocks: number | null; lagSeconds: number | null; bnbUsd: number | null }

export class ApiError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
export async function api<T>(path: string): Promise<T> {
  const res = await fetch(API_URL + path, { signal: AbortSignal.timeout(12_000) });
  if (!(res.headers.get('content-type') ?? '').includes('json')) throw new ApiError(res.status, `HTTP ${res.status}`);
  const j = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, j.error ?? `HTTP ${res.status}`);
  return j;
}
/** Not found is an answer, not a hiccup: do not ask again. */
export const retryApi = (n: number, e: Error) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429);

// ---- live stream: one connection per page, reopened by the browser when it drops
export interface StreamHandlers { tokens?: (t: Token[], created: string[]) => void; trades?: (t: Trade[], token: string) => void }
let sync: SyncStatus | null = null;
let connected = false;
const syncSubs = new Set<() => void>();
const setSync = (s: SyncStatus | null, on: boolean) => { sync = s; connected = on; syncSubs.forEach((f) => f()); };
export function useSync(): { status: SyncStatus | null; connected: boolean } {
  useSyncExternalStore((cb) => { syncSubs.add(cb); return () => void syncSubs.delete(cb); }, () => `${connected}|${sync?.indexed}|${sync?.lagSeconds}`);
  return { status: sync, connected };
}
export function useStream(query: string | null, handlers: StreamHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  const qc = useQueryClient();
  useEffect(() => {
    if (query === null) return;
    let es: EventSource | null = null;
    let dropped = false;
    const open = () => {
      if (es) return;
      es = new EventSource(`${API_URL}/v1/stream?${query}`);
      es.onopen = () => { setSync(sync, true); if (dropped) { dropped = false; void qc.invalidateQueries({ queryKey: ['m'] }); } };
      es.onerror = () => { dropped = true; setSync(sync, false); };
      es.addEventListener('status', (e) => setSync(JSON.parse(e.data) as SyncStatus, true));
      es.addEventListener('tokens', (e) => { const d = JSON.parse(e.data) as { tokens: Token[]; created: string[] }; ref.current.tokens?.(d.tokens, d.created); });
      es.addEventListener('trades', (e) => { const d = JSON.parse(e.data) as { token: string; trades: Trade[] }; ref.current.trades?.(d.trades, d.token); });
    };
    const close = () => { es?.close(); es = null; };
    // A hidden tab keeps no connection open; it catches up when it is shown again.
    const vis = () => { if (document.hidden) { close(); dropped = true; } else open(); };
    if (!document.hidden) open();
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); close(); };
  }, [query, qc]);
}

/** Wall clock that re-renders once a second, for ages. */
export function useNow(ms = 1000) {
  const [now, set] = useState(() => Date.now() / 1000);
  useEffect(() => { const t = setInterval(() => set(Date.now() / 1000), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

// ---- watchlist, kept in this browser
const WL = 'ct.watch';
const readWatch = (): string[] => { try { const v = JSON.parse(localStorage.getItem(WL) ?? '[]') as unknown; return Array.isArray(v) ? v.filter((a): a is string => /^0x[0-9a-f]{40}$/.test(String(a))) : []; } catch { return []; } };
let watch = readWatch();
const watchSubs = new Set<() => void>();
window.addEventListener('storage', (e) => { if (e.key === WL) { watch = readWatch(); watchSubs.forEach((f) => f()); } });
export function useWatchlist() {
  const list = useSyncExternalStore((cb) => { watchSubs.add(cb); return () => void watchSubs.delete(cb); }, () => watch);
  const toggle = (a: string) => {
    const k = a.toLowerCase();
    watch = watch.includes(k) ? watch.filter((x) => x !== k) : [k, ...watch].slice(0, 100);
    localStorage.setItem(WL, JSON.stringify(watch));
    watchSubs.forEach((f) => f());
  };
  return { list, toggle, has: (a: string) => list.includes(a.toLowerCase()) };
}

// ---- numbers
const SUB = '₀₁₂₃₄₅₆₇₈₉';
/** 0.0000043036 reads as 0.0₅430: the small digit counts the zeros. */
export function fmtPrice(v: number | null | undefined, unit = '$'): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–';
  if (v === 0) return `${unit}0`;
  if (v >= 1) return unit + v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 0 : 2 });
  const zeros = Math.floor(-Math.log10(v) + 1e-9);
  if (zeros < 4) return unit + v.toPrecision(3).replace(/\.?0+$/, '');
  const digits = Math.round(v * 10 ** (zeros + 3));
  return digits >= 1000 ? `${unit}0.0${[...String(zeros - 1)].map((d) => SUB[Number(d)]).join('')}100` : `${unit}0.0${[...String(zeros)].map((d) => SUB[Number(d)]).join('')}${String(digits).padStart(3, '0')}`;
}
export function fmtCompact(v: number | null | undefined, unit = ''): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–';
  const a = Math.abs(v); const s = v < 0 ? '−' : '';
  const f = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1).replace(/\.0$/, '') : x.toFixed(2).replace(/\.?0+$/, ''));
  if (a >= 999.5e6) return `${s}${unit}${f(a / 1e9)}B`;
  if (a >= 999.5e3) return `${s}${unit}${f(a / 1e6)}M`;
  if (a >= 999.5) return `${s}${unit}${f(a / 1e3)}K`;
  if (a === 0) return `${unit}0`;
  return a < 0.01 ? `${s}<${unit}0.01` : s + unit + f(a);
}
export const fmtUsd = (v: number | null | undefined) => fmtCompact(v, '$');
/** Marks a figure that is too low because some trades are not loaded. */
export const atLeast = (partial: boolean | undefined, text: string) => (partial ? `≥\u00a0${text}` : text);
export const fmtPct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? '–' : v > 0 && v < 0.001 ? '<0.1%' : `${(v * 100).toFixed(v >= 0.9995 ? 0 : d).replace(/\.0$/, '')}%`);
export const fmtChange = (v: number | null | undefined) => (v === null || v === undefined ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? `${fmtCompact(Math.abs(v) + 1)}x` : `${(Math.abs(v) * 100).toFixed(Math.abs(v) >= 1 ? 0 : 1)}%`}`);
export const fmtTax = (bps: number) => `${bps / 100}%`;
export function fmtAge(ts: number | null | undefined, now: number): string {
  if (!ts) return '–';
  const s = Math.max(0, now - ts);
  if (s < 60) return `${Math.floor(s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86_400)}d ${Math.floor((s % 86_400) / 3600)}h`;
}
