import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAccount, usePublicClient, useReadContract, useReadContracts } from 'wagmi';
import { getAddress, isAddress, parseAbi, parseAbiItem, type Address, type Hex, type PublicClient } from 'viem';
import { t } from '../i18n/i18n';
import { CopyButton, Plate } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtDate, short } from '../lib/format';
import { sealedLauncherAbi } from './abi';
import { ZAMA_ACL } from './net';
import { readShared } from './zama';
import { fmtUnits, type Quote, type Sealed } from './data';
import { FlowStatus, useFlow } from './flow';
import { s } from './strings';

/** Zama's access list. A holder can let one more address decrypt what the holder may decrypt in one contract, until a date. */
const acl = parseAbi([
  'function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)',
  'function revokeDelegationForUserDecryption(address delegate, address contractAddress)',
  'function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) view returns (uint64)',
]);
const DAY = 86_400;

const given = parseAbiItem('event DelegatedForUserDecryption(address indexed delegator, address indexed delegate, address contractAddress, uint64 delegationCounter, uint64 oldExpirationDate, uint64 newExpirationDate)');
/** The most blocks the public testnet node searches at once. */
const SPAN = 10_000n;
const seen = new Map<string, { next: bigint; who: Set<Address> }>();

/** A block at or a little before a time. */
async function blockBefore(client: PublicClient, time: number, latest: bigint): Promise<bigint> {
  const early = async (n: bigint) => Number((await client.getBlock({ blockNumber: n })).timestamp) <= time;
  let back = SPAN;
  while (back < latest && !(await early(latest - back))) back *= 2n;
  let lo = back < latest ? latest - back : 0n, hi = latest;
  while (hi - lo > SPAN) { const mid = (lo + hi) / 2n; if (await early(mid)) lo = mid; else hi = mid; }
  return lo;
}

/** Everyone this wallet ever let read its number in this launch, from the public record. The contract keeps no list. */
async function everShared(client: PublicClient, l: Sealed, me: Address): Promise<Address[]> {
  const key = `${l.address}.${me}`;
  const latest = await client.getBlockNumber();
  const known = seen.get(key) ?? { next: await blockBefore(client, l.start - l.config.startDelay, latest), who: new Set<Address>() };
  const starts: bigint[] = [];
  for (let from = known.next; from <= latest; from += SPAN) starts.push(from);
  for (let i = 0; i < starts.length; i += 20) {
    const logs = await Promise.all(starts.slice(i, i + 20).map((from) => client.getLogs({ address: ZAMA_ACL, event: given, args: { delegator: me }, fromBlock: from, toBlock: from + SPAN - 1n < latest ? from + SPAN - 1n : latest })));
    for (const x of logs.flat()) if (x.args.contractAddress?.toLowerCase() === l.address.toLowerCase()) known.who.add(getAddress(x.args.delegate!));
  }
  // The last blocks are read again next time, in case the node was a little behind.
  known.next = latest > 100n ? latest - 100n : 0n;
  seen.set(key, known);
  return [...known.who];
}

/** The holder's side: let an address read your number in this launch, see who can, and take it back. */
export function ShareNumber({ l, me, now }: { l: Sealed; me: Address; now: number }) {
  const [text, setText] = useState('');
  const [days, setDays] = useState(7);
  const flow = useFlow();
  const client = usePublicClient();
  const input = text.trim();
  const who = isAddress(input, { strict: false }) && input.toLowerCase() !== me.toLowerCase() && input.toLowerCase() !== l.address.toLowerCase() ? getAddress(input) : undefined;
  const ever = useQuery({ queryKey: ['shared', l.address, me], queryFn: () => everShared(client!, l, me), enabled: !!client, staleTime: 60_000 });
  const until = useReadContracts({
    contracts: (ever.data ?? []).map((a) => ({ address: ZAMA_ACL, abi: acl, functionName: 'getUserDecryptionDelegationExpirationDate', args: [me, a, l.address] }) as const),
    allowFailure: false, query: { enabled: !!ever.data?.length, refetchInterval: 5_000 },
  });
  const readers = (ever.data ?? []).map((a, i) => ({ a, end: Number(until.data?.[i] ?? 0n) })).filter((x) => x.end > now);
  const failed = ever.isError || until.isError;
  const A = { address: ZAMA_ACL, abi: acl } as const;
  const link = `${window.location.origin}/sealed/${l.address}?from=${me}`;
  return (
    <details className="action sl-share">
      <summary>{s('sh.title')}{readers.length > 0 && ` (${readers.length})`}</summary>
      <p className="action-note">{s('sh.body')}</p>
      {ever.isLoading && <p className="hint">{s('sh.looking')}</p>}
      {failed && <p className="tx tx-error" role="alert">{s('sh.unknown')} <button type="button" className="textb" onClick={() => { void ever.refetch(); void until.refetch(); }}>{t('common.retry')}</button></p>}
      {readers.length > 0 && (
        <>
          <ul className="sl-readers">
            {readers.map(({ a, end }) => (
              <li key={a}>
                <span title={a}><Icon name="check" /> {s('sh.active', { who: short(a), d: fmtDate(end) })}</span>
                <button type="button" className="btn btn-xs" aria-label={`${s('sh.revoke')}: ${short(a)}`} disabled={flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...A, functionName: 'revokeDelegationForUserDecryption', args: [a, l.address] }); })}>{s('sh.revoke')}</button>
              </li>
            ))}
          </ul>
          <p className="hint">{s('sh.revokeHint')}</p>
          <p className="hint">{s('sh.link')} <CopyButton text={link} /></p>
        </>
      )}
      <label className="field"><span className="field-label">{s('sh.who')}</span><input value={text} placeholder="0x" autoComplete="off" spellCheck={false} onChange={(e) => { setText(e.target.value); flow.reset(); }} /></label>
      <div className="quick" role="group" aria-label={s('sh.long')}>{[1, 7, 30].map((d) => <button type="button" key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{s(d === 1 ? 'c.day1' : 'c.day.unit', { n: d })}</button>)}</div>
      <button className="btn btn-block" disabled={!who || flow.busy} onClick={() => void flow.run(async (r) => { await r.tx({ ...A, functionName: 'delegateForUserDecryption', args: [who, l.address, BigInt(now + days * DAY)] }); seen.get(`${l.address}.${me}`)?.who.add(who!); setText(''); })}>{s('sh.give')}</button>
      <p className="hint">{s('sh.public')}</p>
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
