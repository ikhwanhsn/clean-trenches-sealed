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
  return (await res.json()) as TokenMeta;
}

export const ipfsUrl = (cid?: string) => (cid ? (cid.startsWith('http') ? cid : IPFS_GATEWAY + cid) : undefined);

export const flapTokenUrl = (token: string) => (MODE === 'testnet' ? `https://testnet.flap.sh/bnb/${token}` : `https://flap.sh/bnb/${token}`);
