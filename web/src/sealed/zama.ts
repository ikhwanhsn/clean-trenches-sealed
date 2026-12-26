import { getPublicClient, getWalletClient } from 'wagmi/actions';
import { createWalletClient, getAddress, http, type Address, type Hex } from 'viem';
import type { ZamaSDK } from '@zama-fhe/sdk';
import { LOCAL, LOCAL_RPC, needChain, SEALED_CHAIN, TESTNET_RPC, sealedWagmi } from './net';

/** One SDK per connected account. Loaded on first use: it brings the encryption engine, a few MB. */
let current: { account: Address | null; sdk: Promise<ZamaSDK> } | null = null;

/** The stack @fhevm/forge puts on a local node signs for its own made-up gateway, not for the one in the SDK preset. */
const LOCAL_STACK = {
  id: 97,
  gatewayChainId: 100_733_346_448_153,
  verifyingContractAddressInputVerification: '0x6189F6c0c3E40B4a3c72ec86262295D78d845297',
  verifyingContractAddressDecryption: '0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721',
};

async function build(account: Address | null): Promise<ZamaSDK> {
  const [{ ZamaSDK: Sdk, cleartext, indexedDBStorage }, { anvil, bscTestnet }, { createConfig }, { web }] = await Promise.all([
    import('@zama-fhe/sdk'),
    import('@zama-fhe/sdk/chains'),
    import('@zama-fhe/sdk/viem'),
    import('@zama-fhe/sdk/web'),
  ]);
  const network = LOCAL ? `${window.location.origin}${LOCAL_RPC}` : TESTNET_RPC;
  const chain = LOCAL ? { ...anvil, ...LOCAL_STACK, network } : { ...bscTestnet, network };
  // The wallet may still be on another chain while the page loads. The SDK is kept, so it gets our chain either way.
  // The SDK wants a wallet client even for public reads, so visitors without a wallet get one that has no account.
  const walletClient = account ? await getWalletClient(sealedWagmi, { account, chainId: SEALED_CHAIN.id, assertChainId: false }) : createWalletClient({ chain: SEALED_CHAIN, transport: http(network) });
  return new Sdk(
    createConfig({
      chains: [chain] as never,
      publicClient: getPublicClient(sealedWagmi)! as never,
      walletClient: walletClient as never,
      storage: indexedDBStorage,
      relayers: { [SEALED_CHAIN.id]: LOCAL ? cleartext() : web() } as never,
    }),
  );
}

export function zama(account: Address | null): Promise<ZamaSDK> {
  if (!current || current.account !== account) {
    void current?.sdk.then((s) => s.terminate()).catch(() => {});
    const sdk = build(account);
    current = { account, sdk };
    sdk.catch(() => { current = null; });
  }
  return current.sdk;
}

export async function encryptAmount(account: Address, contract: Address, value: bigint): Promise<readonly [Hex, Hex]> {
  const sdk = await zama(account);
  const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value, type: 'euint64' }], contractAddress: getAddress(contract), userAddress: getAddress(account) });
  return [encryptedValues[0]!, inputProof];
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Read values that only this wallet may read. Asks for one signature the first time, no transaction. */
export async function readPrivate(account: Address, items: { handle: Hex; contract: Address }[]): Promise<Record<Hex, bigint>> {
  await needChain();
  const sdk = await zama(account);
  const inputs = items.map((i) => ({ encryptedValue: i.handle, contractAddress: getAddress(i.contract) }));
  for (let tries = 0; ; tries++) {
    try {
      const r = await sdk.decryption.decryptValues(inputs);
      return Object.fromEntries(items.map((i) => [i.handle, BigInt(r[i.handle] as bigint)]));
    } catch (e) {
      // Zama sees a new block a few seconds after the chain does.
      if (tries >= 5 || /reject|denied|cancel/i.test((e as Error).message)) throw e;
      await pause(3_000);
    }
  }
}

/** Read a number whose holder has let this wallet read it. */
export async function readShared(account: Address, holder: Address, handle: Hex, contract: Address): Promise<bigint> {
  await needChain();
  const sdk = await zama(account);
  const r = await sdk.decryption.delegatedDecryptValues([{ encryptedValue: handle, contractAddress: getAddress(contract) }], getAddress(holder));
  return BigInt(r[handle] as bigint);
}

/** Ask Zama's key holders for a value the contract has opened to everyone, with their signed proof. */
export async function readPublic(account: Address | null, handle: Hex): Promise<{ value: bigint; proof: Hex; encoded: Hex }> {
  const sdk = await zama(account);
  for (let tries = 0; ; tries++) {
    try {
      const r = await sdk.decryption.decryptPublicValues([handle]);
      return { value: BigInt(r.clearValues[handle] as bigint), proof: r.decryptionProof, encoded: r.abiEncodedClearValues };
    } catch (e) {
      if (tries >= 20) throw e;
      await pause(3_000);
    }
  }
}
