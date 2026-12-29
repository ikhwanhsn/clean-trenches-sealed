import { useEffect, useRef, useState } from 'react';
import { useAccount, useBalance, useReadContract, useReadContracts, useSignTypedData } from 'wagmi';
import { readContract } from 'wagmi/actions';
import { formatUnits, parseAbi, parseSignature, zeroAddress, zeroHash, type Address, type Hex } from 'viem';
import { Icon } from '../components/Icon';
import { fromUnits, toUnits } from '../lib/amount';
import { Unclear } from '../components/ui';
import { fmtBnb, fmtDate, fmtTokens } from '../lib/format';
import { sealedAssetAbi, sealedLauncherAbi } from './abi';
import { CLAIM_BATCH, needChain, SEALED_CHAIN, sealedWagmi } from './net';
import { encryptAmount, readPrivate, readPublic, zama } from './zama';
import { fmtUnits, leastSeal, SHARE_DECIMALS, useMine, type Quote, type Sealed, type SealedPhase } from './data';
import { FlowStatus, useFlow } from './flow';
import { ShareNumber } from './Share';
import { TestWalletGas, TestWalletStart } from './TestWallet';
import { s } from './strings';

const usdAbi = parseAbi([
  'function mint(address,uint256)', 'function balanceOf(address) view returns (uint256)', 'function nonces(address) view returns (uint256)', 'function name() view returns (string)',
  'function symbol() view returns (string)', 'function decimals() view returns (uint8)',
]);

interface Props { l: Sealed; phase: SealedPhase; q: Quote; now: number; wallets: { address: Address; settled: boolean }[] }

/** Numbers this browser sealed or read back, kept in memory only, so the page can show them without asking again. */
const known = new Map<Hex, bigint>();

export function ActionPanel(p: Props) {
  const { l, phase, q } = p;
  const { address: me } = useAccount();
  const mine = useMine(l, me);
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const read = useFlow();
  const value = mine.handle !== zeroHash ? known.get(mine.handle) : undefined;
  const creator = !!me && me.toLowerCase() === l.creator.toLowerCase();
  const back = phase === 'refunding';
  return (
    <section className={`panel dep action-panel ${back ? 'is-exit' : ''}`}>
      {me && !creator && mine.ready && (
        <div className="mine">
          <div><small><Icon name="eye" /> {s('a.put')}</small><b className={mine.has ? '' : 'long'}>{mine.has ? <>{fmtUnits(l.config.envelope, q)}<span>{q.symbol}</span></> : s(phase === 'open' || phase === 'upcoming' ? 'a.nothing' : 'a.none')}</b></div>
          <div>
            <small><Icon name="lock" /> {s('a.inside')}</small>
            {!mine.has ? <b className="long">{s(phase === 'open' || phase === 'upcoming' ? 'a.nothing' : 'a.none')}</b> : value !== undefined ? <b>{fmtUnits(value, q)}<span>{q.symbol}</span></b> : (
              <button className="btn btn-xs" disabled={read.busy} title={s('a.readHint')} onClick={() => void read.run(async (r) => { r.step('s.read'); known.set(mine.handle, (await readPrivate(me, [{ handle: mine.handle, contract: l.address }]))[mine.handle]!); refresh(); })}>
                {read.busy ? <span className="spinner" /> : <Icon name="lock" />} {s('a.read')}
              </button>
            )}
          </div>
        </div>
      )}
      {read.state.status === 'error' && <div className="action"><FlowStatus state={read.state} /></div>}
      {!me && phase !== 'ended' && phase !== 'decrypting' && <div className="action"><p className="action-note">{s('a.connect')}</p>{phase === 'open' && <TestWalletStart />}</div>}
      <TestWalletGas />
      {me && creator && !back && phase !== 'launched' && <div className="action"><p className="action-note"><Icon name="lock" /> {s('a.creator')}</p></div>}
      {me && !creator && phase === 'upcoming' && <div className="action"><p className="action-note"><Icon name="clock" /> {s('a.notYet')}</p></div>}
      {me && !creator && phase === 'open' && mine.ready && <SealForm {...p} me={me} has={mine.has} value={value} />}
      {(phase === 'ended' || phase === 'decrypting') && <OpenTotal {...p} me={me} />}
      {phase === 'launched' && me && mine.ready && <Payout {...p} me={me} has={mine.has} settled={mine.settled} creator={creator} />}
      {back && (!me || mine.ready) && <Refund {...p} me={me} has={mine.has} settled={mine.settled} creator={creator} />}
      {me && mine.has && <ShareNumber key={me} l={l} me={me} now={p.now} />}
    </section>
  );
}

