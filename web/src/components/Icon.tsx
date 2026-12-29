/** Small line glyphs on a 16-unit grid, 1.6 units thick with round ends. No icon library, no emoji. */
const PATHS = {
  check: 'M3 8.4l3.2 3.2L13 4.6',
  x: 'M4 4l8 8M12 4l-8 8',
  arrowRight: 'M2.8 8h10.4M9.4 4.2L13.2 8l-3.8 3.8',
  arrowLeft: 'M13.2 8H2.8M6.6 4.2L2.8 8l3.8 3.8',
  external: 'M6.4 3.6H3.4v9h9V9.6M9.6 3.2h3.2v3.2M12.6 3.4L7.6 8.4',
  lock: 'M5 7V5.3a3 3 0 016 0V7M3.6 7h8.8v6.4H3.6z',
  clock: 'M8 2.4a5.6 5.6 0 100 11.2A5.6 5.6 0 008 2.4zM8 5v3.2l2 1.3',
  chevronDown: 'M3.8 6L8 10.2 12.2 6',
  chevronUp: 'M3.8 10L8 5.8l4.2 4.2',
  alert: 'M8 2.4l6.2 10.8H1.8L8 2.4zM8 6.6v3M8 11.4v.1',
  info: 'M8 2.2a5.8 5.8 0 100 11.6A5.8 5.8 0 008 2.2zM8 7.4v3.4M8 5.2v.1',
  user: 'M8 7.8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3.2 13.4c.5-2.2 2.3-3.4 4.8-3.4s4.3 1.2 4.8 3.4',
  exit: 'M6.4 2.6H3v10.8h3.4M9.8 5l3 3-3 3M12.6 8H6.4',
  doc: 'M4 2.4h5.2l2.8 2.8v8.4H4zM9.2 2.4v2.8H12M6.2 8.4h3.6M6.2 10.8h3.6',
  deposit: 'M8 2.4v7M5.2 6.8L8 9.6l2.8-2.8M2.8 10.6v2.8h10.4v-2.8',
  mail: 'M2.2 3.8h11.6v8.4H2.2zM2.6 4.2L8 8.6l5.4-4.4',
  eye: 'M1.6 8c1.6-2.8 3.7-4.2 6.4-4.2s4.8 1.4 6.4 4.2c-1.6 2.8-3.7 4.2-6.4 4.2S3.2 10.8 1.6 8zM8 9.9a1.9 1.9 0 100-3.8 1.9 1.9 0 000 3.8z',
  level: 'M1.8 8h12.4M4 4.6v6.8M8 3.2v9.6M12 5.6v4.8',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = '', title }: { name: IconName; className?: string; title?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={PATHS[name]} />
    </svg>
  );
}
