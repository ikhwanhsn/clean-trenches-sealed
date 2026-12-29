import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import type { SealedPhase } from './data';
import { s } from './strings';

/**
 * The gauge for a pool nobody can read. Every wallet is one closed block, all the same size, standing on one line: that
 * and their count are all the public knows about who put in what. Under the line a scale shows where the total can be,
 * from everyone committing 1% to everyone committing everything, drawn to scale against the minimum and the maximum.
 * Once the total is opened the line becomes the level, one price for everyone, and the scale fills to the total.
 * The blocks stay closed: what each wallet put in is never shown.
 */
export interface SealedGaugeProps {
  wallets: number;
  /** Position of the connected wallet, or -1. */
  me: number;
  envelope: number; lo: number; hi: number; min: number; max: number;
  /** 0 until opened. */
  total: number; used: number;
  unit: string; phase: SealedPhase;
  /** Fewest wallets the launch needs: places still empty are drawn as open slots. */
  need?: number;
  compact?: boolean;
}

const short = (n: number) => (n >= 10_000 ? `${Number((n / 1000).toFixed(1))}K` : n >= 100 ? Math.round(n).toLocaleString('en-US') : String(Number(n.toFixed(n < 1 ? 3 : 2))));

/** Width of an element, so the row draws as many blocks as fit and counts the rest. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function SealedGauge(p: SealedGaugeProps) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const seen = useRef(0);
  const { wallets, me, lo, hi, min, max, total, used, unit, phase, compact, need = 3 } = p;
  const launched = phase === 'launched', back = phase === 'refunding';
  const width = w || (compact ? 300 : 640);
  const size = width < 520 ? 32 : 48, gap = width < 520 ? 4 : 6;
  const fit = Math.max(3, Math.floor((width + gap) / (size + gap)));
  // More wallets than fit: the last places go to the count of the rest.
  const shown = wallets <= fit ? wallets : Math.max(1, fit - Math.ceil(76 / (size + gap)));
  // The connected wallet always gets a block, even when it came late.
  const mine = me < 0 ? -1 : me < shown ? me : shown - 1;
  // While the window is open, the wallets a launch still needs are open slots on the same line.
  const empty = launched || back || wallets > shown ? 0 : Math.max(0, Math.min(need, fit - 2) - shown);
  useEffect(() => { seen.current = shown; }, [shown]);
  if (!(max > 0)) return null;

  const v = (n: number) => `${short(n)} ${unit}`;
  const label = launched ? s('g.ariaDone', { total: v(total), n: wallets }) : back ? s('g.ariaBack', { n: wallets, e: v(p.envelope) }) : s('g.aria', { n: wallets, e: v(p.envelope), lo: v(lo), hi: v(hi), min: v(min), max: v(max) });
  const scaleMax = Math.max(max, launched ? total : hi) * 1.0001;
  const pct = (n: number) => Math.min(100, Math.max(0, (n / scaleMax) * 100));
  /** A label that is left aligned at 0, right aligned at the end, and centred in between, so it never leaves the scale. */
  const at = (x: number): CSSProperties => ({ left: `${x}%`, transform: `translateX(-${x}%)` });
  const xMin = pct(min), xMax = pct(max);
  const minT = `${s('g.min')} ${short(min)}`, maxT = `${s('g.max')} ${short(max)}`;
  const close = ((xMax - xMin) / 100) * width < (minT.length + maxT.length) * 3.6 + 16;

  return (
    <div className={`sg sg-${phase} ${compact ? 'sg-compact' : ''}`} role="img" aria-label={label}>
      <div className="sg-stage" ref={ref}>
        <div className="sg-row" style={{ height: size, gap }}>
          {Array.from({ length: shown }, (_, i) => (
            <i key={i} className={`sg-b ${i === mine ? 'me' : ''} ${back ? 'back' : ''}`} style={{ width: size, ['--d' as string]: `${Math.min(600, Math.max(0, i - seen.current) * 45)}ms` }}>
              {!back && <Icon name="lock" />}
              {i === mine && <em>{s('g.you')}</em>}
            </i>
          ))}
          {Array.from({ length: empty }, (_, i) => <i key={`g${i}`} className="sg-b ghost" style={{ width: size }} />)}
          {wallets > shown && <span className="sg-more num">{s('g.more', { n: wallets - shown })}</span>}
          {wallets === 0 && <span className="sg-none">{s(phase === 'open' ? 'g.emptyOpen' : 'g.empty')}</span>}
        </div>
        <div className="sg-line">
          <i />
          {launched && <span>{s('g.level')}</span>}
        </div>
      </div>
      <div className="sg-scale">
        <div className="sg-track">
          {!launched && wallets > 0 && <i className="sg-band" style={{ left: `${pct(lo)}%`, width: `${Math.max(1, pct(hi) - pct(lo))}%` }} />}
          {launched && <i className="sg-used" style={{ width: `${pct(used)}%` }} />}
          {launched && total > used && <i className="sg-chg" style={{ left: `${pct(used)}%`, width: `${pct(total) - pct(used)}%` }} />}
          <i className={`sg-tick ${launched ? 'ok' : ''}`} style={{ left: `${xMin}%` }} />
          <i className="sg-tick" style={{ left: `${xMax}%` }} />
        </div>
        <div className="sg-labels num">
          {xMin > 12 && <span style={at(0)}>0</span>}
          {close ? <span style={at(xMax)}>{minT}, {maxT}</span> : <><span className={launched ? 'ok' : ''} style={at(xMin)}>{minT}</span><span style={at(xMax)}>{maxT}</span></>}
        </div>
      </div>
      <ul className="sg-legend">
        {launched ? (
          <>
            <li><i className="k-used" /><span>{s('g.used', { v: v(used) })}</span></li>
            {total > used && <li><i className="k-chg" /><span>{s('g.change', { v: v(total - used) })}</span></li>}
            <li><i className="k-block" /><span>{s('g.still')}</span></li>
          </>
        ) : back ? (
          <li className="go"><Icon name="exit" /><span>{s('g.back')}</span></li>
        ) : (
          <>
            {wallets > 0 && <li><i className="k-band" /><span>{s('g.somewhere')}: <b className="num">{s('g.rangeV', { lo: short(lo), hi: v(hi) })}</b></span></li>}
            <li><i className="k-block" /><span>{s('g.same')}</span></li>
          </>
        )}
      </ul>
    </div>
  );
}

