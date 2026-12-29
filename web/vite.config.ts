import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generatePrivateKey, privateKeyToAddress } from 'viem/accounts';
import { giveGas, type GasEnv } from './api/sealed-gas';

/** Serves the fork deployment file (rewritten by scripts/dev-fork.sh on each restart) at `route`. */
function deploymentPlugin(file: string, route = '/deployment.json'): Plugin {
  const handler = async (req: { url?: string }, res: import('node:http').ServerResponse, next: () => void) => {
    if (!req.url || req.url.split('?')[0] !== route) return next();
    try {
      const body = await readFile(file, 'utf8');
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(body);
    } catch {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: `deployment file not found: ${file}` }));
    }
  };
  return {
    name: `clean-trenches${route}`,
    configureServer: (server) => void server.middlewares.use(handler),
    configurePreviewServer: (server) => void server.middlewares.use(handler),
  };
}

/**
 * Lets the encryption on /sealed use several threads (about 9 s instead of 15 s). A host of the built app can send the same
 * two headers for /sealed and /assets, both or neither: a page with them refuses workers without them. Without any it
 * still works, on one thread.
 */
function isolateSealed(isolateAll = false): Plugin {
  const handler = (req: { url?: string; headers: Record<string, unknown> }, res: import('node:http').ServerResponse, next: () => void) => {
    if (isolateAll || req.url?.startsWith('/sealed') || req.headers['sec-fetch-dest'] !== 'document') {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    }
    next();
  };
  return { name: 'isolate-sealed', configureServer: (server) => void server.middlewares.use(handler), configurePreviewServer: (server) => void server.middlewares.use(handler) };
}

/** Runs api/sealed-gas.ts in the dev server. Without a GAS_KEY it pays from a made-up wallet that it fills on the local fork. */
function gasPlugin(env: GasEnv, fork: string): Plugin {
  let local: GasEnv | null = null;
  const handler = async (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => {
    if (req.url !== '/api/sealed-gas' || req.method !== 'POST') return next();
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    if (!env.GAS_KEY) {
      // The fork's gas price is ten times the one on BSC testnet.
      local ??= { GAS_KEY: generatePrivateKey(), GAS_AMOUNT: '0.02', BSC_TESTNET_RPC_URL: fork };
      const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'anvil_setBalance', params: [privateKeyToAddress(local.GAS_KEY as `0x${string}`), '0xde0b6b3a7640000'] });
      await fetch(fork, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
    }
    const out = await giveGas(new Request('http://localhost/api/sealed-gas', { method: 'POST', body: Buffer.concat(chunks) }), env.GAS_KEY ? env : local!);
    res.statusCode = out.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(await out.text());
  };
  return { name: 'sealed-gas', configureServer: (server) => void server.middlewares.use((q, r, n) => void handler(q, r, n)), configurePreviewServer: (server) => void server.middlewares.use((q, r, n) => void handler(q, r, n)) };
}

/** Share previews need the whole address of the picture. */
const sitePlugin = (site: string): Plugin => ({ name: 'site-address', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', site.replace(/\/+$/, '')) } });

/** --mode sealed builds only the sealed pages, as a site of their own. */
function standalonePlugin(): Plugin {
  const about = 'Fair token launches where nobody can see how much anyone put in. Encrypted with Zama, launched on Flap, on BSC testnet. Unaudited.';
  return {
    name: 'sealed-standalone',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html
        .replace('/src/main.tsx', '/src/sealed/standalone.tsx')
        .replace(/<title>.*<\/title>/, '<title>Clean Trenches Sealed</title>')
        .replace('/og.png', '/og-sealed.png')
        .replace(/("og:title" content=")[^"]*/, '$1Clean Trenches Sealed')
        .replace(/((?:name="description"|"og:description") content=")[^"]*/g, `$1${about}`),
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const forkRpc = env.FORK_RPC_URL || 'http://127.0.0.1:8545';
  const indexer = env.INDEXER_URL || 'http://127.0.0.1:8787';
  const deploymentFile = resolve(env.DEPLOYMENT_FILE || resolve(__dirname, '../contracts/deployments/fork.json'));
  const proxy = {
    '/rpc': { target: forkRpc, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/rpc/, '') || '/' },
    '/sealed-rpc': { target: env.SEALED_RPC_URL || 'http://127.0.0.1:8546', changeOrigin: true, rewrite: () => '/' },
    '^/api/': { target: indexer, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/api/, '') || '/' },
    '/flap-upload': {
      target: 'https://funcs.flap.sh',
      changeOrigin: true,
      secure: true,
      rewrite: () => '/api/upload',
    },
  };
  const allowedHosts = (env.ALLOWED_HOSTS || 'localhost').split(',');
  return {
    plugins: [react(), sitePlugin(env.VITE_SITE_URL || (mode === 'sealed' ? 'https://sealed.cleantrenches.tech' : 'https://app.cleantrenches.tech')), ...(mode === 'sealed' ? [standalonePlugin()] : []), isolateSealed(mode === 'sealed'), gasPlugin(env, env.SEALED_RPC_URL || 'http://127.0.0.1:8546'), deploymentPlugin(deploymentFile), deploymentPlugin(resolve(__dirname, '../sealed/deployments/local.json'), '/sealed-deployment.json')],
    server: { host: '0.0.0.0', port: 5173, strictPort: true, proxy, allowedHosts },
    preview: { host: '0.0.0.0', port: 5173, strictPort: true, proxy, allowedHosts },
    worker: { format: 'es' },
    // Used only inside the address search worker, so the dev server would find it late and reload the create page.
    optimizeDeps: { include: ['@noble/hashes/sha3.js'] },
    // Fonts stay files: inlined into the stylesheet they would hold up the first paint.
    build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined), chunkSizeWarningLimit: 900, outDir: mode === 'sealed' ? 'dist-sealed' : 'dist' },
  };
});
