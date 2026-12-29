import { useState, type ReactNode } from 'react';
import { useAccount, usePublicClient } from 'wagmi';
import { formatUnits, parseAbi, zeroAddress, type Address } from 'viem';
import { Link, useTitle } from '../lib/router';
import { CopyButton, Countdown, Loading, Panel, TokenAvatar, useTokenMeta } from '../components/ui';
import { Icon } from '../components/Icon';
import { Num } from '../lib/motion';
import { fmtDate, fmtTokens, short } from '../lib/format';
import { ipfsUrl } from '../lib/flap';
import { sealedLauncherAbi } from './abi';
import { EXPLORER, LOCAL } from './net';
import { readPublic } from './zama';
import { fmtUnits, num, openedLate, phaseAt, quoteOf, SHARES, totalRange, useFactoryInfo, useSealed, useSealedNow, useWallets, type Quote, type Sealed, type SealedPhase } from './data';
import { SealedChip } from './List';
import { SealedGauge } from './Gauge';
import { ActionPanel } from './Actions';
import { SharedWithYou } from './Share';
import { span, s, type SKey } from './strings';

export function SealedLaunch({ address, factory }: { address: Address; factory: Address }) {
  const { sealed, maker, loading, unknown } = useSealed(address, factory);
  if (unknown) return <div className="blank"><b>{s('l.notFound')}</b><span>{s('l.notFoundBody')}</span><Link to="/sealed" className="btn">{s('l.back')}</Link></div>;
  if (loading || !sealed || !maker) return <Loading />;
  return <Inner l={sealed} factory={maker} />;
}

/** What a depositor paid for one million tokens. */
const pricePerMillion = (l: Sealed, q: Quote) => (num(l.poolUsed, q) / Number(formatUnits(SHARES, 6))) * 1e6;

