import { WagmiProvider } from 'wagmi';
import { Layout } from '../components/Layout';
import { Link } from '../lib/router';
import { sealedWagmi } from './net';
import { useS } from './strings';
import { SealedNetSelect, SealedTools, SealedWallet } from './shell';
import { SEALED_NAV, SealedPages, useNotice } from './pages';

/** Everything under /sealed. Has its own chain and wallet, because sealed launches need a network with Zama on it. */
export default function SealedApp({ path }: { path: string }) {
  return (
    <WagmiProvider config={sealedWagmi}>
      <Shell path={path} />
    </WagmiProvider>
  );
}

function Shell({ path }: { path: string }) {
  const { s } = useS();
  return (
    <Layout shell={{ notice: useNotice(path), wallet: <SealedWallet />, network: <SealedNetSelect />, tools: <SealedTools /> }}>
      <nav className="sl-nav" aria-label={s('list.title')}>{SEALED_NAV.map(([to, key]) => <Link key={to} to={to} aria-current={path === to ? 'page' : undefined}>{s(key)}</Link>)}</nav>
      <SealedPages path={path} />
    </Layout>
  );
}
