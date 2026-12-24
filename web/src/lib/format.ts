import { formatEther, formatUnits } from 'viem';

export function fmtBnb(wei: bigint | undefined, digits = 4): string {
  if (wei === undefined) return '…';
  const n = Number(formatEther(wei));
  if (n === 0) return '0';
  if (n < 0.0001) return '<0.0001';
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function fmtTokens(v: bigint | undefined, decimals = 18): string {
  if (v === undefined) return '…';
  const n = Number(formatUnits(v, decimals));
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })}B`;
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })}M`;
  if (n >= 1e3) return `${(n / 1e3).toLocaleString('en-US', { maximumFractionDigits: 2 })}K`;
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, 2 + n)}…${a.slice(-n)}` : '');

export function fmtDuration(sec: number): string {
  if (sec <= 0) return '0s';
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

/** Timer for the clock and the launch list: 29:45, 2:59:40, or 3d 4h once it is more than a day. */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}:${pad(m)}:${pad(s % 60)}`;
  return `${pad(m)}:${pad(s % 60)}`;
}

export function fmtDate(ts: number | bigint, lang: string): string {
  return new Date(Number(ts) * 1000).toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Day, month and time without the year, for lists. */
export function fmtDateShort(ts: number | bigint, lang: string): string {
  return new Date(Number(ts) * 1000).toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Share of a whole in percent, rounded to two decimals. The one formatter for every "share of the pool" figure. */
export function pct(part: bigint, whole: bigint): number {
  if (whole === 0n) return 0;
  return Number((part * 20000n + whole) / (2n * whole)) / 100;
}
