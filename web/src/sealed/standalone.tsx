import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { t } from '../i18n/i18n';
import { Lockup, Mark } from '../components/Logo';
import { Icon } from '../components/Icon';
import { CHANNELS_SOON, X_HANDLE, X_URL } from '../lib/config';
import { Link, usePath } from '../lib/router';
import { sealedWagmi } from './net';
import { SealedNetSelect, SealedNetTag, SealedTools, SealedWallet } from './shell';
import { s } from './strings';
import '../fonts/fonts.css';
import '../lib/motion';
import '../styles.css';
import { SEALED_NAV, SealedPages, useNotice } from './pages';

/** The sealed app on its own: no market pages, and no server except the optional gas function. Built with --mode sealed. */
function App() {
  const raw = usePath();
  const path = raw === '/' ? '/sealed' : raw.replace(/(.)\/$/, '$1');
  const notice = useNotice(path);
  const on = (to: string) => (to === '/sealed' ? path !== '/sealed/try' && path !== '/sealed/proof' : path === to);
  return (
    <div className="app sl-alone">
      <div className="notice notice-testnet" role="note"><div className="tab"><Icon name="alert" /><span>{t('banner.tabTest')}</span></div><p>{notice}</p></div>
      <div className="apphead">
        <header className="wrap top">
          <Link to="/sealed" className="logo" aria-label="Clean Trenches Sealed"><Lockup className="logo-full" /><Mark className="logo-mark" size={26} /><span className="sl-brand">{s('net.brand')}</span></Link>
          <nav className="nav" aria-label={t('nav.label')}>
            {SEALED_NAV.map(([to, key]) => <Link key={to} to={to} className={on(to) ? 'on' : ''} aria-current={on(to) ? 'page' : undefined}>{s(key)}</Link>)}
            <SealedNetTag />
          </nav>
          <div className="head-right">
            <SealedWallet />
          </div>
        </header>
      </div>
      <main className="wrap main"><SealedPages path={path} /></main>
      <footer className="appfoot">
        <div className="wrap">
          <div className="foot-note" role="note"><Icon name="alert" title={t('banner.tab')} /><div><h3>{t('footer.unaudited')}</h3><p>{s('footer.body')}</p></div></div>
          <div className="foot-row"><Link to="/sealed" className="logo" aria-label="Clean Trenches Sealed"><Lockup height={22} /></Link><p>{t('footer.independent')}</p></div>
          <div className="foot-base">
            <SealedNetSelect />
            <ul className="foot-social" aria-label={t('footer.community')}>
              <li><a href={X_URL} target="_blank" rel="noreferrer">@{X_HANDLE} on X</a></li>
              {CHANNELS_SOON.map((c) => <li key={c}>{c} <em>{t('footer.soon')}</em></li>)}
            </ul>
          </div>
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
      <QueryClientProvider client={queryClient}><App /></QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