function Inner({ l, factory }: { l: Sealed; factory: Address }) {
  const now = useSealedNow();
  const { address: me } = useAccount();
  const c = l.config;
  useTitle(`${c.name} ($${c.symbol})`);
  const meta = useTokenMeta(c.meta);
  const wallets = useWallets(l);
  const info = useFactoryInfo(factory);
  const phase = phaseAt(l, now);
  const q = quoteOf(c.quote);
  const v = (n: bigint) => `${fmtUnits(n, q)} ${q.symbol}`;
  const missed = l.missed;
  const [lo, most] = totalRange(l);
  const hi = missed && c.minRaise < most ? c.minRaise : most;
  const ticking = phase === 'upcoming' || phase === 'open';
  const feePct = info.feeBps / 100;
  const image = ipfsUrl(meta.data?.image);
  return (
    <div className="launch-page sl-page">
      <Link to="/sealed" className="crumb"><Icon name="arrowLeft" /> {s('l.back')}</Link>
      <header className="title">
        <div>
          <div className="row gap">{image && <TokenAvatar symbol={c.symbol} meta={c.meta} size={52} />}<h1>{c.name}</h1></div>
          <div className="meta">
            <span className="tick">${c.symbol}</span><SealedChip phase={phase} /><span>{s('l.sealed')}</span>
            <span>{s('l.tax', { b: c.buyTaxBps / 100, s: c.sellTaxBps / 100 })}</span><span>{s('l.window', { d: span(c.duration) })}</span>
          </div>
        </div>
        <div className={`clock ${ticking ? '' : 'done'}`}>
          {ticking ? <><small>{phase === 'open' && <span className="live-dot" />}{s(phase === 'open' ? 'l.closesIn' : 'l.opensIn')}</small><b><Countdown to={phase === 'open' ? l.end : l.start} now={now} /></b></> : <><small>{s('l.closed')}</small><b>{fmtDate(l.end)}</b></>}
        </div>
      </header>

      <div className="cols">
        <div className="cols-main">
          <section className="panel pool">
            <h2>{s('l.pool')} <span>{l.wallets === 1 ? s('l.envelope1') : s('l.envelopes', { n: l.wallets })}</span></h2>
            <div className="pool-top">
              <div className="sl-fig">
                <small>{s('l.fTotal')}</small>
                {phase === 'launched' ? (
                  <><div className="raised"><b>{fmtUnits(l.total, q)}</b></div><div className="of">{s('l.inTotal', { q: q.symbol })}<br />{s('l.fromWallets', { n: l.wallets })}</div></>
                ) : (
                  <><div className="raised sl-shut"><b><Icon name="lock" />{s(phase === 'refunding' ? 'l.missedBig' : 'l.hidden')}</b></div><div className="of">{s(openedLate(l, phase) ? 'l.lateOf' : phase === 'refunding' ? 'l.missedOf' : 'l.hiddenOf')}</div></>
                )}
              </div>
              <div className="sl-fig">
                <small>{s('l.fWallets')}</small>
                <b className="num"><Num value={l.wallets} format={(n) => Math.round(n).toLocaleString('en-US')} /></b>
                <div className="of">{s('list.each', { v: v(c.envelope) })}</div>
              </div>
              <div className="sl-fig">
                <small>{s('l.fPrice')}</small>
                {phase === 'launched' ? <><b className="num">{Number(pricePerMillion(l, q).toPrecision(4))}<span className="u">{q.symbol}</span></b><div className="of">{s('l.fPriceV', { sym: c.symbol })}</div></> : <><b className="num wait">{phase === 'refunding' ? '–' : <Icon name="lock" />}</b><div className="of">{s(phase === 'refunding' ? 'l.fPriceNone' : 'l.fPriceWait')}</div></>}
              </div>
              <PoolNote l={l} phase={phase} q={q} />
            </div>
            <SealedGauge
              need={c.minWallets} wallets={l.wallets} me={wallets.findIndex((w) => !!me && w.address.toLowerCase() === me.toLowerCase())} phase={phase} unit={q.symbol}
              envelope={num(c.envelope, q)} lo={num(lo, q)} hi={num(hi, q)} min={num(c.minRaise, q)} max={num(c.maxRaise, q)} total={num(l.total, q)} used={num(l.poolUsed, q)}
            />
          </section>

          <SharedWithYou l={l} q={q} now={now} />
          <Track l={l} phase={phase} />
          {phase === 'launched' && <TokenPanel l={l} q={q} feePct={feePct} />}
          <WhoSees l={l} phase={phase} v={v} lo={lo} hi={hi} />
          {(phase === 'launched' || l.missed) && <Check l={l} q={q} v={v} />}
          <WalletsTable l={l} rows={wallets} phase={phase} v={v} me={me} />

          <Panel title={s('k.title')}>
            {meta.data?.description && <p className="explain">{meta.data.description}</p>}
            <dl className="kv">
              <dt>{s('k.supply')}</dt><dd className="t">{s('k.supplyV')}</dd>
              <dt>{s('k.tax')}</dt><dd className="t">{s('k.taxV', { b: c.buyTaxBps / 100, s: c.sellTaxBps / 100, d: span(c.taxDuration) })}</dd>
              <dt>{s('k.split')}</dt><dd className="t">{([[c.creatorTaxBps, 'k.creator'], [c.burnBps, 'k.burn'], [c.liquidityBps, 'k.lp']] as [number, SKey][]).filter(([b]) => b > 0).map(([b, k]) => s(k, { p: b / 100 })).join(', ')}</dd>
              <dt>{s('k.creatorDep')}</dt><dd className="t">{c.creatorDeposit > 0n ? s('k.creatorDepV', { v: v(c.creatorDeposit), d: fmtDate(l.end + c.creatorLock) }) : s('k.none')}</dd>
              <dt>{s('k.by')}</dt><dd><Addr a={l.creator} /></dd>
              <dt>{s('k.contract')}</dt><dd><Addr a={l.address} /></dd>
            </dl>
          </Panel>
        </div>

        <aside className="cols-side">
          <ActionPanel key={me ?? 'none'} l={l} phase={phase} q={q} now={now} wallets={wallets} />
          {phase !== 'launched' && phase !== 'refunding' && (
            <section className="panel exit"><Icon name="exit" /><p><b>{s('a.wayOut')}</b>{s('a.wayOutBody', { d: fmtDate(l.end + 86_400) })}</p></section>
          )}
          <Panel title={s('r.title')}>
            <dl className="kv">
              <dt>{s('r.env')}</dt><dd>{v(c.envelope)}</dd>
              <dt>{s('r.min')}</dt><dd>{v(c.minRaise)}</dd>
              <dt>{s('r.max')}</dt><dd>{v(c.maxRaise)}</dd>
              <dt>{s('r.wallets')}</dt><dd>{c.minWallets}</dd>
              <dt>{s('r.fee')}</dt><dd className="t">{s('r.feeV', { p: feePct })}</dd>
              <dt>{s('r.admin')}</dt><dd className="t">{s('r.adminV')}</dd>
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  );
}