function SealForm({ l, q, me, has, value }: Props & { me: Address; has: boolean; value?: bigint }) {
  const c = l.config;
  const least = leastSeal(c.envelope);
  const wanted = c.envelope * l.quoteRate;
  const [text, setText] = useState('');
  const flow = useFlow();
  const mint = useFlow();
  const { signTypedDataAsync } = useSignTypedData();
  const bnb = useBalance({ address: me, query: { refetchInterval: 5_000 } });
  const usd = useReadContract({ address: c.quote, abi: usdAbi, functionName: 'balanceOf', args: [me], query: { enabled: !q.native, refetchInterval: 5_000 } });
  const gate = useReadContracts({
    contracts: [{ address: c.gateToken, abi: usdAbi, functionName: 'balanceOf', args: [me] }, { address: c.gateToken, abi: usdAbi, functionName: 'symbol' }, { address: c.gateToken, abi: usdAbi, functionName: 'decimals' }],
    query: { enabled: c.gateToken !== zeroAddress },
  });
  // Load the encryption engine while the amount is being typed.
  useEffect(() => void zama(me).catch(() => {}), [me]);
  const amount = toUnits(text, q.decimals);
  const ok = amount !== null && amount >= least && amount <= c.envelope;
  const v = (n: bigint) => `${fmtUnits(n, q)} ${q.symbol}`;
  const pct = amount === null ? 0 : Math.min(100, Math.max(0, Number((amount * 1000n) / c.envelope) / 10));
  const put = (n: number) => setText(fromUnits((c.envelope * BigInt(Math.round(n))) / 100n, q.decimals));
  useEffect(() => { if (value !== undefined) setText((t) => t || fromUnits(value, q.decimals)); }, [value, q.decimals]);

  const gateBal = gate.data?.[0].result as bigint | undefined;
  if (!has && gateBal !== undefined && gateBal < c.gateMinBalance) {
    const dec = Number(gate.data?.[2].result ?? 18);
    return <div className="action"><div className="gate-note sl-gate"><Icon name="lock" /><p>{s('a.gate', { v: Number(formatUnits(c.gateMinBalance, dec)).toLocaleString('en-US'), sym: String(gate.data?.[1].result ?? ''), have: Number(formatUnits(gateBal, dec)).toLocaleString('en-US') })}</p></div></div>;
  }
  if (!has && !q.native && usd.data !== undefined && usd.data < wanted)
    return (
      <div className="action">
        <p className="action-note">{s('a.mintHint', { have: Number(formatUnits(usd.data, 18)).toLocaleString('en-US'), v: fmtUnits(c.envelope, q) })}</p>
        <button className="btn btn-lg btn-block btn-accent" disabled={mint.busy} onClick={() => void mint.run(async (r) => { await r.tx({ address: c.quote, abi: usdAbi, functionName: 'mint', args: [me, wanted] }); })}>{s('a.mint', { v: fmtUnits(c.envelope, q) })}</button>
        <FlowStatus state={mint.state} />
      </div>
    );
  if (!has && q.native && bnb.data && bnb.data.value < wanted) return <div className="action"><p className="action-note">{s('a.noBnb', { have: fmtBnb(bnb.data.value), v: fmtUnits(c.envelope, q) })}</p></div>;

  const submit = () =>
    flow.run(async (r) => {
      r.step('s.encrypt');
      const input = await encryptAmount(me, l.address, amount!);
      const L = { address: l.address, abi: sealedLauncherAbi } as const;
      if (has || q.native) await r.tx({ ...L, functionName: 'seal', args: [...input], value: has ? 0n : wanted });
      else {
        r.step('s.permit');
        const [nonce, name, block] = await Promise.all([
          readContract(sealedWagmi, { address: c.quote, abi: usdAbi, functionName: 'nonces', args: [me] }),
          readContract(sealedWagmi, { address: c.quote, abi: usdAbi, functionName: 'name' }),
          Promise.resolve(BigInt(l.end + 86_400)),
        ]);
        await needChain();
        const signature = await signTypedDataAsync({
          domain: { name, version: '1', chainId: SEALED_CHAIN.id, verifyingContract: c.quote },
          types: { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] },
          primaryType: 'Permit', message: { owner: me, spender: l.address, value: wanted, nonce, deadline: block },
        });
        const sig = parseSignature(signature);
        await r.tx({ ...L, functionName: 'sealWithPermit', args: [...input, block, Number(sig.v ?? BigInt(sig.yParity + 27)), sig.r, sig.s] });
      }
      known.set(await readContract(sealedWagmi, { ...L, functionName: 'sealedAmountOf', args: [me] }) as Hex, amount!);
    });

  return (
    <form className="action" onSubmit={(e) => { e.preventDefault(); if (ok && !flow.busy) void submit(); }}>
      <h3><label htmlFor="seal-amount">{s(has ? 'a.change' : 'a.howMuch')}</label></h3>
      <div className="input-group"><input id="seal-amount" inputMode="decimal" autoComplete="off" placeholder={fmtUnits(c.envelope / 2n, q)} value={text} onChange={(e) => setText(e.target.value)} /><span className="suffix">{q.symbol}</span></div>
      <Unclear text={text} />
      <input className="sl-range" type="range" min={1} max={100} value={Math.round(pct) || 1} aria-label={s('a.howMuch')} onChange={(e) => put(Number(e.target.value))} />
      <div className="quick">{[25, 50, 75].map((n) => <button type="button" key={n} onClick={() => put(n)}>{n}%</button>)}<button type="button" onClick={() => put(100)}>{s('a.max')}</button></div>
      <p className="hint">{s('a.range', { min: v(least), max: v(c.envelope) })}</p>
      <ul className="sl-lines">
        {has ? <li><Icon name="eye" /> <span>{s('a.changeLine')}</span></li> : <li><Icon name="eye" /> <span>{s('a.publicLine', { v: v(c.envelope) })}</span></li>}
        {ok && <li className="shut"><Icon name="lock" /> <span>{s('a.secretLine', { v: v(amount!) })}</span></li>}
      </ul>
      <button className="btn btn-accent btn-lg btn-block" disabled={!ok || flow.busy}>{ok ? s(has ? 'a.reseal' : 'a.seal', { v: v(amount!) }) : s('a.sealEmpty')}</button>
      <FlowStatus state={flow.state} done={s('a.sealed')} />
    </form>
  );
}

