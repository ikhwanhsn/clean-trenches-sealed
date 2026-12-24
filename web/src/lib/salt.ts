import { getAddress, type Address, type Hex } from 'viem';

export interface SaltResult {
  salt: Hex;
  address: Address;
  tries: number;
  ms: number;
}

export function mineSalt(
  args: { portal: Address; impl: Address; taxed: boolean },
  onProgress: (tries: number) => void,
): { promise: Promise<SaltResult>; cancel: () => void } {
  const worker = new Worker(new URL('./salt.worker.ts', import.meta.url), { type: 'module' });
  const promise = new Promise<SaltResult>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; salt?: Hex; address?: Hex; tries: number; ms: number };
      if (m.type === 'progress') onProgress(m.tries);
      if (m.type === 'done') {
        worker.terminate();
        resolve({ salt: m.salt!, address: getAddress(m.address!), tries: m.tries, ms: m.ms });
      }
    };
    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message));
    };
  });
  worker.postMessage({ portal: args.portal, impl: args.impl, suffix: args.taxed ? 0x7777 : 0x8888 });
  return { promise, cancel: () => worker.terminate() };
}
