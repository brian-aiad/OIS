import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
const dir = '../output/ois-hub/baseline';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, route] of [['home', '/'], ['quote', '/quote?type=auto'], ['studio-login', '/admin']]) {
      await page.goto('http://127.0.0.1:3002' + route);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${dir}/${name}-${width}.png`, fullPage: true });
    }
    try {
      const password = (await readFile('.intake-local-password', 'utf8')).trim();
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: /sign in/i }).click();
      await page.getByRole('heading', { name: 'Quote form settings' }).waitFor();
      await page.screenshot({ path: `${dir}/studio-${width}.png`, fullPage: true });
      await page.context().clearCookies();
    } catch (error) { console.log('Studio baseline unavailable:', error.message.split('\n')[0]); }
  }
  console.log(JSON.stringify({ screenshots: dir, pageErrors: errors }));
} finally { await browser.close(); }
