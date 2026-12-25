import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const origin = 'https://originalinsurance.net';
const dist = resolve(process.env.OIS_QA_DIST || resolve(import.meta.dirname, '../dist'));
const endpoint = 'https://quotzal.com/api/forms/original-insurance/contact';
const issues = [];
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const path of ['/contact', '/es/contacto', '/es']) {
      const es = path.startsWith('/es');
      const context = await browser.newContext({
        viewport: { width: 320, height: 568 },
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      try {
        const attempts = [];
        let outcome = 'offline';
        const slowArrived = Promise.withResolvers();
        const slowResponse = Promise.withResolvers();
        const blocked = [];
        await context.route('**/*', async (route) => {
          const url = new URL(route.request().url());
          if (url.href === endpoint && route.request().method() === 'POST') {
            const payload = route.request().postDataJSON();
            attempts.push(payload);
            const headers = { 'access-control-allow-origin': origin };
            switch (outcome) {
              case 'slow':
                slowArrived.resolve();
                await slowResponse.promise;
                return route.fulfill({ headers, json: { success: true, reference: payload.id } });
              case 'offline':
                return route.abort('internetdisconnected');
              case 'malformed':
                return route.fulfill({ headers, body: 'invalid JSON' });
              case 'mismatch':
                return route.fulfill({ headers, json: { success: true, reference: 'different' } });
              default:
                return route.fulfill({ headers, status: outcome, json: { success: false } });
            }
          }
          if (url.href === endpoint && route.request().method() === 'OPTIONS') {
            return route.fulfill({
              status: 204,
              headers: {
                'access-control-allow-origin': origin,
                'access-control-allow-methods': 'POST',
                'access-control-allow-headers': 'content-type',
              },
            });
          }
          if (url.origin === origin && route.request().method() === 'GET') {
            let file = resolve(dist, '.' + url.pathname);
            if (existsSync(file) && statSync(file).isDirectory())
              file = resolve(file, 'index.html');
            if (existsSync(file))
              return route.fulfill({ path: file, contentType: mime[extname(file)] });
          }
          blocked.push(url.origin);
          return route.abort();
        });
        const page = await context.newPage();
        await page.clock.setFixedTime(new Date('2026-12-27T05:00:00Z'));
        await page.goto(origin + path);
        await page.locator('#contact-form[data-ready]').waitFor();
        const form = page.locator('#contact-form');
        const button = form.locator('button[type=submit]');
        const message = form.locator('#message');
        const status = form.locator('#form-status');
        const topic = form.locator('#topic');
        const note = form.locator('#topic-help');
        const consent = form.locator('[name=consent]');
        const submit = () => form.evaluate((element) => element.requestSubmit());
        const check = (ok, step) => {
          if (!ok) issues.push([engine.name(), path, step]);
        };
        const guidance = es ? /número de reclamos de su póliza/ : /claims contact on your policy/;
        const panel = page.locator('#office-message');
        const capture = async (stage) => {
          if (process.env.OIS_EVIDENCE && engine === chromium) {
            await panel.screenshot({ path: resolve(process.env.OIS_EVIDENCE, path.slice(1).replace('/', '-') + '-' + stage + '.png') });
          }
        };
        for (const [topicValue, body] of [
          ['General question', 'I need to report a loss.'],
          ['Help with a claim', 'Where can I find the reporting number?'],
        ]) {
          await topic.selectOption(topicValue);
          check(guidance.test(await panel.innerText()), topicValue + ' before typing');
          await form.locator('#name').fill('Synthetic Test');
          await form.locator('#email').fill('example@example.invalid');
          await message.fill(body);
          await consent.check();
          outcome = 'mismatch';
          await submit();
          await status.locator('xpath=self::*[@data-state="error"]').waitFor();
          const original = attempts.at(-1);
          assert.equal(original.topic, topicValue);
          assert.equal(original.message, body);
          assert.equal(await message.inputValue(), body);
          assert.match(await status.innerText(), /confirm/);
          assert(await page.locator('#contact-backup a[href="tel:+13105388666"]').isVisible());
          check(guidance.test(await panel.innerText()), topicValue + ' mismatched receipt');
          if (topicValue === 'General question') await capture('failed');
          outcome = 'slow';
          slowResponse.resolve();
          await submit();
          await status.locator('xpath=self::*[@data-state="success"]').waitFor();
          assert.equal(attempts.at(-1).id, original.id);
          assert.equal(await message.inputValue(), '');
          check(guidance.test(await panel.innerText()), topicValue + ' receipt');
          await message.fill('Another request');
          check((await status.getAttribute('data-state')) !== 'success', topicValue + ' stale receipt');
          assert.equal(await status.getAttribute('data-state'), 'draft');
          assert((await status.innerText()).includes(original.id.slice(0, 8).toUpperCase()));
          assert.match(await status.innerText(), es ? /sin enviar/ : /not sent/);
          if (topicValue === 'General question') await capture('new-draft');
          await page.reload();
          await form.locator('#topic').waitFor();
        }
        assert.equal(attempts.length,4);
        await page.route('**/*.js', r => r.abort());
        await page.reload();
        await page.locator('#contact-backup a').waitFor();
        check(guidance.test(await panel.innerText()), 'no JS');
        console.log(engine.name(), path, 'four intercepted attempts');
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
assert.deepEqual(issues, []);
