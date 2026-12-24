// The visitor's path on BSC testnet with real Zama encryption: test wallet, free gas, an envelope in the open launch, read it back,
// let one address read it, take that back. Uses a site that has GAS_KEY set, and spends a little test BNB.
// Usage: node e2e/sealed-live.mjs <baseUrl> <launch address> [screenshotDir]
import { chromium } from 'playwright';

const [BASE, LAUNCH, SHOTS] = process.argv.slice(2);
const browser = await chromium.launch();
const T = 120_000;
const errors = [];
const visitor = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('ct.lang', 'en'); localStorage.setItem('ct.sealedNet', 'testnet'); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  return page;
};
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const t0 = Date.now();
const ok = (msg) => console.log(`ok ${Math.round((Date.now() - t0) / 1000)}s - ${msg}`);
const start = async (page) => {
  await page.getByRole('button', { name: 'Try it with a test wallet' }).click({ timeout: T });
  await page.getByText('Or send some test BNB yourself').waitFor({ timeout: T });
  return (await page.locator('.action code').first().innerText()).trim();
};

const page = await visitor();
await page.goto(`${BASE}/sealed/${LAUNCH}`);
const me = await start(page);
console.log(`isolated: ${await page.evaluate(() => crossOriginIsolated)}, wallet ${me}`);
await page.getByRole('button', { name: 'Get free gas' }).click();
await page.getByRole('button', { name: 'Get 1,000 test USD' }).click({ timeout: T });
ok('test wallet has gas');
await page.locator('#seal-amount').waitFor({ timeout: T });
await page.locator('#seal-amount').fill('375');
const e0 = Date.now();
await page.getByRole('button', { name: /^Seal 375 USD and put/ }).click();
await page.getByText('Your envelope is in. The number inside is encrypted.').waitFor({ timeout: T });
ok(`envelope in, ${Math.round((Date.now() - e0) / 1000)}s from click to block`);
await page.reload();
await page.getByRole('button', { name: 'Read it back' }).click({ timeout: T });
await page.locator('.dep .mine b', { hasText: '375' }).waitFor({ timeout: T });
ok('read it back through Zama after a reload');
await shot(page, 'live-1-envelope');

const friend = await visitor();
await friend.goto(`${BASE}/sealed/${LAUNCH}?from=${me}`);
const them = await start(friend);
await friend.getByText('has not given').waitFor({ timeout: T });
await page.getByText('Show my number to someone').click();
await page.locator('.sl-share input').fill(them);
await page.getByRole('button', { name: 'Let them read it' }).click();
await page.getByText('can read your number until').waitFor({ timeout: T });
await friend.getByRole('button', { name: 'Read it', exact: true }).click({ timeout: T });
await friend.locator('.sl-shared', { hasText: '375 USD' }).waitFor({ timeout: T });
await shot(friend, 'live-2-shared');
ok('another browser read it after getting access, without any gas');
await page.getByRole('button', { name: 'Take it back' }).click();
await page.getByRole('button', { name: 'Let them read it' }).waitFor({ timeout: T });
await friend.reload();
await friend.getByText('has not given').waitFor({ timeout: T });
ok('access was taken back');
await browser.close();
if (errors.length) { console.error('page errors:', errors); process.exit(1); }
console.log('all checks passed');