function OpenTotal({ l, phase, me }: Props & { me?: Address }) {
  const flow = useFlow();
  const L = { address: l.address, abi: sealedLauncherAbi } as const;
  const go = () =>
    flow.run(async (r) => {
      if (phase === 'ended') {
        r.step('s.close');
        await r.tx({ ...L, functionName: 'close' });
        if ((await readContract(sealedWagmi, { ...L, functionName: 'phase' })) === 5) return;
      }
      r.step('s.decrypt');
      const handle = (await readContract(sealedWagmi, { ...L, functionName: 'revealHandle' })) as Hex;
      const { value, proof } = await readPublic(me ?? null, handle);
      await r.tx({ ...L, functionName: 'finalize', args: [value, proof] }, 's.launch');
    });
  return (
    <div className="action">
      <h3>{s('a.openTitle')}</h3>
      <p className="action-note">{s('a.openBody')}</p>
      <button className="btn btn-lg btn-block btn-accent" disabled={!me || flow.busy} onClick={() => void go()}>{s(phase === 'ended' ? 'a.open' : 'a.finish')}</button>
      {!me && <p className="hint">{s('a.connect')}</p>}
      <p className="hint">{s('a.deadline', { d: fmtDate(l.end + 86_400) })}</p>
      <FlowStatus state={flow.state} />
    </div>
  );
}

const batches = <T,>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

