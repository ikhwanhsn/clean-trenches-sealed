import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { en, id, type DictKey } from './dict';

export type Lang = 'en' | 'id';
const KEY = 'ct.lang';

function initialLang(): Lang {
  const stored = localStorage.getItem(KEY);
  if (stored === 'en' || stored === 'id') return stored;
  const nav = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
  return nav.startsWith('id') || nav.startsWith('ms') ? 'id' : 'en';
}

type T = (key: DictKey, vars?: Record<string, string | number>) => string;
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: T }>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(KEY, l);
    setLangState(l);
  }, []);
  const t = useCallback<T>(
    (key, vars) => {
      let s: string = (lang === 'id' ? id : en)[key] ?? en[key] ?? key;
      // {n|token|tokens} picks the word by the number.
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v)).replace(new RegExp(`\\{${k}\\|([^|}]*)\\|([^}]*)\\}`, 'g'), (_, one, many) => `${v} ${Number(v) === 1 ? one : many}`);
      return s;
    },
    [lang],
  );
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
