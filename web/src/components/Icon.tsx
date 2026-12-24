/** Small glyph set on a 16-unit grid, drawn with a heavy stroke like sign arrows. No icon library, no emoji. */
const PATHS = {
  check: 'M2.8 8.6l3.4 3.4L13.2 4.4',
  x: 'M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8',
  arrowRight: 'M2.5 8h10.5M9 3.8L13.2 8 9 12.2',
  arrowLeft: 'M13.5 8H3M7 3.8L2.8 8 7 12.2',
  external: 'M6.5 3.5H3v9.5h9.5V9.5M9.5 3h3.5v3.5M13 3L7.5 8.5',
  lock: 'M4.8 7V5.2a3.2 3.2 0 016.4 0V7M3.5 7h9v6.5h-9z',
  clock: 'M8 2.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM8 5v3.2l2 1.3',
  chevronDown: 'M3.5 5.8L8 10.2l4.5-4.4',
  chevronUp: 'M3.5 10.2L8 5.8l4.5 4.4',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
