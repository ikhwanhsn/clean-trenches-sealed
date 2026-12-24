import { useAccount, useBalance, useConnect } from 'wagmi';
import { waitForTransactionReceipt } from 'wagmi/actions';
import { CopyButton } from '../components/ui';
import { sealedWagmi } from './net';
import { askForGas, TEST_WALLET } from './testWallet';
import { FlowStatus, useFlow } from './flow';
import { useS } from './strings';

/** For visitors without a wallet: makes a test wallet in this browser and gives it gas, behind one button. */
export function TestWalletStart() {
  const { s } = useS();
  const { connectAsync, connectors } = useConnect();
  const flow = useFlow();
  const connector = connectors.find((c) => c.id === TEST_WALLET);
  if (!connector) return null;
  return (
    <>
      <button className="btn btn-lg btn-block btn-accent" disabled={flow.busy} onClick={() => void flow.run(async () => { await connectAsync({ connector }); })}>{s('tw.start')}</button>
      <p className="hint">{s('tw.startHint')}</p>
      <FlowStatus state={flow.state} />
    </>
  );
}

/** Shown while the test wallet cannot pay for a transaction yet. */
export function TestWalletGas() {
  const { s } = useS();
  const { address, connector } = useAccount();
  const flow = useFlow();
  const bal = useBalance({ address, query: { refetchInterval: 5_000 } });
  if (!address || connector?.id !== TEST_WALLET || !bal.data || bal.data.value > 0n) return null;
  return (
    <div className="action">
      <p className="action-note">{s('tw.gasBody')}</p>
      <button className="btn btn-lg btn-block btn-accent" disabled={flow.busy} onClick={() => void flow.run(async (r) => { r.step('s.gas'); await waitForTransactionReceipt(sealedWagmi, { hash: await askForGas(address) }); })}>{s('tw.gas')}</button>
      <FlowStatus state={flow.state} />
      <p className="hint">{s('tw.address')} <code>{address}</code> <CopyButton text={address} /></p>
    </div>
  );
}