function Payout(p: Props & { me: Address; has: boolean; settled: boolean; creator: boolean }) {
  const { l, me, has, settled, creator, wallets, now } = p;
  const flow = useFlow();
  const all = useFlow();
  const L = { address: l.address, abi: sealedLauncherAbi } as const;
  const open = wallets.filter((w) => !w.settled).map((w) => w.address);
  const unlock = l.end + l.config.creatorLock;
  return (
    <>
      {creator ? (
        l.config.creatorDeposit > 0n && !l.creatorSettled && (
          <div className="action">
            {now < unlock ? <p className="action-note"><Icon name="lock" /> {s('a.creatorLocked', { d: fmtDate(unlock) })}</p> : (
              <button className="btn btn-lg btn-block btn-accent" disabled={flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...L, functionName: 'claimCreator' }); })}>{s('a.creatorClaim')}</button>
            )}
            <FlowStatus state={flow.state} />
          </div>
        )
      ) : !has ? <div className="action"><p className="action-note">{s('a.noEnvelope')}</p></div> : !settled ? (
        <div className="action">
          <h3>{s('a.claimTitle')}</h3>
          <p className="action-note">{s('a.claimBody')}</p>
          <button className="btn btn-lg btn-block btn-accent" disabled={flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...L, functionName: 'claim', args: [[me]] }, 's.payout'); })}>{s('a.claim')}</button>
          <FlowStatus state={flow.state} done={s('a.paid')} />
        </div>
      ) : <Holdings {...p} />}
      {open.length > (has && !settled ? 1 : 0) && (
        <div className="action">
          <button className="btn btn-block" disabled={all.busy} onClick={() => void all.run(async (r) => { for (const b of batches(open, CLAIM_BATCH)) await r.tx({ ...L, functionName: 'claim', args: [b] }, 's.payout'); })}>{s('a.claimAll')}</button>
          <p className="hint">{s('a.claimAllHint', { n: open.length })}</p>
          <FlowStatus state={all.state} done={s('a.paid')} />
        </div>
      )}
    </>
  );
}

/** The two encrypted balances a launch leaves behind, and the way to turn them into plain tokens. */
function Holdings({ l, q, me }: Props & { me: Address }) {
  const read = useFlow();
  const [, bump] = useState(0);
  const r = useReadContracts({
    contracts: [l.shares, l.cash].flatMap((address) => [
      { address, abi: sealedAssetAbi, functionName: 'confidentialBalanceOf', args: [me] } as const,
      { address, abi: sealedAssetAbi, functionName: 'openUnwraps', args: [me] } as const,
    ]),
    query: { refetchInterval: 4_000 },
  });
  const [hShares, oShares, hCash, oCash] = (r.data?.map((x) => x.result) ?? []) as [Hex?, Hex[]?, Hex?, Hex[]?];
  const get = (h?: Hex) => (h === undefined ? undefined : h === zeroHash ? 0n : known.get(h));
  const shares = get(hShares), cash = get(hCash);
  const readable = shares !== undefined && cash !== undefined;
  // A withdrawal changes the balance handle before its new value is known. Keep the forms, and their progress, on screen.
  const last = useRef<{ shares?: bigint; cash?: bigint }>({});
  if (readable) last.current = { shares, cash };
  const { shares: seenShares, cash: seenCash } = last.current;
  const reveal = () => read.run(async (x) => {
    x.step('s.read');
    const items = [{ handle: hShares!, contract: l.shares }, { handle: hCash!, contract: l.cash }].filter((i) => i.handle && i.handle !== zeroHash);
    for (const [h, v] of Object.entries(await readPrivate(me, items))) known.set(h as Hex, v);
    bump((n) => n + 1);
  });
  return (
    <>
      <div className="action">
        <h3>{s('a.holdTitle')}</h3>
        <dl className="sl-hold">
          <div><dt>{s('a.tokens', { sym: l.config.symbol })}</dt><dd>{shares === undefined ? <span className="sl-bar"><Icon name="lock" /></span> : <b className="num">{fmtTokens(shares, SHARE_DECIMALS)}</b>}</dd></div>
          <div><dt>{s('a.cash')}</dt><dd>{cash === undefined ? <span className="sl-bar"><Icon name="lock" /></span> : <b className="num">{fmtUnits(cash, q)} <small>{q.symbol}</small></b>}</dd></div>
        </dl>
        {!readable && <button className="btn btn-lg btn-block btn-accent" disabled={read.busy || !hShares} onClick={() => void reveal()}>{s('a.readBoth')}</button>}
        {!readable && <p className="hint">{s('a.readHint')}</p>}
        <FlowStatus state={read.state} />
      </div>
      {seenShares !== undefined && <TakeOut asset={l.shares} me={me} fresh={shares !== undefined} balance={seenShares} open={oShares ?? []} decimals={SHARE_DECIMALS} unit={l.config.symbol} title={s('a.takeTokens', { sym: l.config.symbol })} hint={s('a.takeHint')} />}
      {seenCash !== undefined && <TakeOut asset={l.cash} me={me} fresh={cash !== undefined} balance={seenCash} open={oCash ?? []} decimals={q.decimals} unit={q.symbol} title={s('a.takeCash')} hint={s('a.takeCashHint')} />}
    </>
  );
}

