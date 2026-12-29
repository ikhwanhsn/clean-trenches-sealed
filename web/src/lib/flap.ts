import type { Config } from 'wagmi';
import { simulateContract } from 'wagmi/actions';
import { BaseError, ContractFunctionRevertedError, zeroAddress, zeroHash, type Address, type Hex } from 'viem';
import { IPFS_GATEWAY, MODE } from './config';

export interface MetaInput {
  description: string;
  website: string;
  twitter: string;
  telegram: string;
  creator: string;
}

const MUTATION = 'mutation Create($file: Upload!, $meta: MetadataInput!) { create(file: $file, meta: $meta) }';

/** Upload image + metadata to Flap (pinned on the Flap gateway). Goes through the dev-server proxy (CORS). */
export async function uploadMetadata(image: File, meta: MetaInput): Promise<string> {
  const form = new FormData();
  const nz = (v: string) => (v.trim() ? v.trim() : null);
  form.append(
    'operations',
    JSON.stringify({
      query: MUTATION,
      variables: {
        file: null,
        meta: {
          description: meta.description,
          website: nz(meta.website),
          twitter: nz(meta.twitter),
          telegram: nz(meta.telegram),
          creator: meta.creator || '0x0000000000000000000000000000000000000000',
        },
      },
    }),
  );
  form.append('map', JSON.stringify({ '0': ['variables.file'] }));
  form.append('0', image, image.name || 'image.png');
  const res = await fetch('/flap-upload', { method: 'POST', body: form });
  const text = await res.text();
  let json: { data?: { create?: string }; errors?: { message: string }[] } = {};
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`upload failed (${res.status}): ${text.slice(0, 160)}`);
  }
  if (!res.ok || !json.data?.create) throw new Error(json.errors?.[0]?.message ?? `upload failed (${res.status})`);
  return json.data.create;
}

export interface TokenMeta {
  description?: string;
  image?: string;
  website?: string;
  twitter?: string;
  telegram?: string;
}

export async function fetchMeta(cid: string): Promise<TokenMeta> {
  const res = await fetch(IPFS_GATEWAY + cid, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(String(res.status));
  // Anyone can write this file: take texts only, so a wrong type cannot break the page.
  const j = ((await res.json()) ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
  return { description: str(j.description), image: str(j.image) };
}

/**
 * A token picture is loaded from IPFS only. Its address is written by whoever made the token, and any other server would
 * be told the network address of everyone who sees the token in a list.
 */
export function ipfsUrl(image?: string | null): string | undefined {
  const path = image?.match(/^(?:https?:\/\/[^/]+\/ipfs\/|ipfs:\/\/)?([a-zA-Z0-9]{46,}(?:\/[\w.\-/]*)?)$/)?.[1];
  return path && !path.includes('..') ? IPFS_GATEWAY + path : undefined;
}

export const flapTokenUrl = (token: string) => (MODE === 'testnet' ? `https://testnet.flap.sh/bnb/${token}` : `https://flap.sh/bnb/${token}`);

const newTokenV6 = [
  { type: 'function', name: 'newTokenV6', stateMutability: 'payable', outputs: [{ type: 'address' }], inputs: [{ name: 'params', type: 'tuple', components: [
    { name: 'name', type: 'string' },
    { name: 'symbol', type: 'string' },
    { name: 'meta', type: 'string' },
    { name: 'dexThresh', type: 'uint8' },
    { name: 'salt', type: 'bytes32' },
    { name: 'migratorType', type: 'uint8' },
    { name: 'quoteToken', type: 'address' },
    { name: 'quoteAmt', type: 'uint256' },
    { name: 'beneficiary', type: 'address' },
    { name: 'permitData', type: 'bytes' },
    { name: 'extensionID', type: 'bytes32' },
    { name: 'extensionData', type: 'bytes' },
    { name: 'dexId', type: 'uint8' },
    { name: 'lpFeeProfile', type: 'uint8' },
    { name: 'buyTaxRate', type: 'uint16' },
    { name: 'sellTaxRate', type: 'uint16' },
    { name: 'taxDuration', type: 'uint64' },
    { name: 'antiFarmerDuration', type: 'uint64' },
    { name: 'mktBps', type: 'uint16' },
    { name: 'deflationBps', type: 'uint16' },
    { name: 'dividendBps', type: 'uint16' },
    { name: 'lpBps', type: 'uint16' },
    { name: 'minimumShareBalance', type: 'uint256' },
    { name: 'dividendToken', type: 'address' },
    { name: 'commissionReceiver', type: 'address' },
    { name: 'tokenVersion', type: 'uint8' },
  ] }] },
] as const;

interface TaxedToken {
  name: string; symbol: string; meta: string; salt: Hex; buyTaxBps: number; sellTaxBps: number; taxDuration: bigint; antiFarmerDuration: bigint;
  mktBps: number; deflationBps: number; dividendBps: number; lpBps: number; minimumShareBalance: bigint; dividendToken: Address; beneficiary: Address;
}

/** Asks the Portal, without sending anything, whether it would create this tax token. Same call as FairLaunch._launchV6. Returns null when it would. */
export async function flapRefuses(config: Config, a: { portal: Address; treasury: Address; launcher: Address; creator: Address; token: TaxedToken }): Promise<null | 'flapDividend' | 'flapRefused' | 'flapUnknown'> {
  const k = a.token;
  try {
    await simulateContract(config, {
      address: a.portal, abi: newTokenV6, functionName: 'newTokenV6', account: a.launcher, value: 0n,
      args: [{
        name: k.name, symbol: k.symbol, meta: k.meta, dexThresh: 1, salt: k.salt, migratorType: 1, quoteToken: zeroAddress, quoteAmt: 0n,
        beneficiary: k.beneficiary === zeroAddress ? a.creator : k.beneficiary, permitData: '0x', extensionID: zeroHash, extensionData: '0x', dexId: 0, lpFeeProfile: 0,
        buyTaxRate: k.buyTaxBps, sellTaxRate: k.sellTaxBps, taxDuration: k.taxDuration, antiFarmerDuration: k.antiFarmerDuration,
        mktBps: k.mktBps, deflationBps: k.deflationBps, dividendBps: k.dividendBps, lpBps: k.lpBps, minimumShareBalance: k.minimumShareBalance,
        dividendToken: k.dividendToken, commissionReceiver: a.treasury, tokenVersion: 6,
      }],
    });
    return null;
  } catch (e) {
    const revert = e instanceof BaseError ? (e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null) : null;
    if (!revert) return 'flapUnknown';
    // Thrown with the two tokens Flap found no way to swap.
    return revert.raw?.startsWith('0x01edd3fb') || revert.signature === '0x01edd3fb' ? 'flapDividend' : 'flapRefused';
  }
}
