import { chromium, webkit } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve('dist'),
  origin = 'https://originalinsurance.net';
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [390, 1366])
      for (const es of [false, true]) {
        const page = await browser.newPage({
          viewport: { width, height: 740 },
          reducedMotion: 'reduce',
          serviceWorkers: 'block',
          forcedColors: engine === chromium && width === 1366 ? 'active' : 'none',
        });
        page.setDefaultTimeout(3500);
        const ids = [];
        await page.route('**/*', (r) => {
          const req = r.request(),
            u = new URL(req.url()),
            file = resolve(root, '.' + u.pathname, extname(u.pathname) ? '' : 'index.html');
          if (u.href === 'https://quotzal.com/api/forms/original-insurance/contact') {
            const headers = {
              'access-control-allow-origin': origin,
              'access-control-allow-methods': 'POST',
              'access-control-allow-headers': 'content-type',
            };
            if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
            if (req.method() === 'POST') {
              ids.push(req.postDataJSON().id);
              return r.fulfill({
                headers,
                json: { success: true, reference: ids.length === 1 ? 'mismatch' : ids[0] },
              });
            }
          }
          return u.origin === origin &&
            req.method() === 'GET' &&
            file.startsWith(root + sep) &&
            existsSync(file)
            ? r.fulfill({ path: file })
            : r.abort();
        });
        await page.addInitScript((linkTabs) => {
          Object.defineProperty(navigator, 'clipboard', {
            value: {
              writeText: async () => {
                throw Error('denied');
              },
            },
          });
          document.addEventListener('DOMContentLoaded', () => {
            document.documentElement.dataset.directQuotes = 'enabled';
            // Windows Playwright WebKit skips plain links even with Alt+Tab. Simulate link tabbing in this fixture only.
            if (linkTabs)
              document.querySelectorAll('a[href]:not([tabindex])').forEach((a) => (a.tabIndex = 0));
          });
        }, engine === webkit);
        const key = (k) => page.keyboard.press(k);
        const has = (s) => page.evaluate((s) => document.activeElement.matches(s), s);
        async function tab(s) {
          for (let i = 0; i < 110; i++) {
            if (await has(s)) {
              await page.evaluate(
                () =>
                  new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
                  ),
              );
              const accessible = await page.evaluate(() => {
                const el = document.activeElement,
                  b = el.getBoundingClientRect();
                return [0.2, 0.5, 0.8].some((v) =>
                  el.contains(document.elementFromPoint(b.x + b.width * v, b.y + b.height / 2)),
                );
              });
              assert(accessible, 'covered ' + s);
              return;
            }
            await key('Tab');
          }
          throw Error('cannot reach ' + s);
        }
        const go = async (a, b) => {
          await page.goto(origin + (es ? b : a));
          await page.evaluate(() => document.fonts.ready.then(() => true));
        };
        const wait = (s) => page.locator(s).first().waitFor();
        const home = () => go('/', '/es');
        const journeys = {
          async drawer() {
            await home();
            await tab('.menu-toggle');
            await key('Space');
            await wait('#mobile-nav');
            await key('Shift+Tab');
            assert(await has('#mobile-nav, #mobile-nav *'));
            await key('Tab');
            assert(await has('#mobile-nav *'));
            await key('Escape');
            await page.waitForFunction(() => document.activeElement.matches('.menu-toggle'));
          },
          async reviews() {
            await home();
            await tab('[data-review-next]');
            const before = await page.locator('[data-review-count]').innerText();
            await key('Space');
            assert.notEqual(await page.locator('[data-review-count]').innerText(), before);
            await key('Shift+Tab');
            assert(await has('[data-review-prev]'));
            await key('Enter');
          },
          async directory() {
            await go('/services', '/es/servicios');
            await tab('main input');
            await page.keyboard.type('SR-22');
            await key('Control+a');
            await key('Backspace');
            await tab('.topic-list a');
            await key('Enter');
            await page.waitForFunction(() => !!location.hash);
            await page.goBack();
            assert(!new URL(page.url()).hash);
          },
          async faq() {
            await go('/faq', '/es/preguntas');
            await tab('#faq-search');
            await page.keyboard.type(es ? 'restablecer licencia' : 'DMV reinstatement');
            await wait('#sr22-filing');
            for (let i = 0; i < 6 && !(await has('#sr22-filing summary')); i++)
              await key('ArrowDown');
            assert(await has('#sr22-filing summary'));
            await key('Enter');
            await tab('a[href="#sr22-filing"]');
            await key('Enter');
            await page.waitForURL('**/#sr22-filing'.replace('/#', '#'));
            await page.reload();
            await wait('#sr22-filing[open]');
          },
          async guide() {
            await go('/services/auto', '/es/servicios/seguro-de-auto');
            await tab('.ready-list input');
            await key('Space');
            assert(await has(':checked'));
            await tab('.call-notes summary');
            await key('Enter');
            await wait('.call-notes[open]');
            await key('Space');
            assert(!(await has('[open] summary')));
          },
          async address() {
            await go('/locations', '/es/ubicacion');
            await tab('[data-copy-address]');
            await key('Enter');
            await page.waitForFunction(
              () => document.querySelector('#copy-status').textContent.trim().length > 0,
            );
            assert(await page.locator('#copy-status[data-copy-state=manual]').count());
            await tab('main a[href*="google"]');
          },
          async privacy() {
            await go('/privacy', '/es/privacidad');
            await tab('[data-privacy-change]');
            const mode = await page.locator('html').getAttribute('data-measurement');
            // Storage updates the existing page before the preference reload finishes.
            await Promise.all([page.waitForEvent('load'), key('Space')]);
            await page.waitForFunction(
              (m) => document.documentElement.dataset.measurement !== m,
              mode,
            );
            await tab('[data-privacy-change]');
            await Promise.all([page.waitForEvent('load'), key('Enter')]);
            assert.equal(await page.locator('html').getAttribute('data-measurement'), mode);
          },
          async office() {
            await go('/contact', '/es/contacto');
            await tab('#name');
            await key('Enter');
            assert(await has('#name'));
            await page.keyboard.type('Synthetic Test');
            await tab('#email');
            await page.keyboard.type('fixture@example.invalid');
            await tab('#topic');
            await key('ArrowDown');
            await tab('#message');
            await page.keyboard.type('Synthetic office test only');
            await tab('#sensitive-note a');
            const notice = await page.locator('#sensitive-note a').boundingBox();
            const arrow = await page.locator('#sensitive-note a svg').boundingBox();
            assert(
              notice.height >= 44 &&
                Math.abs(arrow.y + arrow.height / 2 - notice.y - notice.height / 2) < 1,
            );
            await tab('[name=consent]');
            await key('Space');
            await tab('#contact-form button[type=submit]');
            await key('Enter');
            await wait('#form-status[data-state=error]');
            await tab('#contact-form button[type=submit]');
            await key('Enter');
            await wait('#form-status[data-state=success]');
            assert(ids[0] && ids.length === 2 && ids[0] === ids[1]);
          },
          async quote() {
            await home();
            await tab('a[data-quote]');
            await page.context().setOffline(true);
            await key('Enter');
            await wait('#quote-recovery');
            await key('Escape');
            await page.locator('#quote-recovery').waitFor({ state: 'hidden' });
            assert(await has('a[data-quote]'));
          },
        };
        for (const [name, run] of Object.entries(journeys)) {
          if (name === 'drawer' && width > 600) continue;
          try {
            await run();
            console.log(engine.name(), width, es, name, 'OK');
          } catch (e) {
            console.log(
              engine.name(),
              width,
              es,
              name,
              e.message.slice(0, 140),
              await page
                .evaluate(() => document.activeElement.outerHTML.slice(0, 90))
                .catch(() => ''),
            );
            process.exitCode = 1;
          }
        }
        await page.close();
      }
  } finally {
    await browser.close();
  }
}