function TakeOut({ asset, me, fresh, balance, open, decimals, unit, title, hint }: { asset: Address; me: Address; fresh: boolean; balance: bigint; open: Hex[]; decimals: number; unit: string; title: string; hint: string }) {
  const flow = useFlow();
  const [text, setText] = useState('');
  const A = { address: asset, abi: sealedAssetAbi } as const;
  const amount = toUnits(text, decimals);
  const ok = amount !== null && amount > 0n && amount <= balance;
  const finish = async (r: Parameters<Parameters<typeof flow.run>[0]>[0], id: Hex) => {
    r.step('s.decryptOut');
    const { value, proof } = await readPublic(me, id);
    await r.tx({ ...A, functionName: 'finalizeUnwrap', args: [id, value, proof] }, 's.payout');
  };
  const take = () => flow.run(async (r) => {
    if (amount === balance) await r.tx({ ...A, functionName: 'unwrapAll', args: [me] });
    else {
      r.step('s.encrypt');
      await r.tx({ ...A, functionName: 'unwrap', args: [me, ...(await encryptAmount(me, asset, amount!))] });
    }
    // The rest of the balance has a new handle; its value is known without asking Zama again.
    const [handle, ids] = await Promise.all([readContract(sealedWagmi, { ...A, functionName: 'confidentialBalanceOf', args: [me] }), readContract(sealedWagmi, { ...A, functionName: 'openUnwraps', args: [me] })]);
    known.set(handle as Hex, balance - amount!);
    setText('');
    await finish(r, (ids as readonly Hex[]).at(-1)!);
  });
  return (
    <div className="action">
      <h3>{title}</h3>
      {open.length > 0 && !flow.busy && (
        <div className="sl-pending"><p className="action-note"><Icon name="clock" /> {s('a.pendingOut')}</p><button className="btn btn-sm" onClick={() => void flow.run((r) => finish(r, open[0]!))}>{s('a.finishOut')}</button></div>
      )}
      {balance === 0n ? <p className="action-note">{s('a.nothingLeft')}</p> : (
        <>
          <div className="input-group sl-small"><input inputMode="decimal" aria-label={s('a.amount')} placeholder={s('a.amount')} value={text} onChange={(e) => setText(e.target.value)} /><button type="button" className="btn btn-xs" onClick={() => setText(fromUnits(balance, decimals))}>{s('a.max')}</button></div>
          <Unclear text={text} />
          <p className="hint">{hint}</p>
          <button className="btn btn-block" disabled={!ok || !fresh || flow.busy} onClick={() => void take()}>{s('a.take', { v: ok ? `${Number(formatUnits(amount!, decimals)).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${unit}` : unit })}</button>
        </>
      )}
      <FlowStatus state={flow.state} />
    </div>
  );
}

function Refund({ l, q, me, has, settled, creator, wallets }: Props & { me?: Address; has: boolean; settled: boolean; creator: boolean }) {
  const flow = useFlow();
  const all = useFlow();
  const L = { address: l.address, abi: sealedLauncherAbi } as const;
  const mine = creator ? l.config.creatorDeposit : l.config.envelope;
  const can = creator ? l.config.creatorDeposit > 0n && !l.creatorSettled : has && !settled;
  const got = creator ? l.creatorSettled : settled;
  const v = `${fmtUnits(mine, q)} ${q.symbol}`;
  const open = [...wallets.filter((w) => !w.settled).map((w) => w.address), ...(l.config.creatorDeposit > 0n && !l.creatorSettled ? [l.creator] : [])];
  return (
    <>
      <div className="exit-head"><Icon name="exit" /><div><b>{s('a.refundTitle')}</b><p>{s('a.refundBody', { v: `${fmtUnits(l.config.envelope, q)} ${q.symbol}` })}</p></div></div>
      {me && (
        <div className="action">
          {got ? <p className="action-note"><Icon name="check" /> {s('a.refunded')}</p> : can ? (
            <button className="btn btn-lg btn-block btn-go" disabled={flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...L, functionName: 'refund', args: [[me]] }); })}>{s('a.refund', { v })}</button>
          ) : <p className="action-note">{s('a.noEnvelope')}</p>}
          <FlowStatus state={flow.state} done={s('a.refunded')} />
        </div>
      )}
      {me && open.length > (can ? 1 : 0) && (
        <div className="action">
          <button className="btn btn-block" disabled={all.busy} onClick={() => void all.run(async (r) => { for (const b of batches(open, 50)) await r.tx({ ...L, functionName: 'refund', args: [b] }); })}>{s('a.refundAll')}</button>
          <FlowStatus state={all.state} />
        </div>
      )}
    </>
  );
}
