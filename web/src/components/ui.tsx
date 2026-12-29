import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { t } from '../i18n/i18n';
import { unclear } from '../lib/amount';
import { fmtClock } from '../lib/format';
import { fetchMeta, ipfsUrl } from '../lib/flap';
import { DEMO_META_CID } from '../lib/config';
import { Mark } from './Logo';
import { WarnTriangle } from './Pictogram';

export function Countdown({ to, now }: { to: number; now: number }) {
  return <>{fmtClock(Math.max(0, to - now))}</>;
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

/** `slow` replaces the text when an answer takes longer than a few seconds. */
export function Loading({ slow }: { slow?: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => { const h = setTimeout(() => setLate(true), 5000); return () => clearTimeout(h); }, []);
  return <p className="loading" role="status"><span className="spinner" /> {late && slow ? slow : t('common.loading')}</p>;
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
