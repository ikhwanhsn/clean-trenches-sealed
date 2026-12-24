import { text, type DictKey } from './dict';

/** A text of the interface. {n} is filled in from `vars`; {n|token|tokens} picks the word by the number. */
export function t(key: DictKey, vars?: Record<string, string | number>): string {
  let s: string = text[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v)).replace(new RegExp(`\\{${k}\\|([^|}]*)\\|([^}]*)\\}`, 'g'), (_, one, many) => `${v} ${Number(v) === 1 ? one : many}`);
  return s;
}
