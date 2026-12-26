import type { ReactNode } from 'react';
import type { Address } from 'viem';
import { Link, useTitle } from '../lib/router';
import { Loading, Plate, WarnSign } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtDate, short } from '../lib/format';
import { EARLIER, EXPLORER, LOCAL, setNet } from './net';
import { fmtUnits, openedLate, phaseAt, quoteOf, useFactoryInfo, useSealedList, useSealedNow, type Sealed } from './data';
import { SealedChip } from './List';
import { s } from './strings';
import testnet from './testnet.json';

interface Run { address: string; txs: { step: string; hash: string }[] }
const EARLIER_RUNS = (testnet.earlier as { launches: Run[] }[]).flatMap((f) => f.launches);
const RUNS = [...(testnet.launches as Run[]), ...EARLIER_RUNS];
const OLD = new Set(EARLIER_RUNS.map((l) => l.address.toLowerCase()));

const Scan = ({ kind, id }: { kind: 'address' | 'token' | 'tx'; id: string }) => <a className="link" href={`${EXPLORER}/${kind}/${id}`} target="_blank" rel="noreferrer">{short(id, 6)}</a>;

function Source({ id }: { id: string }) {
  return <a className="link" href={`https://repo.sourcify.dev/97/${id}`} target="_blank" rel="noreferrer">{s('pf.source')}</a>;
}

/** Launches on BSC testnet, read from the chain when the page opens. The local fork never appears here. */
export function SealedProof({ factory }: { factory: Address | null }) {
  useTitle(s('pf.title'));
  return (
    <div className="sl-proof">
      <header className="page-title"><div><h1>{s('pf.title')}</h1><p className="lead">{s('pf.lead')}</p></div></header>
      {LOCAL ? (
        <div className="blank"><b>{s('pf.local')}</b><span>{s('pf.localBody')}</span><button className="btn" onClick={() => setNet('testnet')}>{s('pf.toTestnet')}</button></div>
      ) : !factory ? (
        <div className="blank"><b>{s('pf.none')}</b><span>{s('pf.noneBody')}</span></div>
      ) : <Live factory={factory} />}
      <Plate title={s('pf.not')}>
        <ul className="sl-plain">{([1, 2, 3, 4] as const).map((n) => <li key={n}>{s(`pf.not${n}`)}</li>)}</ul>
      </Plate>
    </div>
  );
}

function Live({ factory }: { factory: Address }) {
  const now = useSealedNow();
  const { items, loading, error } = useSealedList(factory);
  if (loading) return <Loading />;
  if (error) return <div className="error-box"><b>{s('pf.title')}</b>{error.message.split('\n')[0]}</div>;
  // Finished launches first: they are the evidence.
  const rank = (l: Sealed) => (phaseAt(l, now) === 'launched' ? 0 : l.missed ? 1 : 2);
  const rows = [...items].sort((a, b) => rank(a) - rank(b) || b.end - a.end);
  return (
    <>
      {rows.length === 0 && <div className="blank"><b>{s('pf.none')}</b><span>{s('pf.empty')}</span></div>}
      {RUNS.length > 0 && <WarnSign title={s('pf.ours')}><p>{s('pf.oursBody')}</p></WarnSign>}
      {rows.map((l) => <Entry key={l.address} l={l} now={now} run={RUNS.find((r) => r.address.toLowerCase() === l.address.toLowerCase())} />)}
      <Contracts title={s('pf.contracts')} factory={factory} />
      {EARLIER.map((f) => <Contracts key={f} title={s('pf.earlier')} factory={f}><p className="explain">{s('pf.earlierBody')}</p></Contracts>)}
    </>
  );
}

function Contracts({ title, factory, children }: { title: string; factory: Address; children?: ReactNode }) {
  const info = useFactoryInfo(factory);
  return (
    <Plate title={title}>
      {children}
      <dl className="kv">
        <dt>{s('pf.factory')}</dt><dd className="sl-src"><Scan kind="address" id={factory} /><Source id={factory} /></dd>
        {info.implementation && <><dt>{s('pf.impl')}</dt><dd className="sl-src"><Scan kind="address" id={info.implementation} /><Source id={info.implementation} /></dd></>}
      </dl>
    </Plate>
  );
}

function Entry({ l, now, run }: { l: Sealed; now: number; run?: Run }) {
  const phase = phaseAt(l, now);
  const q = quoteOf(l.config.quote);
  const launched = phase === 'launched';
  const checkable = launched || l.missed;
  const never = phase === 'refunding' && !l.missed && !openedLate(l, phase);
  return (
    <Plate title={`${l.config.name} ($${l.config.symbol})`} aside={<SealedChip phase={phase} />}>
      <dl className="kv">
        <dt>{s('pf.launch')}</dt><dd><Scan kind="address" id={l.address} /></dd>
        {OLD.has(l.address.toLowerCase()) && <><dt>{s('pf.factory')}</dt><dd>{s('pf.madeEarlier')}</dd></>}
        <dt>{s('list.col.wallets')}</dt><dd>{l.wallets} × {fmtUnits(l.config.envelope, q)} {q.symbol}</dd>
        <dt>{s('pf.window')}</dt><dd>{fmtDate(l.end)}</dd>
        <dt>{s('pf.opened')}</dt><dd>{launched ? `${fmtUnits(l.total, q)} ${q.symbol}` : l.missed ? s('pf.zero') : s(never ? 'pf.never' : 'a.secret')}</dd>
        {launched && <><dt>{s('pf.token')}</dt><dd><Scan kind="token" id={l.token} /></dd><dt>{s('pf.pool')}</dt><dd><Scan kind="address" id={l.pool} /></dd></>}
      </dl>
      {run && (
        <details className="sl-limits">
          <summary>{s('pf.txs', { n: run.txs.length })}</summary>
          <ol className="sl-txs">{run.txs.map((t) => <li key={t.hash}><span>{t.step}</span><Scan kind="tx" id={t.hash} /></li>)}</ol>
        </details>
      )}
      <div className="table-more"><span>{s(checkable ? 'pf.checkHint' : never ? 'pf.neverHint' : 'pf.openHint')}</span><Link className="btn btn-sm" to={`/sealed/${l.address}`}>{s(checkable ? 'v.run' : 'pf.open')} <Icon name="arrowRight" /></Link></div>
    </Plate>
  );
}
