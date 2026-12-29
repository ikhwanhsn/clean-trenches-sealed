import { useState } from 'react';
import { Link, useTitle } from '../lib/router';
import { Icon } from '../components/Icon';
import { Panel, Alert } from '../components/ui';
import { s, type SKey } from './strings';

/** A walkthrough without a wallet. Everything on this page is made up in the browser, and the page says so. */
const ENVELOPE = 1_000;
const NAMES = ['A', 'B', 'C', 'D', 'E'];
/** How much of the column a closed block fills. The same for every wallet: that is the point. */
const CLOSED = 0.4;
type Stage = 'public' | 'sealed' | 'guessed' | 'shown';

const round = (n: number) => Math.round(n / 10) * 10;
/** Five wallets, one of them far bigger than the rest. */
function deal(): number[] {
  const out = NAMES.map(() => round(10 * 32 ** Math.random()));
  out[Math.floor(Math.random() * out.length)] = round(860 + Math.random() * 140);
  return out;
}
const usd = (n: number) => n.toLocaleString('en-US');

interface ColumnProps { name: string; amount: number; open: boolean; picked: boolean; whale: boolean; onPick?: () => void; label: string; note?: string }
function Column({ name, amount, open, picked, whale, onPick, label, note }: ColumnProps) {
  // Public: the bar is as high as the deposit. Sealed: every wallet shows the same closed block.
  const share = open ? Math.max(0.015, amount / ENVELOPE) : CLOSED;
  const body = (
    <>
      <span className={`wh-bar ${open ? 'open' : 'shut'} ${whale ? 'whale' : ''} ${picked ? 'picked' : ''}`}>
        <i style={{ transform: `translateY(${((1 - share) * 100).toFixed(2)}%)` }}>{!open && <Icon name="lock" />}</i>
      </span>
      <span className="wh-name"><b>{name}</b><span>{usd(open ? amount : ENVELOPE)}</span><em>{note}</em></span>
    </>
  );
  if (onPick) return <button type="button" className="wh-col" aria-label={s('wh.pick', { w: name })} onClick={onPick}>{body}</button>;
  return <div className="wh-col" role="img" aria-label={label}>{body}</div>;
}

export function FindTheWhale({ joinPath }: { joinPath: string }) {
  useTitle(s('wh.title'));
  const [stage, setStage] = useState<Stage>('public');
  const [amounts, setAmounts] = useState(deal);
  const [pick, setPick] = useState(-1);
  const whale = amounts.indexOf(Math.max(...amounts));
  const total = amounts.reduce((a, b) => a + b, 0);
  const open = stage === 'public' || stage === 'shown';
  // Every switch is a new launch, so nothing learned from the public one helps.
  const restart = (to: Stage) => { setAmounts(deal()); setPick(-1); setStage(to); };
  const note = (i: number) => {
    if (open && i === whale) return s('wh.whale');
    return i === pick ? s('wh.yours') : undefined;
  };
  return (
    <div className="wh">
      <header className="page-title">
        <div><h1>{s('wh.title')}</h1><p className="lead">{s('wh.lead')}</p></div>
        <div className="wh-switch" role="group" aria-label={s('wh.switch')}>
          <button type="button" aria-pressed={stage === 'public'} onClick={() => restart('public')}>{s('wh.public')}</button>
          <button type="button" aria-pressed={stage !== 'public'} onClick={() => stage === 'public' && restart('sealed')}><Icon name="lock" /> {s('wh.sealed')}</button>
        </div>
      </header>
      <Alert title={s('wh.sim')}><p>{s('wh.simBody')}</p></Alert>

      <div className="wh-stage">
        <section className={`panel wh-view wh-${stage}`}>
          <h2>{s(stage === 'public' ? 'wh.hPublic' : 'wh.hSealed')} <span className={stage === 'sealed' ? 'shut' : ''}>{stage === 'sealed' ? <><Icon name="lock" /> {s('wh.totalShut')}</> : s('wh.total', { v: usd(total) })}</span></h2>
          <div className="wh-field">
            <span className="wh-cap" aria-hidden="true"><em>{s('wh.cap')}</em></span>
            {stage === 'guessed' && <span className="wh-level" aria-hidden="true"><em>{s('wh.level')}</em></span>}
            {amounts.map((a, i) => (
              <Column
                key={NAMES[i]} name={NAMES[i]!} amount={a} open={open} picked={i === pick} whale={open && i === whale} note={note(i)}
                onPick={stage === 'sealed' ? () => { setPick(i); setStage('guessed'); } : undefined}
                label={open ? s('wh.saw', { w: NAMES[i]!, v: usd(a) }) : s('wh.sawShut', { w: NAMES[i]! })}
              />
            ))}
          </div>
        </section>
        <aside className="panel wh-say" aria-live="polite">
          <ol className="wh-dots" aria-hidden="true">{(['public', 'sealed', 'guessed', 'shown'] as const).map((x) => <li key={x} className={x === stage ? 'on' : ''} />)}</ol>
          <h3>{s(`wh.${stage}.h` as SKey, { w: NAMES[pick] ?? '' })}</h3>
          <p>{stage === 'shown' ? s(pick === whale ? 'wh.right' : 'wh.wrong', { w: NAMES[whale]!, v: usd(amounts[whale]!) }) : s(`wh.${stage}.b` as SKey, { w: NAMES[pick] ?? '', v: usd(total) })}</p>
          {stage === 'public' && <button className="btn btn-lg btn-block btn-accent" onClick={() => restart('sealed')}>{s('wh.public.go')}</button>}
          {stage === 'guessed' && <button className="btn btn-lg btn-block btn-accent" onClick={() => setStage('shown')}>{s('wh.guessed.go')}</button>}
          {stage === 'guessed' && <p className="hint">{s('wh.onlyHere')}</p>}
          {stage === 'shown' && <button className="btn btn-lg btn-block btn-accent" onClick={() => restart('sealed')}>{s('wh.again')}</button>}
        </aside>
      </div>

      <Panel title={s('wc.title')} className="wh-cmp">
        <table className="table">
          <thead><tr><th><span className="sr-only">{s('wc.title')}</span></th><th>{s('wh.public')}</th><th className="shut"><Icon name="lock" /> {s('wh.sealed')}</th></tr></thead>
          <tbody>{([1, 2, 3, 4, 5] as const).map((n) => <tr key={n}><th scope="row">{s(`wc.${n}`)}</th><td data-l={s('wh.public')}>{s(`wc.${n}p`)}</td><td className="shut" data-l={s('wh.sealed')}>{s(`wc.${n}s`)}</td></tr>)}</tbody>
        </table>
      </Panel>

      <section className="wh-next">
        <h2>{s('wn.title')}</h2>
        <p>{s('wn.body')}</p>
        <div className="row gap wrap-row"><Link className="btn btn-primary btn-lg" to={joinPath}>{s('wn.join')}</Link><Link className="btn btn-lg" to="/sealed/proof">{s('wn.proof')}</Link></div>
      </section>
    </div>
  );
}
