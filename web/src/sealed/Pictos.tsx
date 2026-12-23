import { Person } from '../components/Pictogram';

const BLUE = '#0F5BB5';
export function Envelope({ x, y, w, fill = '#fff', stroke = BLUE }: { x: number; y: number; w: number; fill?: string; stroke?: string }) {
  const h = w * 0.66;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={fill} />
      <path d={`M${x + 2} ${y + 2}l${w / 2 - 2} ${h * 0.55} ${w / 2 - 2} ${-h * 0.55}`} fill="none" stroke={stroke} strokeWidth={w * 0.075} strokeLinejoin="round" />
    </g>
  );
}

/** Blue mandatory signs for the four steps of a sealed launch. */
export function SealPicto({ name }: { name: 'envelope' | 'number' | 'total' | 'price' }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill="#fff" />
      <circle cx="60" cy="60" r="52" fill={BLUE} />
      {name === 'envelope' && [24, 48, 72].map((x) => <g key={x}><Envelope x={x + 1} y={64} w={22} /><Person x={x + 5} y={28} h={34} fill="#fff" /></g>)}
      {name === 'number' && (
        <>
          <Envelope x={28} y={40} w={64} />
          <circle cx="60" cy="63" r="13" fill={BLUE} />
          <path d="M55.500 62v-4a4.500 4.500 0 0 1 9 0v4" fill="none" stroke="#fff" strokeWidth="3" />
          <rect x="53" y="61.500" width="14" height="9.500" rx="1.500" fill="#fff" />
        </>
      )}
      {name === 'total' && (
        <>
          <path d="M32 34h12v12H32zM54 30h12v12H54zM76 34h12v12H76z" fill="#fff" />
          <path d="M40 54l14 12M60 50v14M80 54L66 66" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <rect x="34" y="72" width="52" height="18" fill="#fff" />
        </>
      )}
      {name === 'price' && (
        <>
          <path d="M26 34h68v9H26z" fill="#fff" />
          <path d="M55 43h10v18H55z" fill="#fff" />
          <path d="M30 52v36h60V52" fill="none" stroke="#fff" strokeWidth="8" />
        </>
      )}
    </svg>
  );
}