/** Row size: closed blocks on a line, or the level once the total is known. */
export function SealedMini({ wallets, phase, share }: { wallets: number; phase: SealedPhase; share: number }) {
  const n = Math.min(wallets, 8);
  return (
    <span className={`mini mini-${phase}`} aria-hidden="true">
      {phase === 'launched' ? <i className="mini-bar"><u style={{ transform: `scaleX(${Math.min(1, Math.max(0.03, share || 0))})` }} /></i> : (
        <span className="mini-row">{Array.from({ length: n }, (_, i) => <i key={i} />)}{wallets > n && <em className="num">+{wallets - n}</em>}</span>
      )}
    </span>
  );
}

/** Small drawings for the four steps of a sealed launch, in the same blocks and lines as the gauge. */
export function StepArt({ name }: { name: 'envelope' | 'number' | 'total' | 'price' }) {
  const block = (x: number, y = 14, w = 18) => <rect key={x} x={x} y={y} width={w} height={w} rx="3.5" />;
  return (
    <svg className={`sl-art sl-art-${name}`} viewBox="0 0 96 44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'envelope' && <><g className="a-fill">{[2, 24, 46].map((x) => block(x))}</g><path className="a-dim" d="M0 35.5h96" /></>}
      {name === 'number' && (
        <>
          <rect className="a-fill" x="2" y="6" width="28" height="28" rx="5" />
          <path d="M12.5 19v-2.2a3.5 3.5 0 017 0V19M10.5 19h11v8h-11z" />
          <path className="a-dim" d="M40 14h54M40 20h38M40 26h46" strokeDasharray="1 5" />
          <path className="a-dim" d="M0 37.5h96" />
        </>
      )}
      {name === 'total' && (
        <>
          <g className="a-fill">{[2, 24, 46].map((x) => block(x, 2, 14))}</g>
          <path className="a-dim" d="M9 19v5M31 19v5M53 19v5" />
          <rect className="a-solid" x="2" y="28" width="58" height="9" rx="2.5" />
          <path className="a-dim" d="M66 32.5h28" strokeDasharray="1 5" />
        </>
      )}
      {name === 'price' && (
        <>
          <path className="a-line" d="M0 24h96" />
          <g className="a-solid">{[12, 36, 60, 84].map((x) => <circle key={x} cx={x} cy="24" r="4.5" />)}</g>
          <path className="a-dim" d="M0 37.5h96M0 10.5h96" strokeDasharray="1 5" />
        </>
      )}
    </svg>
  );
}