function Addr({ a }: { a: Address }) {
  if (LOCAL) return <span title={a}>{short(a, 6)}</span>;
  return <a className="link" href={`${EXPLORER}/address/${a}`} target="_blank" rel="noreferrer">{short(a, 6)}</a>;
}

function PoolNote({ l, phase, q }: { l: Sealed; phase: SealedPhase; q: Quote }) {
  const c = l.config;
  if (phase === 'launched') {
    const over = l.poolUsed < l.total ? ` ${s('note.over', { pct: ((num(l.poolUsed, q) / num(l.total, q)) * 100).toFixed(1) })}` : '';
    return <div className="pool-note callout k">{s('note.launched', { price: Number(pricePerMillion(l, q).toPrecision(4)), q: q.symbol, sym: c.symbol })}{over}</div>;
  }
  if (phase === 'refunding') return <div className="pool-note callout go">{s('note.refunding')}</div>;
  if (phase === 'ended') return <div className="pool-note callout fee">{s('note.ended')}</div>;
  if (phase === 'decrypting') return <div className="pool-note callout fee">{s('note.decrypting')}</div>;
  const missing = c.minWallets - l.wallets;
  if (missing > 0) return <div className="pool-note callout note">{missing === 1 ? s('note.few1') : s('note.few', { n: missing })}</div>;
  return <div className="pool-note callout note">{s('note.open', { min: `${fmtUnits(c.minRaise, q)} ${q.symbol}`, n: c.minWallets })}</div>;
}

function Track({ l, phase }: { l: Sealed; phase: SealedPhase }) {
  const at: Record<SealedPhase, string[]> = {
    upcoming: ['now', 'todo', 'todo', 'todo'], open: ['done', 'now', 'todo', 'todo'], ended: ['done', 'done', 'now wait', 'todo'], decrypting: ['done', 'done', 'now wait', 'todo'],
    launched: ['done', 'done', 'done', 'now'], refunding: ['done', 'done', 'done', 'now exit'],
  };
  const back = phase === 'refunding';
  const why = l.wallets < l.config.minWallets ? 't.fewer' : l.missed ? 't.missed' : 't.late';
  const steps: [string, string][] = [
    [s('t.created'), s('t.by', { who: short(l.creator) })],
    [s('t.open'), s('t.until', { d: fmtDate(l.end) })],
    [s('t.total'), phase === 'ended' || phase === 'decrypting' ? s('t.nowOpen') : back ? s(why) : s('t.wait')],
    [s(back ? 't.refund' : 't.launch'), back ? s('g.back') : phase === 'launched' ? s('t.done') : s('t.pending')],
  ];
  return <ol className="steps">{steps.map(([a, b], i) => <li key={i} className={`step ${at[phase][i]}`}><i>{i + 1}</i><b>{a}</b>{b}</li>)}</ol>;
}

