import { MARK_T, MARK_U, WORDMARK } from '../brand/paths';

/** One colour only: black on yellow or white, yellow on black. 'on-dark' sets the wordmark in white. */
type Tone = 'black' | 'on-dark' | 'white' | 'current';
const MARK_FILL: Record<Tone, string> = { black: '#141414', 'on-dark': '#FFE01B', white: '#FFFFFF', current: 'currentColor' };
const TEXT_FILL: Record<Tone, string> = { black: '#141414', 'on-dark': '#FFFFFF', white: '#FFFFFF', current: 'currentColor' };

/** The mark: the U is the trench, the T is the level line laid across it. 32-unit grid, 7-unit strokes, 3.5-unit gaps. */
export function Mark({ size = 28, tone = 'black', className }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d={MARK_T} fill={MARK_FILL[tone]} />
      <path d={MARK_U} fill={MARK_FILL[tone]} />
    </svg>
  );
}

export const LOCKUP_W = Math.ceil(42 + WORDMARK.full.w + 2);

/** Horizontal lockup: mark + outlined wordmark (cap height 20, baseline 26, 12 units from the mark). */
export function Lockup({ height = 30, tone = 'black', className }: { height?: number; tone?: Tone; className?: string }) {
  return (
    <svg className={className} height={height} viewBox={`0 0 ${LOCKUP_W} 32`} role="img" aria-label="Clean Trenches">
      <path d={MARK_T} fill={MARK_FILL[tone]} />
      <path d={MARK_U} fill={MARK_FILL[tone]} />
      <path transform="translate(42 26)" d={WORDMARK.full.d} fill={TEXT_FILL[tone]} />
    </svg>
  );
}

const SK = 12.25 / 20;

/** Stacked lockup for narrow spaces: two lines the height of the mark, half a stroke apart. */
export function LockupStacked({ height = 48, tone = 'black' }: { height?: number; tone?: Tone }) {
  return (
    <svg height={height} viewBox={`0 0 ${Math.ceil(42 + WORDMARK.trenches.w * SK + 2)} 32`} role="img" aria-label="Clean Trenches">
      <path d={MARK_T} fill={MARK_FILL[tone]} />
      <path d={MARK_U} fill={MARK_FILL[tone]} />
      <path transform={`translate(42 14.25) scale(${SK})`} d={WORDMARK.clean.d} fill={TEXT_FILL[tone]} />
      <path transform={`translate(42 30) scale(${SK})`} d={WORDMARK.trenches.d} fill={TEXT_FILL[tone]} />
    </svg>
  );
}
