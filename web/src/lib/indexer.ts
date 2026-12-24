/** Fair Score API client (indexer, proxied at /api). Every call degrades to an error the UI can show. */
import { API_URL } from './market';

export interface Signal {
  id: string;
  label: string;
  weight: number;
  quality: number;
  score: number;
  status: 'ok' | 'limited_data' | string;
  value?: Record<string, unknown>;
  explanation: string;
}

export interface TokenScore {
  token: string;
  name?: string;
  symbol?: string;
  score: number | null;
  grade: string | null;
  confidence?: string;
  redFlags?: string[] | number;
  status?: string;
  cleanTrenches: boolean;
  signals?: Signal[];
  computedAt?: string;
  createdTs?: number;
  version?: string;
  trades?: number;
  buyTaxBps?: number;
  sellTaxBps?: number;
}

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout(10_000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  const ct = res.headers.get('content-type') ?? '';
  if (!ct.includes('json')) throw new Error(`${path} -> not JSON (API down?)`);
  return res.json();
}

function normalize(raw: unknown): TokenScore | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const nested = (r.score && typeof r.score === 'object' ? r.score : null) as Record<string, unknown> | null;
  const src = nested ? { ...r, ...nested } : r;
  const token = String(src.token ?? src.address ?? '');
  if (!token) return null;
  const rawScore = src.score ?? src.fairScore;
  const score = rawScore === null || rawScore === undefined ? NaN : Number(rawScore);
  return {
    token,
    name: (src.name as string) ?? undefined,
    symbol: (src.symbol as string) ?? undefined,
    score: Number.isFinite(score) ? score : null,
    grade: src.grade ? String(src.grade) : null,
    confidence: (src.confidence as string) ?? undefined,
    redFlags: (src.redFlags as string[] | number) ?? undefined,
    status: (src.status as string) ?? undefined,
    cleanTrenches: Boolean(src.cleanTrenches ?? src.clean_trenches ?? false),
    signals: Array.isArray(src.signals) ? (src.signals as Signal[]) : undefined,
    computedAt: (src.computedAt as string) ?? (src.scoredAt as string) ?? undefined,
    createdTs: src.createdAt ? Date.parse(String(src.createdAt)) / 1000 : undefined,
    version: src.version as string | undefined,
    trades: typeof src.trades === 'number' ? src.trades : undefined,
    buyTaxBps: typeof src.buyTaxBps === 'number' ? src.buyTaxBps : undefined,
    sellTaxBps: typeof src.sellTaxBps === 'number' ? src.sellTaxBps : undefined,
  };
}

export async function fetchTokens(opts: { limit?: number; grade?: string; cleanOnly?: boolean }): Promise<TokenScore[]> {
  const q = new URLSearchParams();
  q.set('limit', String(opts.limit ?? 50));
  if (opts.grade) q.set('grade', opts.grade);
  if (opts.cleanOnly) q.set('cleanOnly', 'true');
  const json = await getJson(`/tokens?${q}`);
  const list = Array.isArray(json)
    ? json
    : ((json as Record<string, unknown>).tokens ?? (json as Record<string, unknown>).items ?? (json as Record<string, unknown>).data ?? []);
  return (list as unknown[]).map(normalize).filter((x): x is TokenScore => x !== null);
}

export async function fetchScore(address: string): Promise<TokenScore | null> {
  return normalize(await getJson(`/score/${address}`));
}

export async function fetchMethodology(): Promise<string> {
  const res = await fetch(`${API_URL}/methodology`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`/methodology -> HTTP ${res.status}`);
  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('json')) {
    const j = (await res.json()) as Record<string, unknown>;
    return String(j.markdown ?? j.content ?? j.text ?? JSON.stringify(j, null, 2));
  }
  const text = await res.text();
  if (/^\s*<!doctype html/i.test(text)) throw new Error('API down');
  return text;
}

/** Inspection placard colours (BRAND.md). */
export const GRADE_COLORS: Record<string, string> = {
  A: '#12824A',
  B: '#5E9E2E',
  C: '#FFE01B',
  D: '#F08A1C',
  F: '#D5281E',
};
/** Letter colour on each placard: white on A, B and F, black on C and D. */
export const GRADE_INK: Record<string, string> = { A: '#FFFFFF', B: '#FFFFFF', C: '#141414', D: '#141414', F: '#FFFFFF' };
