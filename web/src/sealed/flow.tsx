import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getAccount, getPublicClient, simulateContract, waitForTransactionReceipt, writeContract } from 'wagmi/actions';
import type { Address, Hash, TransactionReceipt } from 'viem';
import { Icon } from '../components/Icon';
import { EXPLORER, LOCAL, SEALED_CHAIN, sealedWagmi } from './net';
import { t } from '../i18n/i18n';
import { s, type SKey } from './strings';

export interface FlowState { status: 'idle' | 'running' | 'done' | 'error'; steps: SKey[]; hash?: Hash; error?: string }
export interface Call { address: Address; abi: readonly unknown[]; functionName: string; args?: readonly unknown[]; value?: bigint }
export interface Runner {
  /** Name what happens now; everything named before counts as done. */
  step: (label: SKey) => void;
  /** Send one transaction and wait for it. */
  tx: (call: Call, label?: SKey) => Promise<TransactionReceipt>;
}

const KNOWN = ['NotOpen', 'CreatorCannotSeal', 'GateNotMet', 'TooEarly', 'TooLate', 'WrongStep', 'CreatorLocked', 'NothingToClaim', 'BadConfig', 'UnknownUnwrap'] as const;

export function explain(err: unknown): string {
  const chain: { name?: string; message?: string; shortMessage?: string; data?: { errorName?: string; args?: unknown[] }; code?: string | number }[] = [];
  for (let e = err as { cause?: unknown } | undefined; e && chain.length < 8; e = e.cause as typeof e) chain.push(e as never);
  const all = chain.map((e) => `${e.name ?? ''} ${e.code ?? ''} ${e.message ?? ''}`).join('\n');
  const named = chain.find((e) => e.data?.errorName)?.data;
  if (chain.some((e) => e.name === 'ChainMismatchError' || e.name === 'ConnectorChainMismatchError')) return t('wallet.switch', { chain: SEALED_CHAIN.name });
  const known = KNOWN.find((k) => named?.errorName === k || all.includes(`${k}(`));
  if (known) return s(`err.${known}` as SKey, { n: String(named?.args?.[0] ?? '?') });
  const gas = /gas:(off|address|used|empty|busy)/.exec(all)?.[1];
  if (gas) return s(`err.gas.${gas === 'address' ? 'off' : gas}` as SKey);
  if (/insufficient funds|exceeds the balance/i.test(all)) return s('err.funds');
  if (/reject|denied|SIGNING_REJECTED/i.test(all)) return s('err.rejected');
  if (/relayer|ENCRYPTION_FAILED|DECRYPTION_FAILED|Failed to fetch/i.test(all)) return s('err.relayer');
  return chain[0]?.shortMessage ?? chain[0]?.message?.split('\n')[0] ?? String(err);
}

/** Several steps (encrypt, sign, send, wait for Zama) behind one button. */
export function useFlow() {
  const qc = useQueryClient();
  const [state, setState] = useState<FlowState>({ status: 'idle', steps: [] });

  async function run(body: (r: Runner) => Promise<void>): Promise<boolean> {
    setState({ status: 'running', steps: [] });
    const step = (label: SKey) => setState((p) => (p.steps[p.steps.length - 1] === label ? p : { ...p, steps: [...p.steps.filter((x) => x !== label), label] }));
    const tx: Runner['tx'] = async (call, label = 's.send') => {
      step(label);
      await simulateContract(sealedWagmi, call as never);
      const account = getAccount(sealedWagmi).address;
      const gas = await getPublicClient(sealedWagmi)!.estimateContractGas({ ...call, account } as never);
      // Encrypted operations can cost a little more in the next block than in the estimate.
      // The chain id stops a wallet that is on BNB Chain: the amounts here are test BNB.
      const hash = await writeContract(sealedWagmi, { ...call, account, chainId: SEALED_CHAIN.id, gas: (gas * 12n) / 10n } as never);
      setState((p) => ({ ...p, hash }));
      step('s.wait');
      let gone = false;
      const receipt = await waitForTransactionReceipt(sealedWagmi, { hash, onReplaced: (x) => { gone = x.reason !== 'repriced'; } });
      if (gone) throw new Error('The transaction was rejected.');
      if (receipt.status !== 'success') throw new Error('The transaction was reverted.');
      await qc.invalidateQueries();
      return receipt;
    };
    try {
      await body({ step, tx });
      await qc.invalidateQueries();
      setState((p) => ({ ...p, status: 'done' }));
      return true;
    } catch (err) {
      console.error(err);
      setState((p) => ({ ...p, status: 'error', error: explain(err) }));
      void qc.invalidateQueries();
      return false;
    }
  }
  return { state, run, busy: state.status === 'running', reset: () => setState({ status: 'idle', steps: [] }) };
}

/** Seconds the step on screen has been running: a slow one (encrypting, Zama's answer) is seen to be alive without a made-up bar. */
function Elapsed({ of }: { of: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const t0 = Date.now();
    const h = setInterval(() => setN(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(h);
  }, [of]);
  return n >= 2 ? <span className="sl-elapsed num" aria-hidden="true">{s('s.elapsed', { n })}</span> : null;
}

export function FlowStatus({ state, done }: { state: FlowState; done?: string }) {
  if (state.status === 'idle') return null;
  return (
    <div className="sl-flow" role="status">
      {state.status === 'running' && (
        <ol>
          {state.steps.map((x, i) => (
            <li key={x} className={i === state.steps.length - 1 ? 'now' : ''}>
              {i === state.steps.length - 1 ? <span className="spinner" /> : <Icon name="check" />} <span>{s(x)}</span>{i === state.steps.length - 1 && <Elapsed of={x} />}
            </li>
          ))}
        </ol>
      )}
      {state.status === 'error' && <p className="tx tx-error">{state.error}</p>}
      {state.status === 'done' && <p className="tx tx-ok"><Icon name="check" /> {done ?? s('s.done')} {state.hash && !LOCAL && <a className="link" href={`${EXPLORER}/tx/${state.hash}`} target="_blank" rel="noreferrer">{s('s.view')}</a>}</p>}
    </div>
  );
}
