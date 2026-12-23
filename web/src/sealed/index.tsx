import { WagmiProvider } from 'wagmi';
import { isAddress } from 'viem';
import { Layout } from '../components/Layout';
import { Loading } from '../components/ui';
import { match } from '../lib/router';
import { LOCAL, sealedWagmi } from './net';
import { useFactory } from './data';
import { useS } from './strings';
import { SealedNetSelect, SealedTools, SealedWallet } from './shell';
import { SealedList } from './List';
import { SealedCreate } from './Create';
import { SealedLaunch } from './Launch';
import './sealed.css';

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
    <Layout shell={{ notice: s(LOCAL ? 'banner.local' : 'banner.testnet'), wallet: <SealedWallet />, network: <SealedNetSelect />, tools: <SealedTools /> }}>
      <Pages path={path} />
    </Layout>
  );
}

function Pages({ path }: { path: string }) {
  const { s } = useS();
  const factory = useFactory();
  if (factory.isLoading) return <Loading />;
  const m = match('/sealed/:address', path);
  if (!factory.data)
    return path === '/sealed' ? <SealedList factory={null} /> : <div className="blank"><b>{s('list.none')}</b><span>{s('list.noneBody')}</span></div>;
  if (path === '/sealed') return <SealedList factory={factory.data} />;
  if (path === '/sealed/create') return <SealedCreate factory={factory.data} />;
  if (m && isAddress(m.address)) return <SealedLaunch key={m.address} address={m.address} factory={factory.data} />;
  return <div className="blank"><b>{s('l.notFound')}</b><span>{s('l.notFoundBody')}</span></div>;
}