function TokenPanel({ l, q, feePct }: { l: Sealed; q: Quote; feePct: number }) {
  return (
    <Panel title={s('tk.title', { sym: `$${l.config.symbol}` })}>
      <div className="token-addr">
        <code>{l.token.slice(0, -4)}<b>{l.token.slice(-4)}</b></code>
        <CopyButton text={l.token} />
        {!LOCAL && <a className="btn btn-xs" href={`https://testnet.flap.sh/bnb/${l.token}`} target="_blank" rel="noreferrer">{s('tk.flap')} <Icon name="external" /></a>}
        {!LOCAL && <a className="btn btn-xs" href={`${EXPLORER}/token/${l.token}`} target="_blank" rel="noreferrer">{s('tk.scan')} <Icon name="external" /></a>}
        {LOCAL && <span className="small muted">{s('tk.local')}</span>}
      </div>
      <div className="figs">
        <div className="fig"><b>500M</b><small>{s('tk.sold')}</small></div>
        <div className="fig"><b>{fmtUnits(l.poolUsed - l.fee, q)}<span>{q.symbol}</span></b><small>{s('tk.pool')}</small></div>
        <div className="fig"><b>{fmtUnits(l.fee, q)}<span>{q.symbol}</span></b><small>{s('tk.fee', { p: feePct })}</small></div>
      </div>
    </Panel>
  );
}

