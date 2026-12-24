import { useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { getAddress, isAddress, parseAbi, type Address, type Hex } from 'viem';
import { CopyButton, Plate } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtDate, short } from '../lib/format';
import { sealedLauncherAbi } from './abi';
import { ZAMA_ACL } from './net';
import { readShared } from './zama';
import { fmtUnits, type Quote, type Sealed } from './data';
import { FlowStatus, useFlow } from './flow';
import { useS } from './strings';

/** Zama's access list. A holder can let one more address decrypt what the holder may decrypt in one contract, until a date. */
const acl = parseAbi([
  'function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)',
  'function revokeDelegationForUserDecryption(address delegate, address contractAddress)',
  'function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) view returns (uint64)',
]);
const DAY = 86_400;

/** The holder's side: let one address read your number in this launch, and take it back. */
export function ShareNumber({ l, me, now }: { l: Sealed; me: Address; now: number }) {
  const { s, lang } = useS();
  const memory = `ct.shared.${l.address}.${me}`.toLowerCase();
  const [text, setText] = useState(() => localStorage.getItem(memory) ?? '');
  const [days, setDays] = useState(7);
  const flow = useFlow();
  const input = text.trim();
  const who = isAddress(input, { strict: false }) && input.toLowerCase() !== me.toLowerCase() && input.toLowerCase() !== l.address.toLowerCase() ? getAddress(input) : undefined;
  const until = useReadContract({ address: ZAMA_ACL, abi: acl, functionName: 'getUserDecryptionDelegationExpirationDate', args: [me, who ?? me, l.address], query: { enabled: !!who, refetchInterval: 5_000 } });
  const active = !!who && Number(until.data ?? 0n) > now;
  const A = { address: ZAMA_ACL, abi: acl } as const;
  const link = `${window.location.origin}/sealed/${l.address}?from=${me}`;
  return (
    <details className="action sl-share">
      <summary>{s('sh.title')}</summary>
      <p className="action-note">{s('sh.body')}</p>
      <label className="field"><span className="field-label">{s('sh.who')}</span><input value={text} placeholder="0x" autoComplete="off" spellCheck={false} onChange={(e) => { setText(e.target.value); flow.reset(); }} /></label>
      {active ? (
        <>
          <p className="action-note"><Icon name="check" /> {s('sh.active', { who: short(who), d: fmtDate(Number(until.data), lang) })}</p>
          <p className="hint">{s('sh.link')} <CopyButton text={link} /></p>
          <button className="btn btn-block" disabled={flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...A, functionName: 'revokeDelegationForUserDecryption', args: [who, l.address] }); localStorage.removeItem(memory); })}>{s('sh.revoke')}</button>
          <p className="hint">{s('sh.revokeHint')}</p>
        </>
      ) : (
        <>
          <div className="quick" role="group" aria-label={s('sh.long')}>{[1, 7, 30].map((d) => <button type="button" key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{s(d === 1 ? 'c.day1' : 'c.day.unit', { n: d })}</button>)}</div>
          <button className="btn btn-block" disabled={!who || flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...A, functionName: 'delegateForUserDecryption', args: [who, l.address, BigInt(now + days * DAY)] }); localStorage.setItem(memory, who!); })}>{s('sh.give')}</button>
          <p className="hint">{s('sh.public')}</p>
        </>
      )}
      <FlowStatus state={flow.state} />
    </details>
  );
}

/** The other side: opened from the link the holder sent. */
export function SharedWithYou({ l, q, now }: { l: Sealed; q: Quote; now: number }) {
  const { address: me } = useAccount();
  const from = new URLSearchParams(window.location.search).get('from');
  if (!from || !isAddress(from, { strict: false }) || from.toLowerCase() === me?.toLowerCase()) return null;
  return <Shared key={me ?? 'none'} l={l} q={q} now={now} me={me} holder={getAddress(from)} />;
}

function Shared({ l, q, now, me, holder }: { l: Sealed; q: Quote; now: number; me?: Address; holder: Address }) {
  const { s } = useS();
  const flow = useFlow();
  const [value, setValue] = useState<bigint>();
  const handle = useReadContract({ address: l.address, abi: sealedLauncherAbi, functionName: 'sealedAmountOf', args: [holder] });
  const until = useReadContract({ address: ZAMA_ACL, abi: acl, functionName: 'getUserDecryptionDelegationExpirationDate', args: [holder, me ?? holder, l.address], query: { enabled: !!me, refetchInterval: 5_000 } });
  const ok = !!me && Number(until.data ?? 0n) > now;
  return (
    <Plate title={s('sw.title')}>
      <div className="plate-body sl-check">
        <p>{!me ? s('sw.connect', { who: short(holder) }) : ok ? s('sw.body', { who: short(holder) }) : s('sw.none', { who: short(holder), me: short(me) })}</p>
        {value !== undefined && <b className="sten sl-shared">{fmtUnits(value, q)} {q.symbol}</b>}
        {ok && value === undefined && <button className="btn btn-accent" disabled={flow.busy || !handle.data} onClick={() => void flow.run(async (r) => { r.step('s.read'); setValue(await readShared(me, holder, handle.data as Hex, l.address)); })}><Icon name="lock" /> {s('sw.read')}</button>}
        {flow.state.status !== 'done' && <FlowStatus state={flow.state} />}
      </div>
    </Plate>
  );
}
