import { useEffect, useRef, useState } from 'react';
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import { useQueryClient } from '@tanstack/react-query';
import { t } from '../i18n/i18n';
import { CopyButton } from '../components/ui';
import { Icon } from '../components/Icon';
import { fmtBnb, fmtDate, short } from '../lib/format';
import { canSwitchNet, demo, LOCAL, localRpc, NET, SEALED_CHAIN, selectDemo, setNet, type SealedNet } from './net';
import { useSealedNow } from './data';
import { TEST_WALLET } from './testWallet';
import { s } from './strings';

export function SealedWallet() {
  const { address, isConnected, chainId, connector } = useAccount();
  const test = connector?.id === TEST_WALLET;
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const bal = useBalance({ address, query: { refetchInterval: 5_000 } });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  if (!isConnected || !address)
    return (
      <div className="wallet">
        {error && !LOCAL && <span className="wallet-err">{/provider|not found/i.test(error.message) ? t('wallet.noInjected') : error.message.split('\n')[0]}</span>}
        <button className="btn btn-primary" data-testid="connect" disabled={isPending} onClick={() => connect({ connector: connectors[0]! })}>{LOCAL ? s('wallet.useDemo') : t('wallet.connect')}</button>
      </div>
    );
  if (!LOCAL && chainId !== SEALED_CHAIN.id) return <button className="btn sl-switch" onClick={() => switchChain({ chainId: SEALED_CHAIN.id })}><Icon name="alert" /> {t('wallet.switch', { chain: SEALED_CHAIN.name })}</button>;
  if (LOCAL && !test) {
    const { accounts, selected } = demo();
    return (
      <div className="wallet wallet-box sl-wallet">
        <select className="acct-select" aria-label={s('wallet.demo', { n: '' }).trim()} value={String(selected)} onChange={(e) => selectDemo(Number(e.target.value))}>
          {accounts.map((a, i) => i > 0 && <option key={a} value={i}>{s('wallet.demo', { n: i })}{i === 9 ? ` (${s('wallet.treasury')})` : ''}: {short(a)}</option>)}
        </select>
        <span className="acct-bal">{fmtBnb(bal.data?.value, 2)} {s('net.gas')}</span>
        <button className="wallet-x" title={t('wallet.disconnect')} aria-label={t('wallet.disconnect')} onClick={() => disconnect()}><Icon name="x" /></button>
      </div>
    );
  }
  return (
    <div className="wallet" ref={ref}>
      <button className={`btn-account ${test ? 'sl-test' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="account">
        <span>{test ? s('tw.name') : short(address)}</span><span className="acct-bal">{fmtBnb(bal.data?.value, test ? 5 : 3)} {s('net.gas')}</span><Icon name={open ? 'chevronUp' : 'chevronDown'} />
      </button>
      {open && (
        <div className="menu">
          <div className="menu-head">{t('wallet.menuTitle')}</div>
          <div className="menu-row"><span>{t('wallet.address')}</span><span className="menu-addr">{short(address)} <CopyButton text={address} /></span></div>
          <div className="menu-row"><span>{t('wallet.network')}</span><span>{SEALED_CHAIN.name}</span></div>
          {test && <p className="sl-warn">{s('tw.warn')}</p>}
          <button className="menu-item" onClick={() => { disconnect(); setOpen(false); }}>{t('wallet.disconnect')}</button>
        </div>
      )}
    </div>
  );
}

/** Says on every sealed screen which network this is and that the money is not real. */
export function SealedNetTag() {
  return <span className="sl-net"><i />{s(LOCAL ? 'net.local' : 'net.testnet')}<em>{s('net.money')}</em></span>;
}

export function SealedNetSelect() {
  if (!canSwitchNet) return <span>{SEALED_CHAIN.name}</span>;
  return (
    <label>
      {t('mode.label')}
      <select value={NET} onChange={(e) => setNet(e.target.value as SealedNet)}>
        <option value="local">{s('net.local')}</option>
        <option value="testnet">{s('net.testnet')}</option>
      </select>
    </label>
  );
}

/** Local fork only: move the chain clock, so a whole launch can be walked through in a minute. */
export function SealedTools() {
  const qc = useQueryClient();
  const now = useSealedNow();
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(true);
  if (!LOCAL) return null;
  const move = async (secs: number, label: string) => {
    await localRpc('evm_increaseTime', [secs]);
    await localRpc('evm_mine');
    await qc.invalidateQueries();
    setMsg(s('tools.moved', { d: label }));
  };
  return (
    <aside className={`devtools ${open ? '' : 'collapsed'}`}>
      <button className="devtools-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}><span>{s('tools.title')}</span> <Icon name={open ? 'chevronDown' : 'chevronUp'} /></button>
      {open && (
        <div className="devtools-body">
          <div className="clock-line"><b>{t('dev.chainTime')}</b>{fmtDate(now)}</div>
          <div className="ff" role="group" aria-label={s('tools.move')}>
            {([['+10m', 600], ['+1h', 3600], ['+1d', 86_400], ['+7d', 604_800]] as const).map(([l, n]) => <button key={l} className="btn btn-sm" onClick={() => void move(n, l)}>{l}</button>)}
          </div>
          {msg && <div className="ok-text" role="status">{msg}</div>}
        </div>
      )}
    </aside>
  );
}
