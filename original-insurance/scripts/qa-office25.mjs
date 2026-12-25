import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, webkit } from 'playwright';

const origin = 'https://originalinsurance.net';
const dist = resolve(process.env.OIS_QA_DIST || resolve(import.meta.dirname, '../dist'));
const endpoint = 'https://quotzal.com/api/forms/original-insurance/contact';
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
        const initialHint = await note.textContent();
        const initialHeading = await page.locator('#message-heading').textContent();
        const contextualTopics = await page.locator('[data-help-topic]').all();
        assert.equal(contextualTopics.length, path === '/es' ? 0 : 3);
        for (const contextualTopic of contextualTopics) {
          const key = await contextualTopic.getAttribute('data-help-topic');
          await contextualTopic.press('Enter');
          assert.equal(await topic.inputValue(), key);
          assert.equal(await contextualTopic.getAttribute('aria-current'), 'true');
        }
        const hints = new Set();
        for (const option of await topic
          .locator('option')
          .evaluateAll((options) => options.map((option) => option.value).filter(Boolean))) {
          await topic.selectOption(option);
          assert.ok((await note.textContent()).trim());
          assert.notEqual(await note.textContent(), initialHint);
          hints.add(await note.textContent());
        }
        assert.equal(hints.size, 8);

        await page.evaluate(() => {
          window.conversions = [];
          window.addEventListener('ois:conversion', ({ detail }) =>
            window.conversions.push(detail),
          );
        });
        await form.locator('#name').fill('   ');
        await form.locator('#email').fill('synthetic@example.invalid');
        await form.locator('#phone').fill('+52 (55) 5555-3434 x12');
        await form.locator('#language').selectOption(es ? 'English' : 'Spanish');
        const original = 'Synthetic marker A';
        await message.fill(original);
        await topic.selectOption('Billing question');
        await consent.check();
        await submit();
        assert.equal(await page.locator(':focus').getAttribute('id'), 'name');
        assert.equal(attempts.length, 0);
        await form.locator('#name').fill('Prueba Álvarez');
        await consent.uncheck();
        await submit();
        assert.equal(await consent.evaluate((input) => input === document.activeElement), true);
        assert.equal(attempts.length, 0);
        await consent.check();

        const afterError = async () => {
          await status.locator('xpath=self::*[@data-state="error"]').waitFor();
          await form.locator('#contact-backup a').waitFor();
          assert.equal(await button.getAttribute('aria-disabled'), null);
          assert.deepEqual(await page.evaluate(() => window.conversions), []);
        };
        const guarded = () =>
          page.evaluate(
            () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
          );
        assert.equal(await guarded(), true);

        await submit();
        await afterError();
        assert.equal(attempts.length, 1);
        assert.equal(attempts[0].locale, es ? 'es' : 'en');
        assert.equal(attempts[0].language, es ? 'English' : 'Spanish');
        assert.equal(attempts[0].phone, '+52 (55) 5555-3434 x12');
        assert.equal(await message.inputValue(), original);
        const retryLabel = await button.textContent();
        for (const failure of [400, 429, 500, 'malformed', 'mismatch']) {
          outcome = failure;
          await submit();
          await afterError();
          assert.equal(attempts.at(-1).id, attempts[0].id);
        }
        await message.fill('Synthetic marker B');
        assert.notEqual(await button.textContent(), retryLabel);
        await submit();
        await afterError();
        assert.notEqual(attempts.at(-1).id, attempts[0].id);

        await message.fill(original);
        assert.equal(
          await button.textContent(),
          retryLabel,
          'Previously attempted text should be a retry',
        );

        outcome = 'slow';
        await button.focus();
        await page.keyboard.press('Enter');
        await status.locator('xpath=self::*[@data-state="pending"]').waitFor();
        await submit();
        await page.waitForFunction(
          () => document.querySelector('#contact-form button').getAttribute('aria-busy') === 'true',
        );
        await Promise.race([
          slowArrived.promise,
          delay(5000, null, { ref: false }).then(() => assert.fail('Slow mock POST never arrived')),
        ]);
        assert.equal(attempts.length, 8);
        assert.equal(attempts.at(-1).id, attempts[0].id);
        assert.equal(await message.isDisabled(), true);
        const reference = attempts[0].id.slice(0, 8).toUpperCase();
        slowResponse.resolve();
        await status.locator('xpath=self::*[@data-state="success"]').waitFor();
        assert.ok((await status.textContent()).includes(reference));
        assert.equal(await message.inputValue(), '');
        assert.equal(await topic.inputValue(), '');
        assert.equal(await note.textContent(), initialHint);
        assert.equal(await page.locator('#message-heading').textContent(), initialHeading);
        assert.equal(await guarded(), false);
        assert.deepEqual(await page.evaluate(() => window.conversions), [
          { name: 'contact_message_sent', parameters: { source_page: path } },
          { name: 'contact_submit', parameters: { source_page: path } },
        ]);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2),
          true,
        );

        await page.route('**/*.js', (route) => route.abort());
        await page.reload();
        const fallback = form.locator('#contact-backup a');
        assert.equal(await form.getAttribute('data-ready'), null);
        assert.equal(await button.isDisabled(), true);
        await fallback.waitFor();
        assert.match(await fallback.getAttribute('href'), /^tel:/);
        assert.equal(attempts.length, 8);
        console.log(
          `${engine.name()} ${path} 320px passed (8 intercepted POSTs, ${blocked.length} other requests blocked)`,
        );
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
