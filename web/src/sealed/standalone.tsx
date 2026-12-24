import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider, useI18n } from '../i18n/i18n';
import { Lockup, Mark } from '../components/Logo';
import { WarnTriangle } from '../components/Pictogram';
import { Link, usePath } from '../lib/router';
import { sealedWagmi } from './net';
import { SealedNetSelect, SealedTools, SealedWallet } from './shell';
import { useS } from './strings';
import '@fontsource-variable/overpass';
import '@fontsource-variable/big-shoulders-stencil';
import '../styles.css';
import { SEALED_NAV, SealedPages, useNotice } from './pages';

/** The sealed app on its own: no market pages, and no server except the optional gas function. Built with --mode sealed. */
function App() {
  const raw = usePath();
  const path = raw === '/' ? '/sealed' : raw.replace(/(.)\/$/, '$1');
  const { t, lang, setLang } = useI18n();
  const { s } = useS();
  const notice = useNotice(path);
  const on = (to: string) => (to === '/sealed' ? path !== '/sealed/try' && path !== '/sealed/proof' : path === to);
  return (
    <div className="app">
      <div className="caution" role="note"><div className="tab"><WarnTriangle /><span>{t('banner.tab')}</span></div><p>{notice}</p></div>
      <div className="apphead">
        <header className="wrap top">
          <Link to="/sealed" className="logo" aria-label="Clean Trenches Sealed"><Lockup className="logo-full" /><Mark className="logo-mark" size={32} /></Link>
          <nav className="nav" aria-label={t('nav.label')}>{SEALED_NAV.map(([to, key]) => <Link key={to} to={to} className={on(to) ? 'on' : ''} aria-current={on(to) ? 'page' : undefined}>{s(key)}</Link>)}</nav>
          <div className="head-right">
            <div className="lang" role="group" aria-label={t('lang.label')}>{(['en', 'id'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}</div>
            <SealedWallet />
          </div>
        </header>
      </div>
      <main className="wrap main"><SealedPages path={path} /></main>
      <footer className="appfoot">
        <div className="wrap">
          <div className="warnplate" role="note"><WarnTriangle title={t('banner.tab')} /><div><h3>{t('footer.unaudited')}</h3><p>{t('footer.noAdmin')}</p></div></div>
          <div className="foot-row"><Link to="/sealed" className="logo" aria-label="Clean Trenches Sealed"><Lockup tone="on-dark" /></Link><p>{t('footer.independent')}</p></div>
          <div className="foot-base"><SealedNetSelect /></div>
        </div>
      </footer>
      <SealedTools />
    </div>
  );
}

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={sealedWagmi}>
      <QueryClientProvider client={queryClient}><I18nProvider><App /></I18nProvider></QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
