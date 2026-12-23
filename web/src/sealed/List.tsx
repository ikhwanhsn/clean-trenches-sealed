import type { Address } from 'viem';
import { Link, navigate, useTitle } from '../lib/router';
import { Countdown, Loading, TokenAvatar } from '../components/ui';
import { PersonIcon } from '../components/Pictogram';
import { fmtDateShort, short } from '../lib/format';
import { fmtUnits, num, openedLate, phaseAt, quoteOf, useSealedList, useSealedNow, type Sealed, type SealedPhase } from './data';
import { SealedMini } from './Gauge';
import { SealPicto } from './Pictos';
import { useS } from './strings';

export function SealedChip({ phase }: { phase: SealedPhase }) {
  const { s } = useS();
  const look = { upcoming: 'upcoming', open: 'live', ended: 'ready', decrypting: 'ready', launched: 'launched', refunding: 'refundable' }[phase];
  return <span className={`chip chip-${look}`}>{s(`st.${phase}`)}</span>;
}

const ORDER: Record<SealedPhase, number> = { open: 0, ended: 1, decrypting: 1, upcoming: 2, launched: 3, refunding: 4 };

function Row({ l, now }: { l: Sealed; now: number }) {
  const { s, lang } = useS();
  const phase = phaseAt(l, now);
  const q = quoteOf(l.config.quote);
  const to = `/sealed/${l.address}`;
  const v = (n: bigint) => `${fmtUnits(n, q)} ${q.symbol}`;
  const live = phase === 'open' || phase === 'ended' || phase === 'decrypting';
  return (
    <tr className={`clickable ${live ? 'row-open' : ''}`} onClick={() => navigate(to)}>
      <td>
        <Link to={to} className="cell-token" onClick={(e) => e.stopPropagation()}>
          <TokenAvatar symbol={l.config.symbol} meta={l.config.meta} size={live ? 56 : 44} />
          <span className="cell-token-text">
            <span className="cell-token-name" style={{ display: 'block' }}>{l.config.name}</span>
            <span className="cell-token-sub">${l.config.symbol}, {short(l.address)}</span>
          </span>
        </Link>
      </td>
      <td><SealedChip phase={phase} /></td>
      <td className="col-pool">
        <div className="pool-cell">
          <div className="n">{phase === 'launched' ? s('list.opened', { v: v(l.total) }) : openedLate(l, phase) ? s('st.refunding') : phase === 'refunding' ? s('list.never') : s('list.sealedTotal')}</div>
          <SealedMini wallets={l.wallets} phase={phase} share={num(l.poolUsed, q) / num(l.config.maxRaise, q)} />
        </div>
      </td>
      <td className="right"><span className="people"><PersonIcon />{l.wallets}</span><small className="sl-each">{s('list.each', { v: v(l.config.envelope) })}</small></td>
      <td className="right time-cell col-time">
        {phase === 'upcoming' && <><span>{s('list.opensIn')}</span> <b><Countdown to={l.start} now={now} /></b></>}
        {phase === 'open' && <><span>{s('list.closesIn')}</span> <b><Countdown to={l.end} now={now} /></b></>}
        {phase !== 'upcoming' && phase !== 'open' && <><span>{s('list.closed')}</span><br /><span className="muted">{fmtDateShort(l.end, lang)}</span></>}
      </td>
    </tr>
  );
}

export function SealedList({ factory }: { factory: Address | null }) {
  const { s } = useS();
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
          <section className="plate">
            <table className="table launch-table">
              <thead><tr><th>{s('list.col.launch')}</th><th>{s('list.col.state')}</th><th>{s('list.col.pool')}</th><th className="right">{s('list.col.wallets')}</th><th className="right">{s('list.col.time')}</th></tr></thead>
              <tbody>{rows.map((l) => <Row key={l.address} l={l} now={now} />)}</tbody>
            </table>
          </section>
          <p className="sl-tally">
            <span><b className="sten">{total}</b> {s('list.fig.launches')}</span>
            <span><b className="sten">{items.reduce((a, l) => a + l.wallets, 0)}</b> {s('list.fig.envelopes')}</span>
            <span><b className="sten">{launched}</b> {s('list.fig.launched')}</span>
            {total > items.length && items.length > 0 && <span className="muted">{s('list.more', { n: items.length, total })}</span>}
          </p>
        </>
      )}
      <ol className="sl-how">
        {([1, 2, 3, 4] as const).map((n) => (
          <li key={n}>
            <SealPicto name={(['envelope', 'number', 'total', 'price'] as const)[n - 1]!} />
            <h2>{n}. {s(`how.${n}`)}</h2>
            <p>{s(`how.${n}b`)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
