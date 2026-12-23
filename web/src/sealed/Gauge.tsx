import { useId, type ReactNode } from 'react';
import { ExitSignBody, Person } from '../components/Pictogram';
import type { SealedPhase } from './data';
import { useS } from './strings';

/**
 * The trench gauge for a pool nobody can read. Every wallet stands on the same closed envelope. Under the floor, instead of
 * a level, a band shows where the total can be: from everyone committing 1% to everyone committing everything. That is all
 * the public knows, and it is drawn to scale. Once the total is opened the envelopes become one block of that size, and
 * what each wallet put in stays unmarked.
 */
export interface SealedGaugeProps {
  wallets: number;
  /** Position of the connected wallet, or -1. */
  me: number;
  envelope: number; lo: number; hi: number; min: number; max: number;
  /** 0 until opened. */
  total: number; used: number;
  unit: string; phase: SealedPhase;
  compact?: boolean;
}

interface Geo { W: number; H: number; L: number; top: number; floor: number; eh: number; fs: number; fw: number; ticks: number; small: boolean; bar: number; gap: number; stem: number }
const DESK: Geo = { W: 880, H: 306, L: 40, top: 50, floor: 214, eh: 50, fs: 15, fw: 27, ticks: 8, small: false, bar: 28, gap: 14, stem: 26 };
const MOB: Geo = { W: 356, H: 262, L: 14, top: 42, floor: 172, eh: 36, fs: 13, fw: 17, ticks: 4, small: true, bar: 20, gap: 10, stem: 18 };
const K = '#141414', Y = '#FFE01B', G = '#12824A', GREY = '#6b685f';
const tw = (s: string, fs: number) => s.length * fs * 0.67;
const short = (n: number) => (n >= 10_000 ? `${Number((n / 1000).toFixed(1))}K` : n >= 100 ? Math.round(n).toLocaleString('en-US') : String(Number(n.toFixed(n < 1 ? 3 : 2))));
function tick(max: number, n: number) {
  const p = 10 ** Math.floor(Math.log10(max / n));
  return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => max / x <= n) ?? max;
}

