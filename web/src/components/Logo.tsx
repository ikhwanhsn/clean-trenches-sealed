import { LOCKUP, MARK, MARK_SLOT, WORDMARK } from '../brand/paths';

/** The logo is one colour and takes it from the text around it: bone on warm black, ink on bone or white. */
export function Mark({ size = 28, className, title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={MARK} fill="currentColor" />
    </svg>
  );
}

const EM = 64 * LOCKUP.em;
const K = EM / 100;
const WX = 64 + EM * LOCKUP.gap;
const mid = (cap: number, at = 32) => Math.round((at + (cap * K) / 2) * 100) / 100;
export const LOCKUP_W = Math.ceil(WX + WORDMARK.full.w * K + 2);

/** Horizontal lockup: the mark, then the outlined wordmark half an em away, centred on its cap height. */
export function Lockup({ height = 24, className }: { height?: number; className?: string }) {
  return (
    <svg className={className} height={height} viewBox={`0 0 ${LOCKUP_W} 64`} role="img" aria-label="Clean Trenches" fill="currentColor">
      <path d={MARK} />
      <path transform={`translate(${WX} ${mid(WORDMARK.full.cap)}) scale(${K})`} d={WORDMARK.full.d} />
    </svg>
  );
}

const SK = 0.27;
const SX = 78;
export const STACKED_W = Math.ceil(SX + WORDMARK.trenches.w * SK + 2);

/** Stacked lockup for narrow spaces: two lines beside the mark. */
export function LockupStacked({ height = 48, className }: { height?: number; className?: string }) {
  return (
    <svg className={className} height={height} viewBox={`0 0 ${STACKED_W} 64`} role="img" aria-label="Clean Trenches" fill="currentColor">
      <path d={MARK} />
      <path transform={`translate(${SX} 28.5) scale(${SK})`} d={WORDMARK.clean.d} />
      <path transform={`translate(${SX} 56.5) scale(${SK})`} d={WORDMARK.trenches.d} />
    </svg>
  );
}

/** The mark drawing itself: the coin lands, then the level slot runs in from the right. Plays once; a new key replays it. */
export function MarkAnimated({ size = 96 }: { size?: number }) {
  return (
    <svg className="mark-anim" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Clean Trenches">
      <defs>
        <mask id="ma-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <rect width="64" height="64" fill="#fff" />
          <rect className="ma-slot" x={MARK_SLOT.x} y={MARK_SLOT.y} width={MARK_SLOT.w} height={MARK_SLOT.h} fill="#000" />
        </mask>
      </defs>
      <g className="ma-coin"><circle cx="32" cy="32" r="28" fill="currentColor" mask="url(#ma-cut)" /></g>
      <rect className="ma-line" x="0" y="31.25" width="64" height="1.5" fill="currentColor" />
    </svg>
  );
}
