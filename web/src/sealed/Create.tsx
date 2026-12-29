import { useEffect, useMemo, useRef, useState } from 'react';
import { useAccount, useReadContracts } from 'wagmi';
import { decodeEventLog, encodeAbiParameters, formatEther, isAddress, parseAbi, zeroAddress, type Address, type Hex } from 'viem';
import { Link, navigate, useTitle } from '../lib/router';
import { Field, Panel, TokenAvatar } from '../components/ui';
import { t } from '../i18n/i18n';
import { toNumber, toUnits, unclear } from '../lib/amount';
import { Icon } from '../components/Icon';
import { uploadMetadata } from '../lib/flap';
import { mineSalt, type SaltResult } from '../lib/salt';
import { DEMO_META_CID } from '../lib/config';
import { sealedLauncherAbi, sealedLauncherFactoryAbi } from './abi';
import { PORTAL, TEST_USD, TOKEN_IMPL } from './net';
import { fmtUnits, num, quoteOf, useFactoryInfo } from './data';
import { SealedGauge } from './Gauge';
import { FlowStatus, useFlow } from './flow';
import { span, s, type SKey } from './strings';

const portalAbi = parseAbi(['function newLauncher(address,bytes) payable returns (address)', 'function launchQuoteConfig(uint8,address) view returns (bool,uint256)']);
const erc20 = parseAbi(['function approve(address,uint256) returns (bool)', 'function balanceOf(address) view returns (uint256)', 'function mint(address,uint256)', 'function decimals() view returns (uint8)', 'function symbol() view returns (string)']);
const FLOOR_USD = 1500;

const INITIAL = {
  name: '', symbol: '', description: '', website: '', twitter: '', telegram: '', metaCid: '', demoMeta: false,
  bnb: false, envelope: '1000', min: '1600', max: '10000', wallets: '3', duration: 3600, delay: 0, creatorDep: '0', lock: '30', gateToken: '', gateMin: '',
  buy: '1', sell: '1', taxDays: '365', toCreator: '40', toBurn: '30', toLp: '30', beneficiary: '',
};
type Form = typeof INITIAL;
type Errors = Partial<Record<keyof Form, string>>;
const DURATIONS = [600, 1800, 3600, 21_600, 86_400, 259_200, 604_800];
const DELAYS = [0, 600, 3600, 86_400];
const n = toNumber;