function Drawing({ g, wallets, me, lo, hi, min, max, total, used, unit, phase, label, only }: SealedGaugeProps & { g: Geo; label: string; only?: boolean }) {
  const { s } = useS();
  const uid = useId().replace(/:/g, '');
  const { W, H, L, top, floor, eh, fs } = g;
  const R = W - L, inner = R - L;
  const launched = phase === 'launched', back = phase === 'refunding';
  const scaleMax = Math.max(max, launched ? total : hi) * 1.0001;
  const u = inner / scaleMax;
  const yTop = floor - eh;
  const out: ReactNode[] = [];

  // One slot per wallet, all the same width. More wallets than fit are drawn as a dense row with a count.
  const maxSlots = Math.floor(inner / (g.small ? 26 : 40));
  const shown = Math.min(wallets, maxSlots);
  const slot = Math.min(g.small ? 58 : 92, inner / Math.max(shown, 1));
  const blockW = launched ? Math.max(30, used * u) : 0;
  const room = launched ? Math.max(blockW, Math.min(inner, shown * 34)) : shown * slot;
  const pitch = launched && shown ? Math.min(blockW / shown, slot) : slot;
  const figs = launched ? Math.min(shown, Math.max(1, Math.floor(blockW / (g.fw * 0.8)))) : shown;
  const step = launched ? blockW / figs : pitch;

  if (launched) {
    out.push(<rect key="used" x={L + 1.5} y={yTop} width={blockW - 3} height={eh - 2.5} fill={K} />);
    if (total > used) {
      out.push(<rect key="chg" x={L + blockW + 1} y={yTop + 1.5} width={Math.max(2, (total - used) * u - 3)} height={eh - 5} fill="none" stroke={K} strokeWidth="2" strokeDasharray="5 4" />);
      const c = s('g.change', { v: short(total - used) });
      if ((total - used) * u > tw(c, fs) + 12) out.push(<text key="chgt" x={L + (used + (total - used) / 2) * u} y={yTop + eh / 2 + fs * 0.4} textAnchor="middle" fontSize={fs} fill={GREY}>{c}</text>);
    }
    const t = `${short(used)} ${unit}`;
    if (blockW > tw(t, fs) + 12) out.push(<text key="tot" x={L + blockW / 2} y={yTop + eh / 2 + fs * 0.4} textAnchor="middle" fontSize={fs} fill="#fff">{t}</text>);
  }
  const order = Array.from({ length: shown }, (_, i) => i);
  // The connected wallet always gets a slot, even when it came late.
  const mine = me < 0 ? -1 : me < shown ? me : shown - 1;
  for (const i of order) {
    const x = L + i * slot, isMe = i === mine;
    if (!launched) {
      const ex = x + 3, ew = slot - 6, ey = yTop, h = eh - 2.5;
      out.push(
        <g key={`e${i}`}>
          <rect x={ex + 1.25} y={ey + 1.25} width={ew - 2.5} height={h - 2.5} fill={back ? 'none' : isMe ? Y : '#fff'} stroke={K} strokeWidth="2.5" strokeDasharray={back ? '5 4' : undefined} />
          {!back && <path d={`M${ex + 2} ${ey + 2}L${ex + ew / 2} ${ey + h * 0.56}L${ex + ew - 2} ${ey + 2}`} fill="none" stroke={K} strokeWidth="2.5" strokeLinejoin="round" />}
          {!back && <circle cx={ex + ew / 2} cy={ey + h * 0.56} r={g.small ? 4.5 : 6.5} fill={K} />}
        </g>,
      );
    }
  }
  const mx = launched && figs < shown ? Math.min(figs - 1, Math.floor((mine / shown) * figs)) : mine;
  for (let i = 0; i < figs; i++) {
    const cx = L + step * (i + 0.5);
    const fw = Math.min(g.fw, step - 3), h = fw * 2.5;
    out.push(<Person key={`p${i}`} x={cx - fw / 2} y={yTop - h} h={h} />);
    if (i === mx && mine >= 0) {
      const t = s('g.you'), half = tw(t, fs) / 2 + 2;
      out.push(<text key="you" x={Math.max(L + half + 4, cx)} y={yTop - h - 7} textAnchor="middle" fontSize={fs} fill={K}>{t}</text>);
    }
  }

  const notes: ReactNode[] = [];
  if (wallets > 0) {
    notes.push(<path key="lvl" d={`M${L} ${yTop}H${R}`} stroke={K} strokeWidth="2.5" strokeDasharray="9 6" />);
    const free = inner - room;
    const signW = g.small ? 84 : 140;
    if (back && free > signW + 24) {
      notes.push(<g key="exit" transform={`translate(${L + room + (free - signW) / 2} ${top + (floor - top - signW * 0.6) / 2}) scale(${signW / 200})`}><ExitSignBody border={K} /></g>);
    } else {
      const t = (launched ? [s('g.still'), s('g.stillS')] : back ? [s('g.back'), s('g.backS')] : [s('g.same')]).find((x) => free > tw(x, fs) + 40);
      if (t) {
        notes.push(<path key="la" d={`M${L + room + 14} ${yTop - 16}l8 12 8-12z`} fill={K} />);
        notes.push(<text key="lt" x={L + room + 36} y={yTop - 6} fontSize={fs} fill={K}>{t}</text>);
      }
    }
    if (wallets > shown) notes.push(<text key="n" x={R - 10} y={top + fs + 8} textAnchor="end" fontSize={fs} fill={K}>{s('g.wallets', { n: wallets })}</text>);
  } else {
    notes.push(<text key="empty" x={W / 2} y={(top + floor) / 2 + fs * 0.4} textAnchor="middle" fontSize={fs} fill={GREY}>{s(phase === 'open' ? 'g.emptyOpen' : 'g.empty')}</text>);
  }

  // Scale under the floor.
  const scale: ReactNode[] = [];
  const ty = floor + 14 + fs * 1.2;
  const stepV = tick(scaleMax, g.ticks);
  const xMin = L + min * u, xMax = L + max * u;
  const minT = `${short(min)} ${s('g.min')}`, maxT = `${short(max)} ${s('g.max')}`;
  const same = Math.abs(xMax - xMin) < (tw(minT, fs) + tw(maxT, fs)) / 2 + 24;
  const reached = launched;
  const pill = (x: number, t: string, key: string, on: boolean) => {
    const w = tw(t, fs) + 16, cx = Math.min(W - w / 2 - 3, Math.max(w / 2 + 3, x));
    return (
      <g key={key}>
        <path d={`M${x} ${floor + 3}v14`} stroke={on ? '#fff' : Y} strokeWidth="3" />
        <rect x={cx - w / 2} y={floor + 17} width={w} height={fs * 1.6} rx="3" fill={on ? G : '#fff'} />
        <text x={cx} y={ty + 1} textAnchor="middle" fontSize={fs} fill={on ? '#fff' : K}>{t}</text>
      </g>
    );
  };
  const blocked: [number, number][] = same ? [[xMin - tw(minT + maxT, fs) / 2 - 20, xMax + tw(minT + maxT, fs) / 2 + 20]] : [[xMin - tw(minT, fs) / 2 - 14, xMin + tw(minT, fs) / 2 + 14], [xMax - tw(maxT, fs) / 2 - 14, xMax + tw(maxT, fs) / 2 + 14]];
  for (let v = 0; v <= scaleMax; v += stepV) {
    const x = L + v * u, t = short(v), half = tw(t, fs) / 2;
    scale.push(<path key={`t${v}`} d={`M${x} ${floor + 3}v9`} stroke={Y} strokeWidth="3" />);
    if (blocked.every(([a, b]) => x + half < a || x - half > b)) scale.push(<text key={`l${v}`} x={x} y={ty} textAnchor="middle" fontSize={fs} fill={Y}>{t}</text>);
  }
  if (same) scale.push(pill((xMin + xMax) / 2, `${minT}, ${maxT}`, 'mm', reached));
  else { scale.push(pill(xMin, minT, 'min', reached)); scale.push(pill(xMax, maxT, 'max', false)); }

  // Where the total can be.
  if (!launched && wallets > 0) {
    const a = L + lo * u, b = Math.max(a + 10, L + hi * u), by = floor + (g.small ? 48 : 52), bh = g.small ? 26 : 28;
    const t = [s('g.somewhere'), s('g.somewhereS')].find((x) => b - a > tw(x, fs) + 20);
    scale.push(
      <g key="band">
        <rect x={a} y={by} width={b - a} height={bh} fill={`url(#band${uid})`} stroke={Y} strokeWidth="2.5" />
        {t ? (<><rect x={(a + b) / 2 - tw(t, fs) / 2 - 7} y={by + 3} width={tw(t, fs) + 14} height={bh - 6} fill={K} /><text x={(a + b) / 2} y={by + bh / 2 + fs * 0.38} textAnchor="middle" fontSize={fs} fill={Y}>{t}</text></>) : (
          <text x={Math.min(b + 10, W - 8 - tw(s('g.somewhereS'), fs))} y={by + bh / 2 + fs * 0.38} fontSize={fs} fill={Y}>{s('g.somewhereS')}</text>
        )}
      </g>,
    );
  }
  const barY = top - g.gap - g.bar;
  const cut = launched || wallets === 0 ? (g.small ? 42 : 46) : 0;

  return (
    <svg className={only ? undefined : g.small ? 'mob' : 'desk'} viewBox={`0 0 ${W} ${H - cut}`} role="img" aria-label={label}>
      <defs>
        <pattern id={`soil${uid}`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill={K} /><rect width="2" height="16" fill={Y} opacity=".2" /></pattern>
        <pattern id={`band${uid}`} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill={K} /><circle cx="4" cy="4" r="1.5" fill={Y} /></pattern>
      </defs>
      <rect x="0" y={top} width={W} height={H - top} fill={`url(#soil${uid})`} />
      <rect x={L} y={top - 2} width={inner} height={floor - top + 2} fill="#fff" />
      <path d={`M0 ${top}H${L}V${floor}H${R}V${top}H${W}`} fill="none" stroke={K} strokeWidth="5" />
      {out}{notes}{scale}
      {launched && (
        <g>
          <rect x="0" y={barY} width={W} height={g.bar} fill={K} />
          <rect x={W / 2 - g.bar / 2} y={barY} width={g.bar} height={g.bar + g.gap + g.stem} fill={K} />
          {tw(s('g.closedL'), fs) < inner / 2 - 30 && <text x={L + 12} y={barY + g.bar / 2 + fs * 0.38} fontSize={fs} fill={Y}>{s('g.closedL')}</text>}
          {tw(s('g.closedR'), fs) < inner / 2 - 30 && <text x={R - 12} y={barY + g.bar / 2 + fs * 0.38} textAnchor="end" fontSize={fs} fill={Y}>{s('g.closedR')}</text>}
        </g>
      )}
    </svg>
  );
}

export function SealedGauge(p: SealedGaugeProps) {
  const { s } = useS();
  if (!(p.max > 0)) return null;
  const v = (n: number) => `${short(n)} ${p.unit}`;
  const label = p.phase === 'launched' ? s('g.ariaDone', { total: v(p.total), n: p.wallets }) : p.phase === 'refunding' ? s('g.ariaBack', { n: p.wallets, e: v(p.envelope) }) : s('g.aria', { n: p.wallets, e: v(p.envelope), lo: v(p.lo), hi: v(p.hi), min: v(p.min), max: v(p.max) });
  if (p.compact) return <div className="gauge"><Drawing g={MOB} label={label} only {...p} /></div>;
  return <div className="gauge"><Drawing g={DESK} label={label} {...p} /><Drawing g={MOB} label={label} {...p} /></div>;
}

/** Row size: closed envelopes, or one block once the total is known. */
export function SealedMini({ wallets, phase, share }: { wallets: number; phase: SealedPhase; share: number }) {
  const n = Math.min(wallets, 8), w = 176 / 8;
  const back = phase === 'refunding';
  return (
    <svg className="mini" viewBox="0 0 190 42" aria-hidden="true">
      <rect x="3" y="9" width="184" height="27" fill="#fff" />
      {phase === 'launched' ? <rect x="7" y="16" width={Math.max(4, 176 * Math.min(1, share))} height="16" fill={K} /> : Array.from({ length: n }, (_, i) => (
        <g key={i} fill="none" stroke={K} strokeWidth="2" strokeDasharray={back ? '4 3' : undefined}>
          <rect x={8 + i * w} y="17" width={w - 4} height="14" />
          {!back && <path d={`M${8 + i * w} 17l${(w - 4) / 2} 8 ${(w - 4) / 2}-8`} />}
        </g>
      ))}
      <path d="M3 9V36H187V9" fill="none" stroke={K} strokeWidth="6" />
      {phase === 'launched' && <path d="M0 0H190V6H98V13H92V6H0z" fill={K} />}
    </svg>
  );
}
