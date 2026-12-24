import type { ReactNode } from 'react';
import { PERSON } from '../brand/paths';

/** Sign pictograms. Round signs sit on a 120-unit circle with flat fills; colours follow BRAND.md (ISO 3864). */
const BLUE = '#0F5BB5';
const RED = '#D5281E';
const GREEN = '#12824A';
const YELLOW = '#FFE01B';
const K = '#141414';

/** The standing figure, placed inside another SVG. Its box is 0.4 x h wide. */
export function Person({ x, y, h, fill = K }: { x: number; y: number; h: number; fill?: string }) {
  const k = h / PERSON.h;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} fill={fill}>
      <circle cx={PERSON.head.cx} cy={PERSON.head.cy} r={PERSON.head.r} />
      <path d={PERSON.body} />
    </g>
  );
}

/** The figure as a small inline SVG (table cells, counts). */
export function PersonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 100" aria-hidden="true">
      <Person x={0} y={0} h={100} fill="currentColor" />
    </svg>
  );
}

/** Warning sign: yellow triangle, black border, black exclamation mark. */
export function WarnTriangle({ title }: { title?: string }) {
  return (
    <svg viewBox="0 0 100 90" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M50 6 96 84H4z" fill={YELLOW} stroke={K} strokeWidth="7" strokeLinejoin="round" />
      <path d="M50 34v24" stroke={K} strokeWidth="8" strokeLinecap="round" />
      <circle cx="50" cy="70" r="4.8" fill={K} />
    </svg>
  );
}

/** Green emergency-exit sign: running figure, arrow, door. 200 x 120. */
export function ExitSign({ title, border = '#fff' }: { title?: string; border?: string }) {
  return (
    <svg viewBox="0 0 200 120" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <ExitSignBody border={border} />
    </svg>
  );
}

export function ExitSignBody({ border = '#fff' }: { border?: string }) {
  return (
    <>
      <rect x="2" y="2" width="196" height="116" rx="6" fill={GREEN} stroke={border} strokeWidth="4" />
      <path d="M150 18h32v84h-32z" fill="#fff" />
      <g fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
        <path d="M92 40 82 66" />
        <path d="M82 66 98 80 92 102" />
        <path d="M82 66 64 76 46 74" />
        <path d="M90 44 108 52 118 42" />
        <path d="M90 44 72 50 66 38" />
      </g>
      <circle cx="98" cy="24" r="10" fill="#fff" />
      <path d="M18 60h22m-9-9 9 9-9 9" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Mandatory({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill="#fff" />
      <circle cx="60" cy="60" r="52" fill={BLUE} />
      {children}
    </svg>
  );
}

export type PictoName = 'terms' | 'deposit' | 'noentry' | 'claim' | 'clock' | 'lock' | 'check' | 'nocontact';

/** terms, deposit, claim, clock and lock are blue mandatory signs; noentry and nocontact are red prohibitions; check is the green safe-condition disc. */
export function Picto({ name }: { name: PictoName }) {
  switch (name) {
    case 'terms':
      return (
        <Mandatory>
          <path d="M40 28h30l12 12v52H40z" fill="#fff" />
          <path d="M70 28v12h12" fill="none" stroke={BLUE} strokeWidth="3" />
          <path d="M47 52h28M47 62h28M47 72h28M47 82h16" stroke={BLUE} strokeWidth="4" />
        </Mandatory>
      );
    case 'deposit':
      return (
        <Mandatory>
          <path d="M30 52h12v26h36V52h12v26a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12z" fill="#fff" />
          <path d="M60 22v40m-11-11 11 11 11-11" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </Mandatory>
      );
    case 'claim':
      return (
        <Mandatory>
          <path d="M26 34h68v9H26z" fill="#fff" />
          <path d="M28 50h14v36H28zM46 50h26v36H46zM76 50h16v36H76z" fill="#fff" />
        </Mandatory>
      );
    case 'clock':
      return (
        <Mandatory>
          <circle cx="60" cy="60" r="30" fill="none" stroke="#fff" strokeWidth="7" />
          <path d="M60 42v19l12 9" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </Mandatory>
      );
    case 'lock':
      return (
        <Mandatory>
          <path d="M44 56V46a16 16 0 0 1 32 0v10" fill="none" stroke="#fff" strokeWidth="8" />
          <rect x="34" y="54" width="52" height="38" rx="5" fill="#fff" />
          <circle cx="60" cy="70" r="5.5" fill={BLUE} />
          <path d="M60 72v9" stroke={BLUE} strokeWidth="5" strokeLinecap="round" />
        </Mandatory>
      );
    case 'noentry':
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="#fff" stroke={RED} strokeWidth="12" />
          <Person x={34} y={24} h={72} />
          <path d="M70 60h20m-8-8 8 8-8 8" fill="none" stroke={K} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M23 23 97 97" stroke={RED} strokeWidth="12" />
        </svg>
      );
    case 'nocontact':
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="#fff" stroke={RED} strokeWidth="12" />
          <path d="M34 78V58a8 8 0 0 1 8-8h36a8 8 0 0 1 8 8v20" fill="none" stroke={K} strokeWidth="8" strokeLinecap="round" />
          <path d="M60 30v26" stroke={K} strokeWidth="8" strokeLinecap="round" />
          <path d="M23 23 97 97" stroke={RED} strokeWidth="12" />
        </svg>
      );
    case 'check':
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <rect x="4" y="4" width="112" height="112" rx="12" fill={GREEN} />
          <rect x="11" y="11" width="98" height="98" rx="7" fill="none" stroke="#fff" strokeWidth="4" />
          <path d="M32 62l19 19 38-42" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