export function SealedCreate({ factory }: { factory: Address }) {
  useTitle(s('c.title'));
  const { address: me } = useAccount();
  const info = useFactoryInfo(factory);
  const [f, setF] = useState<Form>(INITIAL);
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [upload, setUpload] = useState<{ busy: boolean; error: string }>({ busy: false, error: '' });
  const [salt, setSalt] = useState<SaltResult | null>(null);
  const [tries, setTries] = useState(0);
  const cancel = useRef(() => {});
  const flow = useFlow();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  /** The uploaded file holds these texts, so a change after the upload needs a new one. */
  const setMeta = (k: 'description' | 'website' | 'twitter' | 'telegram', v: string) => setF((p) => ({ ...p, [k]: v, metaCid: p.demoMeta ? p.metaCid : '' }));

  const quotes = useReadContracts({ contracts: [zeroAddress, TEST_USD].map((a) => ({ address: PORTAL, abi: portalAbi, functionName: 'launchQuoteConfig', args: [0, a] }) as const), query: { staleTime: 60_000 } });
  const bnbPrice = Number(formatEther((quotes.data?.[0].result as [boolean, bigint] | undefined)?.[1] ?? 0n));
  const q = quoteOf(f.bnb ? zeroAddress : TEST_USD);
  const price = f.bnb ? bnbPrice : 1;
  // Flap checks the pool after our fee, so round the smallest minimum up a little.
  const floorAt = (price: number, steps: number) => (price > 0 ? Math.ceil((FLOOR_USD / price / (1 - info.feeBps / 10_000)) * 1.002 * steps) / steps : 0);
  const floor = floorAt(price, f.bnb ? 1000 : 1);
  const bnbMin = Math.max(3, Math.ceil(floorAt(bnbPrice, 1000)));
  const v = (x: bigint | null) => (x === null ? '?' : `${fmtUnits(x, q)} ${q.symbol}`);

  const gateOk = isAddress(f.gateToken.trim());
  const gate = useReadContracts({ contracts: [{ address: f.gateToken.trim() as Address, abi: erc20, functionName: 'decimals' }, { address: f.gateToken.trim() as Address, abi: erc20, functionName: 'symbol' }], query: { enabled: gateOk } });
  const gateDec = gate.data?.[0].result as number | undefined;

  useEffect(() => {
    if (!image) return setPreview('');
    const u = URL.createObjectURL(image);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [image]);
  useEffect(() => () => cancel.current(), []);
  useEffect(() => {
    if (step !== 3 || salt) return;
    const job = mineSalt({ portal: PORTAL, impl: TOKEN_IMPL, taxed: true }, setTries);
    cancel.current = job.cancel;
    job.promise.then(setSalt, () => {});
    return job.cancel;
  }, [step, salt]);

  const env = toUnits(f.envelope, q.decimals), min = toUnits(f.min, q.decimals), max = toUnits(f.max, q.decimals), dep = toUnits(f.creatorDep || '0', q.decimals);
  const errors = useMemo<Errors[]>(() => {
    const a: Errors = {}, b: Errors = {}, c: Errors = {};
    const len = (x: string) => new TextEncoder().encode(x.trim()).length;
    if (len(f.name) < 1 || len(f.name) > 64) a.name = s('e.name');
    if (len(f.symbol) < 1 || len(f.symbol) > 16) a.symbol = s('e.symbol');
    if (!f.metaCid) a.metaCid = s('e.meta');
    if (env === null || env < 100n || (max !== null && env > max)) b.envelope = s('e.env');
    if (min === null || num(min, q) < floor) b.min = s('e.min', { v: `${floor.toLocaleString('en-US')} ${q.symbol}` });
    if (max === null || (min !== null && max < min)) b.max = s('e.max');
    if (!(Number.isInteger(n(f.wallets)) && n(f.wallets) >= 3 && n(f.wallets) <= 10_000)) b.wallets = s('e.wallets');
    if (dep === null || (env !== null && dep > env)) b.creatorDep = s('e.dep');
    if (dep && dep > 0n && !(n(f.lock) >= 1 && n(f.lock) <= 365)) b.lock = s('e.lock');
    if (f.gateToken.trim() || f.gateMin.trim()) {
      if (!gateOk) b.gateToken = s('e.addr');
      else if (gateDec === undefined) b.gateToken = s('c.gateBad');
      if (!((toUnits(f.gateMin, gateDec ?? 18) ?? 0n) > 0n)) b.gateMin = s('e.gateMin');
    }
    for (const k of ['buy', 'sell'] as const) if (!(n(f[k]) >= 1 && n(f[k]) <= 10)) c[k] = s('e.tax');
    if (!(n(f.taxDays) >= 1 && n(f.taxDays) <= 3650)) c.taxDays = s('e.taxDays');
    const parts = [f.toCreator, f.toBurn, f.toLp].map(n);
    if (parts.some((x) => !(x >= 0)) || Math.round(parts.reduce((x, y) => x + y, 0) * 100) !== 10_000) c.toCreator = s('c.splitHint');
    if (f.beneficiary.trim() && !isAddress(f.beneficiary.trim())) c.beneficiary = s('e.addr');
    for (const e of [b, c])
      for (const k of Object.keys(e) as (keyof Form)[]) {
        const two = (k === 'toCreator' ? [f.toCreator, f.toBurn, f.toLp] : [String(f[k])]).map(unclear).find(Boolean);
        if (two) e[k] = t('v.unclear', { a: two[0], b: two[1] });
      }
    return [a, b, c, {}];
  }, [f, s, env, min, max, dep, floor, q, gateOk, gateDec, gate.data]);
  const err = (k: keyof Form) => (touched ? errors[step]![k] ?? null : null);
  const valid = (i: number) => Object.keys(errors[i]!).length === 0;

  async function doUpload() {
    if (!image || !f.description.trim()) return setUpload({ busy: false, error: s('e.image') });
    setUpload({ busy: true, error: '' });
    try {
      set('metaCid', await uploadMetadata(image, { description: f.description, website: f.website, twitter: f.twitter, telegram: f.telegram, creator: me ?? '' }));
      set('demoMeta', false);
      setUpload({ busy: false, error: '' });
    } catch (e) {
      setUpload({ busy: false, error: (e as Error).message });
    }
  }

  const time = (x: number) => (x === 0 ? s('c.delay0') : x < 3600 ? s('c.min.unit', { n: x / 60 }) : x === 3600 ? s('c.hour1') : x < 86_400 ? s('c.hour.unit', { n: x / 3600 }) : x === 86_400 ? s('c.day1') : s('c.day.unit', { n: x / 86_400 }));
  const need = env && min && min > 0n ? Math.max(n(f.wallets) || 3, Number((min - (dep ?? 0n) + env - 1n) / env)) : 3;
  const saltFee = info.saltFee ?? 0n;
  const depWei = (dep ?? 0n) * (f.bnb ? 10n ** 9n : 10n ** 12n);

  async function submit() {
    if (!salt || !me || !errors.every((e) => Object.keys(e).length === 0)) return;
    let created: Address | null = null;
    const ok = await flow.run(async (r) => {
      const bps = (x: string) => Math.round(n(x) * 100);
      if (!f.bnb && depWei > 0n) {
        await r.tx({ address: TEST_USD, abi: erc20, functionName: 'mint', args: [me, depWei] });
        await r.tx({ address: TEST_USD, abi: erc20, functionName: 'approve', args: [factory, depWei] });
      }
      const config = {
        name: f.name.trim(), symbol: f.symbol.trim(), meta: f.metaCid, salt: salt.salt, quote: q.address, envelope: env!, minRaise: min!, maxRaise: max!, minWallets: n(f.wallets), startDelay: f.delay, duration: f.duration,
        buyTaxBps: bps(f.buy), sellTaxBps: bps(f.sell), taxDuration: Math.round(n(f.taxDays) * 86_400), creatorTaxBps: bps(f.toCreator), burnBps: bps(f.toBurn), liquidityBps: bps(f.toLp),
        beneficiary: (f.beneficiary.trim() || zeroAddress) as Address, gateToken: (f.gateToken.trim() || zeroAddress) as Address, gateMinBalance: f.gateToken.trim() ? toUnits(f.gateMin, gateDec!)! : 0n,
        creatorDeposit: dep!, creatorLock: dep! > 0n ? Math.round(n(f.lock) * 86_400) : 0,
      };
      const type = sealedLauncherAbi.find((x) => x.type === 'function' && x.name === 'config')!;
      const data = (encodeAbiParameters as (t: unknown, x: unknown[]) => Hex)((type as unknown as { outputs: unknown[] }).outputs, [config]);
      const receipt = await r.tx({ address: PORTAL, abi: portalAbi, functionName: 'newLauncher', args: [factory, data], value: saltFee + (f.bnb ? depWei : 0n) });
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== factory.toLowerCase()) continue;
        const ev = decodeEventLog({ abi: sealedLauncherFactoryAbi, data: log.data, topics: log.topics });
        if (ev.eventName === 'SealedLaunchCreated') created = ev.args.launcher;
      }
    });
    if (ok && created) navigate(`/sealed/${created}`);
  }

  const steps: [SKey, string][] = [
    ['c.s1', f.name.trim() ? `${f.name.trim()}${f.symbol ? `, $${f.symbol}` : ''}` : '…'],
    ['c.s2', `${v(env)}, ${time(f.duration)}`],
    ['c.s3', `${f.buy || 0}% / ${f.sell || 0}%`],
    ['c.s4', salt ? `…${salt.address.slice(-4)}` : '7777'],
  ];
  const opt = <small>({s('c.optional')})</small>;
  const text = (k: keyof Form, label: SKey, hint?: string, extra: object = {}) => <Field label={s(label)} hint={hint} error={err(k)}><input value={String(f[k])} onChange={(e) => set(k, e.target.value as never)} {...extra} /></Field>;
  const amount = (k: 'envelope' | 'min' | 'max' | 'creatorDep', label: SKey, hint?: string) => (
    <Field label={s(label)} hint={hint} error={err(k)}><span className="sl-amount"><input inputMode="decimal" value={f[k]} onChange={(e) => set(k, e.target.value)} /><span>{q.symbol}</span></span></Field>
  );

  return (
    <div className="create">
      <header className="page-title"><div><h1>{s('c.title')}</h1><p className="lead">{s('c.lead')}</p></div></header>
      <div className={`create-grid ${step === 3 ? 'solo' : ''}`}>
        <div className="create-main">
          <ol className="stepper">
            {steps.map(([k, sub], i) => (
              <li key={k}><button type="button" className={`step ${i === step ? 'now' : i < step ? 'done' : 'todo'}`} aria-current={i === step ? 'step' : undefined} disabled={i > step && !errors.slice(0, i).every((e) => Object.keys(e).length === 0)} onClick={() => { setTouched(false); setStep(i); }}><i>{i + 1}</i><b>{s(k)}</b>{sub}</button></li>
            ))}
          </ol>
          <Panel title={`${step + 1}. ${s(steps[step]![0])}`} aside={<span>{s('c.stepOf', { n: step + 1 })}</span>}>
            <div className="panel-body">
              {step === 0 && (
                <div className="form-grid">
                  {text('name', 'c.name', undefined, { maxLength: 64, placeholder: 'Sealed Cat' })}
                  <Field label={s('c.symbol')} error={err('symbol')}><input value={f.symbol} maxLength={16} placeholder="SCAT" onChange={(e) => set('symbol', e.target.value.toUpperCase())} /></Field>
                  <div className="span-2"><Field label={s('c.desc')}><textarea rows={3} value={f.description} onChange={(e) => setMeta('description', e.target.value)} /></Field></div>
                  <div className="form-grid three span-2">
                    <Field label={<>{s('c.web')} {opt}</>}><input value={f.website} placeholder="https://" onChange={(e) => setMeta('website', e.target.value)} /></Field>
                    <Field label={<>{s('c.x')} {opt}</>}><input value={f.twitter} placeholder="https://x.com/…" onChange={(e) => setMeta('twitter', e.target.value)} /></Field>
                    <Field label={<>{s('c.tg')} {opt}</>}><input value={f.telegram} placeholder="https://t.me/…" onChange={(e) => setMeta('telegram', e.target.value)} /></Field>
                  </div>
                  <div className="span-2 meta-box">
                    <div className="row gap wrap-row">
                      {preview ? <img src={preview} className="avatar" width={72} height={72} alt="" /> : <TokenAvatar symbol={f.symbol || '?'} size={72} />}
                      <Field label={s('c.image')} hint={s('c.imageHint')}><input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => { const file = e.target.files?.[0] ?? null; if (file && file.size > 5 * 1024 * 1024) return setUpload({ busy: false, error: s('c.imageHint') }); setImage(file); if (!f.demoMeta) set('metaCid', ''); }} /></Field>
                    </div>
                    <div className="row gap wrap-row">
                      <button type="button" className="btn" disabled={upload.busy} onClick={() => void doUpload()}>{s(upload.busy ? 'c.uploading' : 'c.upload')}</button>
                      <label className="check"><input type="checkbox" checked={f.demoMeta} onChange={(e) => setF((p) => ({ ...p, demoMeta: e.target.checked, metaCid: e.target.checked ? DEMO_META_CID : '' }))} /><span>{s('c.demoMeta')}<small>{s('c.demoMetaHint')}</small></span></label>
                    </div>
                    {f.metaCid && !f.demoMeta && <p className="tx tx-ok"><Icon name="check" /> {s('c.uploaded')} <code>{f.metaCid}</code></p>}
                    {upload.error && <p className="tx tx-error">{upload.error}</p>}
                    {err('metaCid') && <p className="field-error">{err('metaCid')}</p>}
                  </div>
                </div>
              )}
              {step === 1 && (
                <div className="form-grid">
                  <div className="span-2 choice">
                    <span className="field-label">{s('c.quote')}</span>
                    <div className="choice-row">
                      {[false, true].map((b) => (
                        <button key={String(b)} type="button" className={`choice-card ${f.bnb === b ? 'active' : ''}`} aria-pressed={f.bnb === b} onClick={() => setF((p) => ({ ...p, bnb: b, creatorDep: '0', ...(b ? { envelope: '1', min: String(bnbMin), max: String(Math.max(10, bnbMin)) } : { envelope: '1000', min: '1600', max: '10000' }) }))}>
                          <i>{b ? 'BNB' : '$'}</i><b>{s(b ? 'c.bnb' : 'c.usd')}</b><span>{b ? s('c.bnbHint', { v: bnbPrice ? (FLOOR_USD / bnbPrice).toFixed(1) : '…' }) : s('c.usdHint')}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="span-2">{amount('envelope', 'c.env', s('c.envHint'))}</div>
                  {amount('min', 'c.min', s('c.minHint', { v: `${floor.toLocaleString('en-US')} ${q.symbol}` }))}
                  {amount('max', 'c.max', s('c.maxHint'))}
                  {text('wallets', 'c.wallets', s('c.walletsHint'), { inputMode: 'numeric' })}
                  <Field label={s('c.window')}><select value={f.duration} onChange={(e) => set('duration', Number(e.target.value))}>{DURATIONS.map((x) => <option key={x} value={x}>{time(x)}</option>)}</select></Field>
                  <Field label={s('c.delay')}><select value={f.delay} onChange={(e) => set('delay', Number(e.target.value))}>{DELAYS.map((x) => <option key={x} value={x}>{time(x)}</option>)}</select></Field>
                  <div className="span-2 subsection"><div className="form-grid">{amount('creatorDep', 'c.creatorDep', s('c.creatorDepHint'))}{text('lock', 'c.lock', undefined, { inputMode: 'numeric', disabled: !(dep && dep > 0n) })}</div></div>
                  <div className="span-2 subsection"><div className="form-grid">
                    <Field label={<>{s('c.gate')} {opt}</>} hint={gate.data?.[1].result as string | undefined} error={err('gateToken')}><input value={f.gateToken} placeholder="0x…" onChange={(e) => set('gateToken', e.target.value)} /></Field>
                    {text('gateMin', 'c.gateMin', undefined, { inputMode: 'decimal' })}
                  </div></div>
                </div>
              )}
              {step === 2 && (
                <div className="form-grid three">
                  {text('buy', 'c.buy', undefined, { inputMode: 'decimal' })}{text('sell', 'c.sell', undefined, { inputMode: 'decimal' })}{text('taxDays', 'c.taxDays', undefined, { inputMode: 'numeric' })}
                  {text('toCreator', 'c.toCreator', undefined, { inputMode: 'decimal' })}{text('toBurn', 'c.toBurn', undefined, { inputMode: 'decimal' })}{text('toLp', 'c.toLp', undefined, { inputMode: 'decimal' })}
                  <p className="field-hint sl-wide">{s('c.splitTotal', { n: [f.toCreator, f.toBurn, f.toLp].reduce((a, x) => a + (n(x) || 0), 0) })}</p>
                  <div className="sl-wide"><Field label={<>{s('c.beneficiary')} {opt}</>} error={err('beneficiary')}><input value={f.beneficiary} placeholder={me ?? '0x…'} onChange={(e) => set('beneficiary', e.target.value)} /></Field></div>
                </div>
              )}
              {step === 3 && (
                <div className="review">
                  <div className="salt-box">
                    <span className="field-label">{s('c.salt')}</span>
                    {salt ? <><p className="vanity">{salt.address.slice(0, -4)}<b>{salt.address.slice(-4)}</b></p><p className="small">{s('c.mined', { n: salt.tries.toLocaleString('en-US') })}</p></> : <p className="tx"><span className="spinner" /> {s('c.mining', { n: tries.toLocaleString('en-US') })}</p>}
                  </div>
                  <dl className="kv">
                    <dt>{s('c.name')}</dt><dd>{f.name} (${f.symbol})</dd>
                    <dt>{s('r.env')}</dt><dd>{v(env)}</dd><dt>{s('r.min')}</dt><dd>{v(min)}</dd><dt>{s('r.max')}</dt><dd>{v(max)}</dd><dt>{s('r.wallets')}</dt><dd>{f.wallets}</dd>
                    <dt>{s('c.window')}</dt><dd>{time(f.duration)}{f.delay > 0 ? `, ${s('c.delay').toLowerCase()} ${time(f.delay)}` : ''}</dd>
                    <dt>{s('k.tax')}</dt><dd>{s('k.taxV', { b: f.buy, s: f.sell, d: span(n(f.taxDays) * 86_400) })}</dd>
                    <dt>{s('k.split')}</dt><dd>{([[f.toCreator, 'k.creator'], [f.toBurn, 'k.burn'], [f.toLp, 'k.lp']] as [string, SKey][]).filter(([x]) => n(x) > 0).map(([x, k]) => s(k, { p: x })).join(', ')}</dd>
                    <dt>{s('k.creatorDep')}</dt><dd>{dep && dep > 0n ? `${v(dep)}, ${s('c.day.unit', { n: f.lock })}` : s('k.none')}</dd>
                    {f.gateToken.trim() && <><dt>{s('r.gate')}</dt><dd>{f.gateMin} {(gate.data?.[1].result as string | undefined) ?? f.gateToken}</dd></>}
                    <dt className="total">{s('c.pay')}</dt><dd className="total"><span className="num">{formatEther(saltFee + (f.bnb ? depWei : 0n))}</span> {s('net.gas')}</dd>
                  </dl>
                  <p className="small">{s('c.payHint', { extra: dep && dep > 0n ? s('c.payExtra') : '' })} {s('c.fee', { p: info.feeBps / 100 })}</p>
                  {!me && <p className="field-error">{s('a.connect')}</p>}
                  <button className="btn btn-accent btn-lg btn-block" disabled={!salt || !me || flow.busy} onClick={() => void submit()}>{s('c.submit')}</button>
                  <FlowStatus state={flow.state} />
                </div>
              )}
              <div className="form-nav">
                {step > 0 ? <button type="button" className="btn" onClick={() => { setTouched(false); setStep(step - 1); }}><Icon name="arrowLeft" /> {s('c.back')}</button> : <Link to="/sealed" className="btn"><Icon name="arrowLeft" /> {s('l.back')}</Link>}
                {step < 3 && <button type="button" className="btn btn-primary" onClick={() => { setTouched(!valid(step)); if (valid(step)) setStep(step + 1); }}>{s('c.next')} <Icon name="arrowRight" /></button>}
              </div>
            </div>
          </Panel>
        </div>
        <aside className="create-aside">
          <Panel title={s('c.preview')}>
            <div className="preview-token">
              {preview ? <img src={preview} className="avatar" width={48} height={48} alt="" /> : <TokenAvatar symbol={f.symbol || '?'} size={48} />}
              <div className="cell-token-text"><div className="cell-token-name">{f.name || s('c.name')}</div><div className="cell-token-sub">${f.symbol || s('c.symbol')}</div></div>
            </div>
            {env && min && max && max >= min && <SealedGauge compact need={Number.isInteger(n(f.wallets)) ? n(f.wallets) : 3} wallets={0} me={-1} phase="upcoming" unit={q.symbol} envelope={num(env, q)} lo={0} hi={0} min={num(min, q)} max={num(max, q)} total={0} used={0} />}
            <dl className="kv"><dt>{s('r.env')}</dt><dd>{v(env)}</dd><dt>{s('c.window')}</dt><dd>{time(f.duration)}</dd></dl>
            {env && min && need > 0 && <p className="explain">{s('c.reach', { n: need })}</p>}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
