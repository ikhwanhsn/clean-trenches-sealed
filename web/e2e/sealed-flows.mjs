// Browser walkthrough of a sealed launch on the local fork (scripts/sealed-local.sh and `pnpm dev` must be running).
// Usage: node e2e/sealed-flows.mjs [baseUrl] [screenshotDir]
// Covers: create -> three envelopes -> change one -> read it back -> close, decrypt, launch -> claim -> read balances ->
// take tokens and change out -> check the result, then a launch that misses its minimum -> refund.
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:5173';
const SHOTS = process.argv[3];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
await page.addInitScript(() => { localStorage.setItem('ct.sealedNet', 'local'); });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text().slice(0, 400)));
let step = 0;
const T = 60_000;
const ok = async (msg) => { console.log(`ok ${++step} - ${msg}`); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(step).padStart(2, '0')}.png` }); };
const as = async (n) => { await page.locator('select.acct-select').selectOption(String(n)); await page.waitForTimeout(700); };
const field = (label) => page.locator('label.field', { hasText: label }).locator('input, textarea').first();
const button = (name) => page.getByRole('button', { name });
const next = () => button('Next').click();
const expectText = async (locator, want) => { const got = (await locator.innerText()).replace(/\s+/g, ' ').trim(); if (!got.toLowerCase().includes(want.toLowerCase())) throw new Error(`expected "${want}", got "${got}"`); };

async function create(name, symbol) {
  await page.goto(`${BASE}/sealed/create`);
  await field('Token name').fill(name);
  await field('Symbol').fill(symbol);
  await page.locator('label.check input').check();
  await next();
  await field('Maximum total').fill('2000');
  await page.locator('label.field', { hasText: 'Window' }).locator('select').selectOption('600');
  await next();
  await next();
  await button('Create the launch').click({ timeout: 120_000 });
  await page.waitForURL(/\/sealed\/0x/, { timeout: T });
  await page.locator('.chip-live').waitFor({ timeout: T });
}
async function seal(n, amount) {
  await as(n);
  const mint = button('Get 1,000 test USD');
  const input = page.locator('#seal-amount');
  await mint.or(input).first().waitFor({ timeout: T });
  if (await mint.isVisible()) await mint.click();
  await input.waitFor({ timeout: T });
  await input.fill(amount);
  await button(/^Seal .* and put the envelope in$/).click();
  await page.locator('form.action .tx-ok').waitFor({ timeout: T });
}
const forward = async (label) => { await page.locator('.devtools-body button', { hasText: label }).click(); await page.locator('.devtools-body .ok-text').waitFor(); };

await page.goto(`${BASE}/sealed`);
await page.locator('[data-testid=connect]').click();
await page.locator('select.acct-select').waitFor();
await as(1);
await create('Flow Seal', 'FSEAL');
await ok('created a sealed launch with a 7777 address');
await seal(4, '900');
await seal(5, '700');
await seal(6, '300');
await expectText(page.locator('.pool h2'), '3 envelopes');
await expectText(page.locator('.raised'), 'SEALED');
await ok('three envelopes in, total still sealed');
await page.locator('#seal-amount').fill('800');
await button('Seal 800 test USD instead').click();
await page.locator('.dep .mine b', { hasText: '800' }).waitFor({ timeout: T });
await ok('changed the number inside');
await page.reload();
await button('Read it back').click();
await page.locator('.dep .mine b', { hasText: '800' }).waitFor({ timeout: T });
await ok('read it back after a reload');
await forward('+10m');
await button('Open the total').click({ timeout: T });
await page.locator('.chip-launched').waitFor({ timeout: 120_000 });
await expectText(page.locator('.raised'), '2,400');
await ok('closed, decrypted and launched: total 2,400 test USD');
await button('Claim').click();
await button('Read my balances').click({ timeout: T });
await page.locator('.sl-hold b').first().waitFor({ timeout: T });
await ok(`claimed and read: ${(await page.locator('.sl-hold').innerText()).replace(/\s+/g, ' ')}`);
const [tokens, change] = [page.locator('.action', { hasText: 'Take out FSEAL' }), page.locator('.action', { hasText: 'Take out change' })];
await tokens.locator('input').fill('1,000');
if (!(await tokens.locator('.field-error').count()) || (await tokens.locator('.btn-block').isEnabled())) throw new Error('1,000 can mean two amounts and is not refused');
await tokens.locator('input').fill('1000000');
await tokens.getByRole('button', { name: /^Take out/ }).click();
await tokens.locator('.tx-ok').waitFor({ timeout: T });
await change.getByRole('button', { name: 'All' }).click();
await change.getByRole('button', { name: /^Take out/ }).click();
await change.locator('.tx-ok').waitFor({ timeout: T });
await ok('took out part of the tokens and all change');
await button('Pay everyone out').click();
await page.waitForFunction(() => document.querySelectorAll('.table tbody .icon.ok-text').length === 3, null, { timeout: T });
await ok('anyone paid out everyone else');
await button('Check it').click();
await page.waitForFunction(() => document.querySelectorAll('.sl-check li.ok-text').length === 4, null, { timeout: T });
if (await page.locator('.sl-check li.err-text').count()) throw new Error('a check failed');
await ok('proof, total, pool and burned liquidity check out');

const visitor = await browser.newPage();
await visitor.addInitScript(() => { localStorage.setItem('ct.sealedNet', 'local'); });
await visitor.goto(page.url());
await visitor.getByRole('button', { name: 'Check it' }).click();
await visitor.waitForFunction(() => document.querySelectorAll('.sl-check li.ok-text').length === 4, null, { timeout: T });
await visitor.close();
await ok('a visitor without a wallet can check it too');

await as(1);
await create('Flow Short', 'FSHRT');
for (const n of [4, 5, 6]) await seal(n, '100');
await forward('+10m');
await button('Open the total').click({ timeout: T });
await page.locator('.chip-refundable').waitFor({ timeout: 120_000 });
await expectText(page.locator('.sl-who'), 'The total was under 1,600 test USD');
await button('Check it').click();
await page.locator('.sl-check li.ok-text').nth(1).waitFor({ timeout: T });
await button('Take back 1,000 test USD').click();
await page.locator('.action-note', { hasText: 'Your envelope was paid back' }).waitFor({ timeout: T });
await ok('missed its minimum: a zero was opened, the envelope came back whole');

await browser.close();
if (errors.length) { console.error('page errors:', errors); process.exit(1); }
console.log(`all ${step} checks passed`);