function WhoSees({ l, phase, v, lo, hi }: { l: Sealed; phase: SealedPhase; v: (n: bigint) => string; lo: bigint; hi: bigint }) {
  const open: string[] = [s('p.wallets'), s('p.each', { v: v(l.config.envelope) })];
  if (phase === 'launched') open.push(s('p.total', { v: v(l.total) }), s('p.price'));
  else if (phase === 'refunding') open.push(s('p.nototal'), ...(openedLate(l, phase) ? [s('p.late')] : []), ...(l.missed ? [s('p.under', { v: v(l.config.minRaise) })] : []));
  else if (l.wallets > 0) open.push(s('p.range', { lo: v(lo), hi: v(hi) }));
  const shut: string[] = [s('p.amount'), ...(phase === 'launched' ? [s('p.payout')] : openedLate(l, phase) ? [] : [s(phase === 'refunding' ? 'p.sumForever' : 'p.sum')]), s('p.changed')];
  return (
    <Panel title={s('p.title')}>
      <div className="sl-who">
        <div><h3><Icon name="eye" /> {s('p.public')}</h3><ul>{open.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div className="shut"><h3><Icon name="lock" /> {s('p.sealed')}</h3><ul>{shut.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <details className="sl-limits">
        <summary>{s('p.limits')}</summary>
        <ul>{[s('p.limits1'), s('p.limits2', { n: l.config.minWallets }), s('p.limits3'), s('p.limits4')].map((x) => <li key={x}>{x}</li>)}</ul>
      </details>
    </Panel>
  );
}

const kms = parseAbi(['function verifyDecryptionEIP712KMSSignatures(bytes32[] handlesList, bytes decryptedResult, bytes decryptionProof) returns (bool)']);
const pairAbi = parseAbi(['function totalSupply() view returns (uint256)', 'function balanceOf(address) view returns (uint256)']);

/** Repeats the public part of the launch from the reader's own browser: Zama's proof, the total, the pool. */
function Check({ l, q, v }: { l: Sealed; q: Quote; v: (n: bigint) => string }) {
  const { address: me } = useAccount();
  const client = usePublicClient();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [lines, setLines] = useState<{ ok: boolean; text: ReactNode }[]>([]);
  async function run() {
    setState('busy');
    setLines([]);
    const add = (ok: boolean, text: ReactNode) => setLines((p) => [...p, { ok, text }]);
    try {
      const r = await readPublic(me ?? null, l.reveal);
      const { anvil, bscTestnet } = await import('@zama-fhe/sdk/chains');
      const ok = await client!.simulateContract({ address: (LOCAL ? anvil : bscTestnet).kmsContractAddress as Address, abi: kms, functionName: 'verifyDecryptionEIP712KMSSignatures', args: [[l.reveal], r.encoded, r.proof], account: l.address });
      add(ok.result, s('v.sig'));
      if (l.token === zeroAddress) add(r.value === 0n, s('v.zero'));
      else {
        add(r.value === l.total, s('v.sum', { v: v(r.value) }));
        const [used, fee, supply, dead, zero] = await Promise.all([
          client!.readContract({ address: l.address, abi: sealedLauncherAbi, functionName: 'poolUsed' }),
          client!.readContract({ address: l.address, abi: sealedLauncherAbi, functionName: 'fee' }),
          client!.readContract({ address: l.pool, abi: pairAbi, functionName: 'totalSupply' }),
          client!.readContract({ address: l.pool, abi: pairAbi, functionName: 'balanceOf', args: ['0x000000000000000000000000000000000000dEaD'] }),
          client!.readContract({ address: l.pool, abi: pairAbi, functionName: 'balanceOf', args: [zeroAddress] }),
        ]);
        add(used <= r.value && used - fee === l.poolUsed - l.fee, s('v.poolNow', { v: `${fmtUnits(used - fee, q)} ${q.symbol}` }));
        const burned = Number(((dead + zero) * 10_000n) / supply) / 100;
        add(burned >= 99, s('v.burn', { pct: burned.toFixed(2) }));
      }
    } catch (e) {
      console.error(e);
      add(false, s('err.relayer'));
    }
    setState('done');
  }
  return (
    <Panel title={s('v.title')}>
      <div className="panel-body sl-check">
        <p>{s('v.body')}</p>
        {lines.length > 0 && <ul>{lines.map((x, i) => <li key={i} className={x.ok ? 'ok-text' : 'err-text'}><Icon name={x.ok ? 'check' : 'x'} /> <span>{x.text}{!x.ok && l.token !== zeroAddress ? ` (${s('v.fail')})` : ''}</span></li>)}</ul>}
        <button className="btn" disabled={state === 'busy'} onClick={() => void run()}>{state === 'busy' ? <><span className="spinner" /> {s('v.running')}</> : s('v.run')}</button>
      </div>
    </Panel>
  );
}

function WalletsTable({ l, rows, phase, v, me }: { l: Sealed; rows: { address: Address; settled: boolean }[]; phase: SealedPhase; v: (n: bigint) => string; me?: Address }) {
  const [all, setAll] = useState(false);
  const dep = l.config.creatorDeposit;
  if (rows.length === 0 && dep === 0n) return null;
  const over = phase === 'launched' || phase === 'refunding';
  const mine = (a: string) => !!me && a.toLowerCase() === me.toLowerCase();
  const shown = all ? rows : rows.filter((r, i) => i < 12 || mine(r.address));
  return (
    <Panel title={s('w.title')} aside={<span>{s('w.sub')}</span>}>
      <table className="table sl-wallets">
        <thead><tr><th>{s('w.wallet')}</th><th className="right">{s('w.env')}</th><th className="right">{s('w.in')}</th>{over && <th className="right">{s(phase === 'launched' ? 'w.paid' : 'w.back')}</th>}</tr></thead>
        <tbody>
          {dep > 0n && (
            <tr className={mine(l.creator) ? 'me' : ''}>
              <td><span className="addr">{short(l.creator)}</span><span className="tag">{s('w.creator')}</span></td><td className="right muted">{s('w.public')}</td><td className="right nowrap">{v(dep)}</td>
              {over && <td className="right">{l.creatorSettled ? <Icon name="check" className="ok-text" /> : <span className="muted">{s('w.no')}</span>}</td>}
            </tr>
          )}
          {shown.map((r) => (
            <tr key={r.address} className={mine(r.address) ? 'me' : ''}>
              <td><span className="addr">{short(r.address)}</span>{mine(r.address) && <span className="tag tag-me">{s('w.you')}</span>}</td>
              <td className="right nowrap">{v(l.config.envelope)}</td>
              <td className="right"><span className="sl-bar" role="img" aria-label={s('a.secret')}><Icon name="lock" /></span></td>
              {over && <td className="right">{r.settled ? <Icon name="check" className="ok-text" /> : <span className="muted">{s('w.no')}</span>}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {(shown.length < rows.length || l.wallets > rows.length) && (
        <div className="table-more"><span>{s('w.first', { a: shown.length, n: l.wallets })}</span>{shown.length < rows.length && <button type="button" className="btn btn-sm" onClick={() => setAll(true)}>{s('w.all', { n: rows.length })}</button>}</div>
      )}
    </Panel>
  );
}

export const tokenAmount = (n: bigint) => fmtTokens(n, 6);
