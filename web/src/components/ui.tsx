import { useState, type CSSProperties, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { t } from '../i18n/i18n';
import type { Phase } from '../lib/launches';
import { unclear } from '../lib/amount';
import { fmtClock } from '../lib/format';
import { GRADE_COLORS, GRADE_INK } from '../lib/indexer';
import { fetchMeta, ipfsUrl } from '../lib/flap';
import { DEMO_META_CID } from '../lib/config';
import { Mark } from './Logo';
import { WarnTriangle } from './Pictogram';

/** The state of a launch as a small sign: blue is the current step, yellow needs an action, green is the way out, red has failed. */
export function StatusChip({ phase }: { phase: Phase }) {
  return <span className={`chip chip-${phase}`}>{t(`status.${phase}`)}</span>;
}

export function Countdown({ to, now }: { to: number; now: number }) {
  return <>{fmtClock(Math.max(0, to - now))}</>;
}

const GRADES = ['A', 'B', 'C', 'D', 'F'];
export const gradeVars = (grade: string | null | undefined) =>
  (grade && GRADE_COLORS[grade] ? { '--gc': GRADE_COLORS[grade], '--gt': GRADE_INK[grade] } : {}) as CSSProperties;

/** A Fair Score grade as an inspection placard tile. */
export function GradeBadge({ grade, score, size = 'md' }: { grade: string | null; score?: number | null; size?: 'sm' | 'md' }) {
  const known = !!grade && !!GRADE_COLORS[grade];
  const tile = (
    <span className={`grade grade-${size} ${known ? '' : 'grade-none'}`} style={gradeVars(grade)}>
      {grade ?? '?'}
    </span>
  );
  if (score === undefined || score === null) return tile;
  return (
    <span className="grade-wrap">
      {tile}
      <span className="sten">{Math.round(score)}</span>
    </span>
  );
}

/** The full placard: grade letter on its colour, the score underneath. */
export function GradePlacard({ grade, score, title }: { grade: string | null; score: number | null; title: string }) {
  return (
    <div className="placard" style={gradeVars(grade)}>
      <div className="placard-top">{title}</div>
      <div className="placard-letter">{grade ?? '?'}</div>
      <div className="placard-score">{score === null ? '–' : Math.round(score)}<small>/ 100</small></div>
    </div>
  );
}

/** A to F strip with the token's grade lit. */
export function GradeScale({ grade }: { grade: string | null }) {
  return (
    <div className="grade-scale" aria-hidden="true">
      {GRADES.map((g) => (
        <span key={g} className={g === grade ? 'on' : ''} style={gradeVars(g)}>{g}</span>
      ))}
    </div>
  );
}

export function CleanTag({ label }: { label: string }) {
  return (
    <span className="tag tag-clean">
      <Mark size={12} /> {label}
    </span>
  );
}

/** Token image from Flap IPFS metadata. Without one (always for demo metadata) the symbol is stencilled on a black tile. */
export function TokenAvatar({ symbol, meta, size = 48 }: { symbol: string; meta?: string; size?: number }) {
  const q = useTokenMeta(meta);
  const [broken, setBroken] = useState(false);
  const img = ipfsUrl(q.data?.image);
  if (img && !broken) {
    return <img className="avatar" src={img} referrerPolicy="no-referrer" width={size} height={size} alt={symbol} onError={() => setBroken(true)} />;
  }
  const s = symbol.slice(0, 4).toUpperCase();
  return (
    <span className="avatar avatar-gen" style={{ width: size, height: size, fontSize: Math.max(11, (size * 0.9) / Math.max(2.2, s.length)) }} aria-hidden="true">
      {s}
    </span>
  );
}

/** Under an amount field: the text can mean two numbers, so it was not read as either. */
export function Unclear({ text }: { text: string }) {
  const two = unclear(text);
  return two ? <p className="field-error" role="alert">{t('v.unclear', { a: two[0], b: two[1] })}</p> : null;
}

export function useTokenMeta(meta?: string) {
  return useQuery({
    queryKey: ['meta', meta],
    queryFn: () => fetchMeta(meta!),
    enabled: !!meta && meta !== DEMO_META_CID,
    staleTime: Infinity,
    retry: 0,
  });
}

/** A white plate with a black title bar. Holds data. */
export function Plate({ children, className = '', title, aside }: { children: ReactNode; className?: string; title?: ReactNode; aside?: ReactNode }) {
  return (
    <section className={`plate ${className}`}>
      {title && (
        <h2>
          {title}
          {aside}
        </h2>
      )}
      {children}
    </section>
  );
}

/** Yellow warning sign with the triangle, for notices that are about risk or a missing dependency. */
export function WarnSign({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="warn-sign" role="note">
      <WarnTriangle />
      <div>
        <b>{title}</b>
        {children}
      </div>
    </div>
  );
}

export function Loading() {
  return <p className="loading"><span className="spinner" /> {t('common.loading')}</p>;
}

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState<'copied' | 'copyFail' | null>(null);
  return (
    <button
      type="button"
      className="btn btn-xs"
      onClick={async () => {
        setDone(await Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => 'copied' as const, () => 'copyFail' as const));
        setTimeout(() => setDone(null), 1500);
      }}
    >
      {t(`common.${done ?? 'copy'}`)}
    </button>
  );
}

export function Field({ label, hint, error, children }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}
