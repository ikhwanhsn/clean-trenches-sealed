import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
/** `?motion=off` on the address the app was opened with forces the reduced version, for screenshots and for checking it. */
const OFF = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('motion') === 'off';
if (OFF) document.documentElement.classList.add('rm');
export const reducedNow = () => OFF || !!mq?.matches;

export function useReducedMotion() {
  const [r, set] = useState(reducedNow);
  useEffect(() => { if (!mq) return; const f = () => set(reducedNow()); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  return r;
}

export function useInView<T extends Element>(margin = '0px 0px -8% 0px') {
  const ref = useRef<T | null>(null);
  const reduced = useReducedMotion();
  const [inView, set] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { set(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  // With reduced motion nothing waits for the scroll: the final state is there from the start.
  return [ref, inView || reduced] as const;
}

/** Fades and lifts its children in when they scroll into view. With reduced motion they are simply there. */
export function Reveal({ children, delay = 0, as: Tag = 'div', className = '', style }: { children: ReactNode; delay?: number; as?: 'div' | 'section' | 'li' | 'article' | 'span' | 'p'; className?: string; style?: CSSProperties }) {
  const [ref, inView] = useInView<HTMLElement>();
  return <Tag ref={ref as never} className={`rv ${inView ? 'rv-in' : ''} ${className}`} style={{ ...style, ['--rv-d' as string]: `${delay}ms` }}>{children}</Tag>;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 4);
/**
 * A number that runs to its new value instead of jumping. The final text is in the page from the first paint, so
 * nothing waits for the run, and the box keeps the width of the final text so nothing beside it moves.
 */
export function Num({ value, format, ms = 700, className }: { value: number | null | undefined; format: (v: number) => string; ms?: number; className?: string }) {
  const reduced = useReducedMotion();
  const el = useRef<HTMLSpanElement>(null);
  const from = useRef<number | null>(null);
  const fmt = useRef(format); fmt.current = format;
  useEffect(() => {
    const node = el.current; if (!node) return;
    if (value === null || value === undefined) { node.textContent = '–'; return; }
    const a = from.current; const b = value;
    from.current = b;
    node.style.minWidth = '';
    node.textContent = fmt.current(b);
    // The first value is simply shown: a figure someone is waiting for never counts up from zero.
    if (a === null || reduced || a === b || document.hidden) return;
    node.style.minWidth = `${node.getBoundingClientRect().width}px`;
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); node.textContent = fmt.current(a + (b - a) * ease(k)); if (k < 1) raf = requestAnimationFrame(step); else node.style.minWidth = ''; };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, reduced]);
  return <span ref={el} className={className} style={{ display: 'inline-block', fontVariantNumeric: 'tabular-nums' }}>{value === null || value === undefined ? '–' : format(value)}</span>;
}

/** Marks a value for a moment when it changes: green when it went up, red when it went down. The new value is shown at once. */
export function Flash({ v, children, className = '' }: { v: number | null | undefined; children: ReactNode; className?: string }) {
  const prev = useRef(v);
  const [dir, setDir] = useState<{ d: 'up' | 'down'; n: number } | null>(null);
  useEffect(() => {
    const a = prev.current; prev.current = v;
    if (a === null || a === undefined || v === null || v === undefined || a === v) return;
    setDir((o) => ({ d: v > a ? 'up' : 'down', n: (o?.n ?? 0) + 1 }));
    const h = setTimeout(() => setDir(null), 800);
    return () => clearTimeout(h);
  }, [v]);
  return <span key={dir?.n ?? 0} className={`fl ${dir ? `fl-${dir.d}` : ''} ${className}`}>{children}</span>;
}
