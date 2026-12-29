import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const subs = new Set<() => void>();
const notify = () => subs.forEach((s) => s());
window.addEventListener('popstate', notify);

export function navigate(to: string) {
  if (to === window.location.pathname + window.location.search) return;
  window.history.pushState(null, '', to);
  window.scrollTo(0, 0);
  notify();
}

export function usePath(): string {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => void subs.delete(cb);
    },
    () => window.location.pathname,
  );
}

/** A broken % code in a link is a page that does not exist, not an error. */
const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decode(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      href={to}
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    />
  );
}

export function useTitle(title: string) {
  const path = usePath();
  useEffect(() => {
    document.title = title ? `${title} · Clean Trenches` : 'Clean Trenches';
    // The same pages also answer on older addresses. This names the one that counts.
    const main = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (main) main.href = new URL(path, main.href).href;
  }, [title, path]);
}
