/// <reference lib="webworker" />
import { keccak_256 } from '@noble/hashes/sha3.js';

/**
 * Vanity salt miner. Mirrors FairLaunch._predictToken: CREATE2 from the Portal with the EIP-1167 clone
 * bytecode of the token implementation; the address must end in 0x7777 (tax) or 0x8888 (non-tax).
 */
interface Req {
  portal: string;
  impl: string;
  suffix: number;
}

const hex = (h: string) => Uint8Array.from((h.replace(/^0x/, '').match(/.{2}/g) ?? []).map((b) => parseInt(b, 16)));
const toHex = (b: Uint8Array) => '0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

self.onmessage = (e: MessageEvent<Req>) => {
  const { portal, impl, suffix } = e.data;
  const code = hex('3d602d80600a3d3981f3363d3d373d3d3d363d73' + impl.slice(2).toLowerCase() + '5af43d82803e903d91602b57fd5bf3');
  const codeHash = keccak_256(code);
  const buf = new Uint8Array(85);
  buf[0] = 0xff;
  buf.set(hex(portal), 1);
  buf.set(codeHash, 53);
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const hi = suffix >> 8;
  const lo = suffix & 0xff;
  const started = performance.now();
  for (let i = 1; ; i++) {
    for (let j = 31; j >= 0; j--) {
      salt[j] = (salt[j] + 1) & 0xff;
      if (salt[j] !== 0) break;
    }
    buf.set(salt, 21);
    const h = keccak_256(buf);
    if (h[30] === hi && h[31] === lo) {
      self.postMessage({ type: 'done', salt: toHex(salt), address: toHex(h.slice(12)), tries: i, ms: performance.now() - started });
      return;
    }
    if (i % 5000 === 0) self.postMessage({ type: 'progress', tries: i, ms: performance.now() - started });
  }
};
