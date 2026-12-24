import { useState } from 'react';
import { Link, useTitle } from '../lib/router';
import { Person } from '../components/Pictogram';
import { Icon } from '../components/Icon';
import { Plate, WarnSign } from '../components/ui';
import { useS, type SKey } from './strings';

/** A walkthrough without a wallet. Everything on this page is made up in the browser, and the page says so. */
const ENVELOPE = 1_000;
const NAMES = ['A', 'B', 'C', 'D', 'E'];
type Stage = 'public' | 'sealed' | 'guessed' | 'shown';

const round = (n: number) => Math.round(n / 10) * 10;
/** Five wallets, one of them far bigger than the rest. */
function deal(): number[] {
  const out = NAMES.map(() => round(10 * 32 ** Math.random()));
  out[Math.floor(Math.random() * out.length)] = round(860 + Math.random() * 140);
  return out;
}
const usd = (n: number) => n.toLocaleString('en-US');

interface ColumnProps { name: string; amount: number; open: boolean; picked: boolean; onPick?: () => void; label: string; note?: string }
function Column({ name, amount, open, picked, onPick, label, note }: ColumnProps) {
  const { s } = useS();
  // Public: the block is as high as the deposit. Sealed: everyone stands on the same envelope.
  const height = open ? 8 + (amount / ENVELOPE) * 150 : 64;
  const body = (
    <>
      <svg className="wh-man" viewBox="0 0 40 100" aria-hidden="true"><Person x={0} y={0} h={100} /></svg>
      <span className={`wh-block ${open ? 'open' : ''} ${picked ? 'picked' : ''}`} style={{ height }}>
        {!open && <svg viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 50 38 100 0" fill="none" stroke="#141414" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg>}
        {!open && <i><Icon name="lock" /></i>}
      </span>
      <span className="wh-name"><b>{name}</b><span>{usd(open ? amount : ENVELOPE)}</span><em>{note}</em></span>
    </>
  );
  if (onPick) return <button type="button" className="wh-col" aria-label={s('wh.pick', { w: name })} onClick={onPick}>{body}</button>;
  return <div className="wh-col" role="img" aria-label={label}>{body}</div>;
}

export function FindTheWhale({ joinPath }: { joinPath: string }) {
  const { s } = useS();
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
          <button type="button" aria-pressed={stage !== 'public'} onClick={() => stage === 'public' && restart('sealed')}>{s('wh.sealed')}</button>
        </div>
      </header>
      <WarnSign title={s('wh.sim')}><p>{s('wh.simBody')}</p></WarnSign>

      <div className="wh-stage">
        <section className="plate">
          <h2>{s(stage === 'public' ? 'wh.hPublic' : 'wh.hSealed')} <span>{stage === 'sealed' ? s('wh.totalShut') : s('wh.total', { v: usd(total) })}</span></h2>
          <div className="wh-trench">
            {amounts.map((a, i) => (
              <Column
                key={NAMES[i]} name={NAMES[i]!} amount={a} open={open} picked={i === pick} note={note(i)}
                onPick={stage === 'sealed' ? () => { setPick(i); setStage('guessed'); } : undefined}
                label={open ? s('wh.saw', { w: NAMES[i]!, v: usd(a) }) : s('wh.sawShut', { w: NAMES[i]! })}
              />
            ))}
          </div>
        </section>
        <aside className="plate dep" aria-live="polite">
          <div className="action">
            <h3>{s(`wh.${stage}.h` as SKey, { w: NAMES[pick] ?? '' })}</h3>
            <p>{stage === 'shown' ? s(pick === whale ? 'wh.right' : 'wh.wrong', { w: NAMES[whale]!, v: usd(amounts[whale]!) }) : s(`wh.${stage}.b` as SKey, { w: NAMES[pick] ?? '', v: usd(total) })}</p>
            {stage === 'public' && <button className="btn btn-lg btn-block btn-accent" onClick={() => restart('sealed')}>{s('wh.public.go')}</button>}
            {stage === 'guessed' && <button className="btn btn-lg btn-block btn-accent" onClick={() => setStage('shown')}>{s('wh.guessed.go')}</button>}
            {stage === 'guessed' && <p className="hint">{s('wh.onlyHere')}</p>}
            {stage === 'shown' && <button className="btn btn-lg btn-block btn-accent" onClick={() => restart('sealed')}>{s('wh.again')}</button>}
          </div>
        </aside>
      </div>

      <Plate title={s('wc.title')} className="wh-cmp">
        <table className="table">
          <thead><tr><th><span className="sr-only">{s('wc.title')}</span></th><th>{s('wh.public')}</th><th>{s('wh.sealed')}</th></tr></thead>
          <tbody>{([1, 2, 3, 4, 5] as const).map((n) => <tr key={n}><th scope="row">{s(`wc.${n}`)}</th><td data-l={s('wh.public')}>{s(`wc.${n}p`)}</td><td className="shut" data-l={s('wh.sealed')}>{s(`wc.${n}s`)}</td></tr>)}</tbody>
        </table>
      </Plate>

      <section className="wh-next">
        <h2>{s('wn.title')}</h2>
        <p>{s('wn.body')}</p>
        <div className="row gap wrap-row"><Link className="btn btn-primary btn-lg" to={joinPath}>{s('wn.join')}</Link><Link className="btn btn-lg" to="/sealed/proof">{s('wn.proof')}</Link></div>
      </section>
    </div>
  );
}
