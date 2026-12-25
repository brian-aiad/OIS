import { chromium, webkit } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { existsSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
const host = 'https://originalinsurance.net',
  root = resolve('dist');
const proof = 'Proof of insurance or documents';
const errors = [];
const inspect = async (page, label) => {
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 670 });
  for (const zoom of [100, 200]) {
    await page.evaluate((z) => (document.documentElement.style.fontSize = z + '%'), zoom);
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    const bad = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          '#message-heading,#form-status,#topic-help,[data-privacy-status],#contact-backup',
        ),
      ]
        .filter((n) => n.scrollWidth > n.clientWidth + 2)
        .map((n) => n.id || n.tagName),
    );
    if (bad.length) errors.push([label, zoom, bad]);
  }
  if (engineName(page) === 'chromium') {
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    if (result.violations.length)
      errors.push([label, result.violations.map((v) => [v.id, v.nodes[0].target])]);
  }
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize(size);
};
const engineName = (p) => p.context().browser().browserType().name();
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [i, path] of [
      '/services/proof',
      '/es/servicios/comprobante-de-seguro',
      '/services/certificates',
      '/es/servicios/certificado-de-seguro',
    ].entries()) {
      const es = path.startsWith('/es'),
        width = i < 2 ? 320 : 1280;
      const ctx = await browser.newContext({
        hasTouch: i < 2,
        viewport: { width, height: 740 },
        serviceWorkers: 'block',
        reducedMotion: 'reduce',
      });
      const local = (r) => {
        const req = r.request(),
          u = new URL(req.url()),
          f = resolve(root, '.' + u.pathname, extname(u.pathname) ? '' : 'index.html');
        return u.origin === host &&
          req.method() === 'GET' &&
          f.startsWith(root + sep) &&
          existsSync(f)
          ? r.fulfill({ path: f }).catch(() => {})
          : r.abort();
      };
      await ctx.route('**/*', local);
      const page = await ctx.newPage();
      const log = (...args) => console.log(engine.name(), path, ...args);
      const check = (v, k) => {
        if (!v) errors.push(engine.name() + path + ' ' + k);
      };
      let prompts = 0;
      page.on('dialog', async (d) => {
        prompts++;
        await d.accept();
      });
      const ready = async () => {
        await page.locator('#contact-form[data-ready]').waitFor();
        await page.waitForFunction(() => document.readyState === 'complete');
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
      };
      const follow = async (a) => {
        await a.focus();
        await Promise.all([page.waitForEvent('load'), i < 2 ? a.tap() : a.press('Enter')]);
        await ready();
      };
      const topic = page.locator('#topic');
      const view = () =>
        page.evaluate(() => [
          document.querySelector('#topic').value,
          document.querySelector('#message-heading').textContent,
          document.querySelector('[data-help-topic][aria-current]')?.dataset.helpTopic,
          document.querySelector('#topic-help').textContent,
        ]);
      await page.goto(host + path);
      await follow(page.locator('main a[href$="#request-documents"]').first());
      assert.equal(await topic.inputValue(), proof);
      const first = await view();
      const lang = page.locator('#request-documents a[lang]');
      await follow(lang);
      log('switch', prompts, new URL(page.url()).hash, await topic.inputValue());
      check(!prompts, 'false warning');
      check((await topic.inputValue()) === proof, 'lost topic');
      await page.goBack();
      await ready();
      check(JSON.stringify(await view()) === JSON.stringify(first), 'back');
      await topic.selectOption('Billing question');
      const manual = await view();
      check((await lang.getAttribute('href')).endsWith('#office-message'), 'manual link');
      const n = prompts;
      await page.goto(host + '/about');
      check(prompts === n + 1, 'manual warning');
      await page.goBack();
      await ready();
      log('manual return', ...(await view()).slice(0, 3));
      check(JSON.stringify(manual) === JSON.stringify(await view()), 'restored help');
      await page.goForward();
      await page.waitForURL(host + '/about');
      await page.goBack();
      await ready();
      check(JSON.stringify(manual) === JSON.stringify(await view()), 'forward and back');
      if (i < 2) await inspect(page, path + ' manual');
      // A fragment-only navigation can keep the billing selection. Start a new guide journey.
      await page.goto(host + path);
      await follow(page.locator('main a[href$="#request-documents"]').first());
      assert.equal(await topic.inputValue(), proof);
      const previous = prompts;
      const nav = page.locator('header a[href="/"],header a[href="/es"]').first();
      await Promise.all([page.waitForEvent('load'), i < 2 ? nav.tap() : nav.press('Enter')]);
      check(previous === prompts, 'untouched exit');
      await page.goBack();
      await ready();
      check(JSON.stringify(first) === JSON.stringify(await view()), 'untouched back');
      const language = page.locator('#language');
      await language.selectOption('Arabic');
      await page.locator('#message').fill('Synthetic note');
      const before = prompts;
      await follow(lang);
      check(prompts === before + 1, 'draft warning');
      assert.equal(new URL(page.url()).search, '');
      await page.goBack();
      await ready();
      check((await language.inputValue()) === 'Arabic', 'reply language restored');
      check((await page.locator('#message').inputValue()) === 'Synthetic note', 'note restored');
      check(JSON.stringify(first) === JSON.stringify(await view()), 'draft topic');
      if (i < 2) {
        const peer = await ctx.newPage();
        await peer.goto(host + (es ? '/es/privacidad' : '/privacy'));
        await Promise.all([
          peer.waitForEvent('load'),
          peer.locator('[data-privacy-change]').click(),
        ]);
        await page.waitForFunction(() => document.documentElement.dataset.measurement === 'off');
        assert.equal(await page.locator('#message').inputValue(), 'Synthetic note');
        await inspect(peer, path + ' opt-out');
        await inspect(page, path + ' proof');
        await page.locator('#name').fill('Test Fixture');
        await page.locator('#email').fill('synthetic@example.invalid');
        await page.locator('[name=consent]').check();
        await page.locator('#contact-form button[type=submit]').click();
        await page.locator('#form-status[data-state=error]').waitFor();
        const count = prompts;
        await page.goto(host + '/about');
        assert.equal(prompts, count + 1);
        await page.goBack();
        await ready();
        await page.locator('#form-status[data-state=unconfirmed]').waitFor();
        await inspect(page, path + ' uncertain');
        assert(await page.locator('#contact-backup').isVisible());
        assert.equal(await language.inputValue(), 'Arabic');
        await page.route('https://quotzal.com/api/forms/original-insurance/contact', (r) => {
          const headers = {
            'access-control-allow-origin': host,
            'access-control-allow-methods': 'POST',
            'access-control-allow-headers': 'content-type',
          };
          if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
          return r.fulfill({
            headers,
            json: { success: true, reference: r.request().postDataJSON().id },
          });
        });
        await page.locator('#name').fill('Test Fixture');
        await page.locator('#email').fill('synthetic@example.invalid');
        await page.locator('#message').fill('Synthetic second note');
        await page.locator('[name=consent]').check();
        await page.locator('#contact-form button[type=submit]').click();
        await page.locator('#form-status[data-state=success]').waitFor();
        await topic.selectOption(proof);
        check(
          (await page.locator('#form-status').getAttribute('data-state')) === 'draft',
          'new proof after receipt',
        );
      }
      const fallback = await browser.newContext({
        javaScriptEnabled: false,
        serviceWorkers: 'block',
        viewport: { width, height: 690 },
      });
      await fallback.route('**/*', local);
      const off = await fallback.newPage();
      await off.goto(host + path);
      await off.locator('main a[href$="#request-documents"]').first().click();
      await off.locator('#contact-backup a[href^="tel:"]').waitFor();
      assert(await off.locator('#office-message a[href^="mailto:"]').isVisible());
      assert(await off.locator('#loss-route').isVisible());
      assert(await off.locator('#contact-form button[type=submit]').isHidden());
      await fallback.close();
      log('checked navigation, edits and no-JS');
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
assert.deepEqual(errors, []);
