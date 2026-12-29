import type { Address } from 'viem';
import { Link, navigate, useTitle } from '../lib/router';
import { Countdown, Loading, TokenAvatar } from '../components/ui';
import { Icon } from '../components/Icon';
import { Num } from '../lib/motion';
import { fmtDateShort, short } from '../lib/format';
import { fmtUnits, num, openedLate, phaseAt, quoteOf, useSealedList, useSealedNow, type Sealed, type SealedPhase } from './data';
import { SealedMini, StepArt } from './Gauge';
import { s } from './strings';

export function SealedChip({ phase }: { phase: SealedPhase }) {
  const look = { upcoming: 'upcoming', open: 'live', ended: 'ready', decrypting: 'ready', launched: 'launched', refunding: 'refundable' }[phase];
  return <span className={`chip chip-${look}`}>{s(`st.${phase}`)}</span>;
}

const ORDER: Record<SealedPhase, number> = { open: 0, ended: 1, decrypting: 1, upcoming: 2, launched: 3, refunding: 4 };
const count = (n: number) => Math.round(n).toLocaleString('en-US');

function Row({ l, now }: { l: Sealed; now: number }) {
  const phase = phaseAt(l, now);
  const q = quoteOf(l.config.quote);
  const to = `/sealed/${l.address}`;
  const v = (n: bigint) => `${fmtUnits(n, q)} ${q.symbol}`;
  const live = phase === 'open' || phase === 'ended' || phase === 'decrypting';
  return (
    <tr className={`clickable ${live ? 'row-open' : ''}`} onClick={() => navigate(to)}>
      <td>
        <Link to={to} className="cell-token" onClick={(e) => e.stopPropagation()}>
          <TokenAvatar symbol={l.config.symbol} meta={l.config.meta} size={36} />
          <span className="cell-token-text">
            <span className="cell-token-name">{l.config.name}</span>
            <span className="cell-token-sub">${l.config.symbol}, {short(l.address)}</span>
          </span>
        </Link>
      </td>
      <td><SealedChip phase={phase} /></td>
      <td className="col-pool">
        <div className="pool-cell">
          <SealedMini wallets={l.wallets} phase={phase} share={num(l.poolUsed, q) / num(l.config.maxRaise, q)} />
          <div className="n">{phase === 'launched' ? s('list.opened', { v: v(l.total) }) : openedLate(l, phase) ? s('st.refunding') : phase === 'refunding' ? s('list.never') : <><Icon name="lock" /> {s('list.sealedTotal')}</>}</div>
        </div>
      </td>
      <td className="right"><span className="people"><Icon name="user" />{l.wallets}</span><small className="sl-each">{s('list.each', { v: v(l.config.envelope) })}</small></td>
      <td className="right time-cell col-time">
        {phase === 'upcoming' && <><span>{s('list.opensIn')}</span> <b><Countdown to={l.start} now={now} /></b></>}
        {phase === 'open' && <><span>{s('list.closesIn')}</span> <b><Countdown to={l.end} now={now} /></b></>}
        {phase !== 'upcoming' && phase !== 'open' && <><span>{s('list.closed')}</span> <b className="dim">{fmtDateShort(l.end)}</b></>}
      </td>
    </tr>
  );
}

export function SealedList({ factory }: { factory: Address | null }) {
  useTitle(s('list.title'));
  const now = useSealedNow();
  const { items, loading, error, total } = useSealedList(factory);
  const rows = [...items].sort((a, b) => ORDER[phaseAt(a, now)] - ORDER[phaseAt(b, now)] || b.end - a.end);
  const launched = items.filter((l) => phaseAt(l, now) === 'launched').length;
  return (
    <div className="sl-list">
      <header className="page-title">
        <div>
          <h1>{s('list.title')}</h1>
          <p className="lead">{s('list.lead')}</p>
        </div>
        {factory && <Link to="/sealed/create" className="btn btn-primary btn-lg">{s('list.create')}</Link>}
      </header>
      {!factory ? (
        <div className="blank"><b>{s('list.none')}</b><span>{s('list.noneBody')}</span></div>
      ) : loading ? <Loading /> : error ? (
        <div className="error-box"><b>{s('list.title')}</b>{error.message.split('\n')[0]}</div>
      ) : rows.length === 0 ? (
        <div className="blank"><b>{s('list.empty')}</b><span>{s('list.emptyBody')}</span><Link to="/sealed/create" className="btn btn-primary">{s('list.create')}</Link></div>
      ) : (
        <>
          <div className="sl-stats">
            <dl>
              <div><dt>{s('list.fig.launches')}</dt><dd><Num value={total} format={count} /></dd></div>
              <div><dt>{s('list.fig.envelopes')}</dt><dd><Num value={items.reduce((a, l) => a + l.wallets, 0)} format={count} /></dd></div>
              <div><dt>{s('list.fig.launched')}</dt><dd><Num value={launched} format={count} /></dd></div>
            </dl>
            {total > items.length && items.length > 0 && <p>{s('list.more', { n: items.length, total })}</p>}
          </div>
          <section className="panel">
            <table className="table launch-table">
              <thead><tr><th>{s('list.col.launch')}</th><th>{s('list.col.state')}</th><th className="col-pool">{s('list.col.pool')}</th><th className="right">{s('list.col.wallets')}</th><th className="right col-time">{s('list.col.time')}</th></tr></thead>
              <tbody>{rows.map((l) => <Row key={l.address} l={l} now={now} />)}</tbody>
            </table>
          </section>
        </>
      )}
      <ol className="sl-how">
        {([1, 2, 3, 4] as const).map((n) => (
          <li key={n}>
            <StepArt name={(['envelope', 'number', 'total', 'price'] as const)[n - 1]!} />
            <h2><span className="num">{n}</span>{s(`how.${n}`)}</h2>
            <p>{s(`how.${n}b`)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
