import { isAddress, type Address } from 'viem';
import { Loading } from '../components/ui';
import { match } from '../lib/router';
import { LOCAL } from './net';
import { phaseAt, useFactory, useSealedList, useSealedNow } from './data';
import { s, type SKey } from './strings';
import { SealedList } from './List';
import { SealedCreate } from './Create';
import { SealedLaunch } from './Launch';
import { FindTheWhale } from './Whale';
import { SealedProof } from './Proof';
import '../launch.css';
import './sealed.css';

export const SEALED_NAV: [string, SKey][] = [['/sealed', 'nav.launches'], ['/sealed/try', 'nav.try'], ['/sealed/proof', 'nav.proof']];

export function useNotice(path: string): string {
  return s(path === '/sealed/try' ? 'banner.try' : LOCAL ? 'banner.local' : 'banner.testnet');
}

/** Every sealed screen sits in one `.sl` box: the styles in sealed.css are written under it. */
export function SealedPages({ path }: { path: string }) {
  return <div className="sl"><Page path={path} /></div>;
}

function Page({ path }: { path: string }) {
  const factory = useFactory();
  if (path === '/sealed/try') return <Try factory={factory.data ?? null} />;
  if (factory.isLoading) return <Loading />;
  if (path === '/sealed/proof') return <SealedProof factory={factory.data ?? null} />;
  const m = match('/sealed/:address', path);
  if (!factory.data)
    return path === '/sealed' ? <SealedList factory={null} /> : <div className="blank"><b>{s('list.none')}</b><span>{s('list.noneBody')}</span></div>;
  if (path === '/sealed') return <SealedList factory={factory.data} />;
  if (path === '/sealed/create') return <SealedCreate factory={factory.data} />;
  if (m && isAddress(m.address)) return <SealedLaunch key={m.address} address={m.address} factory={factory.data} />;
  return <div className="blank"><b>{s('l.notFound')}</b><span>{s('l.notFoundBody')}</span></div>;
}

/** Sends people who want the real thing to a launch that is open now, or to the list. */
function Try({ factory }: { factory: Address | null }) {
  const now = useSealedNow();
  const { items } = useSealedList(factory);
  const open = items.filter((l) => phaseAt(l, now) === 'open').sort((a, b) => b.end - a.end)[0];
  return <FindTheWhale joinPath={open ? `/sealed/${open.address}` : '/sealed'} />;
}
