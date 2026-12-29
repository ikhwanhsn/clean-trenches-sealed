// Browser check of the pages for visitors without a wallet, on the local fork (scripts/sealed-local.sh --seed and `pnpm dev`).
// Usage: node e2e/sealed-judge.mjs [baseUrl] [screenshotDir]
// Covers: find the whale -> a test wallet with free gas -> an envelope in an open launch -> read access for one address, given,
// used by that address, refused to another, taken back -> the proof page keeps the fork out.
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:5173';
const SHOTS = process.argv[3];
const browser = await chromium.launch();
const errors = [];
const T = 60_000;
let step = 0;
async function open(size = { width: 1360, height: 900 }, locale = 'en-US') {
  const ctx = await browser.newContext({ viewport: size, locale });
  await ctx.addInitScript(() => { localStorage.setItem('ct.lang', 'id'); localStorage.setItem('ct.sealedNet', 'local'); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text().slice(0, 300)));
  return page;
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const ok = (msg) => console.log(`ok ${++step} - ${msg}`);
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

const page = await open();
await page.goto(`${BASE}/sealed/try`);
await page.locator('.wh-col').first().waitFor({ timeout: T });
const names = () => page.locator('.wh-name span').allInnerTexts();
await shot(page, 'whale-1-public');
need(new Set(await names()).size > 1, 'public amounts should differ');
await page.getByRole('button', { name: 'Seal the deposits' }).click();
await page.waitForTimeout(600);
need((await names()).every((x) => x === '1,000'), 'sealed envelopes should look the same');
await shot(page, 'whale-2-sealed');
await page.getByRole('button', { name: 'Pick wallet C' }).click();
await page.getByText('Was it C?').waitFor();
need((await names()).every((x) => x === '1,000'), 'envelopes stay sealed after the total is opened');
await shot(page, 'whale-3-guessed');
await page.getByRole('button', { name: 'Open the envelopes' }).click();
await page.waitForTimeout(600);
await shot(page, 'whale-4-shown');
ok('find the whale: same envelopes, only the total opens');

await page.locator('.wh-next a[href^="/sealed/0x"]').click({ timeout: T });
await page.waitForURL(/\/sealed\/0x/, { timeout: T });
await page.getByRole('button', { name: 'Try it with a test wallet' }).click();
await page.getByRole('button', { name: 'Get free gas' }).waitFor({ timeout: T });
await shot(page, 'test-wallet-1-gas');
await page.getByRole('button', { name: 'Get free gas' }).click();
await page.getByRole('button', { name: 'Get 1,000 test USD' }).click({ timeout: T });
await page.locator('#seal-amount').fill('640');
await page.getByRole('button', { name: /^Seal 640 test USD and put/ }).click();
await page.getByText('Your envelope is in. The number inside is encrypted.').waitFor({ timeout: T });
ok('a test wallet got gas and test USD and put in an envelope');

const holder = await page.evaluate(() => JSON.parse(localStorage.getItem('ct.sealed.local.store')).state.connections.value[0][1].accounts[0]);
const reader = await open();
const link = `${page.url()}?from=${holder}`;
await reader.goto(link);
await reader.getByText('sent you this link').waitFor({ timeout: T });
await reader.locator('[data-testid=connect]').click();
await reader.getByText('has not given').waitFor({ timeout: T });
const readerAddress = await reader.evaluate(async () => {
  const r = await fetch('/sealed-rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_accounts', params: [] }) });
  return (await r.json()).result[2];
});
await page.getByText('Show my number to someone').click();
await page.locator('.sl-share input').fill(readerAddress);
await page.getByRole('button', { name: 'Let them read it' }).click();
await page.getByText('can read your number until').waitFor({ timeout: T });
await shot(page, 'share-1-given');
await reader.getByRole('button', { name: 'Read it', exact: true }).click({ timeout: T });
await reader.locator('.sl-shared', { hasText: '640 test USD' }).waitFor({ timeout: T });
await shot(reader, 'share-2-read');
ok('the address that got access read the number');
await reader.locator('select.acct-select').selectOption('5');
await reader.getByText('has not given').waitFor({ timeout: T });
ok('another address has no access');
// The access list takes one change per block, and the fork only makes a block when something happens.
await page.evaluate(() => fetch('/sealed-rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"evm_mine","params":[]}' }));
await page.getByRole('button', { name: 'Take it back' }).click();
await page.getByRole('button', { name: 'Let them read it' }).waitFor({ timeout: T });
await reader.locator('select.acct-select').selectOption('2');
await reader.getByText('has not given').waitFor({ timeout: T });
ok('access was taken back');

await page.goto(`${BASE}/sealed/proof`);
await page.getByText('You are on the local fork').waitFor({ timeout: T });
need((await page.locator('.kv').count()) === 0, 'fork launches must not be listed as proof');
ok('the proof page shows nothing from the local fork');

const phone = await open({ width: 390, height: 844 }, 'id-ID');
await phone.goto(`${BASE}/sealed/try`);
await phone.locator('.wh-col').first().waitFor({ timeout: T });
await shot(phone, 'whale-m-1');
await phone.getByRole('button', { name: 'Seal the deposits' }).click();
await phone.waitForTimeout(600);
await shot(phone, 'whale-m-2');
need((await phone.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'the page is wider than the phone');
ok('fits a phone, in English on an Indonesian browser');

await browser.close();
if (errors.length) { console.error('page errors:', errors); process.exit(1); }
console.log(`all ${step} checks passed`);
