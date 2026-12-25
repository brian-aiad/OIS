import { chromium, webkit } from 'playwright';
import { resolve, sep, extname } from 'node:path';
import { strict as assert } from 'node:assert';

const root = resolve('dist');
const origin = 'http://127.0.0.1:3002';
const failed = [];
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: 640 },
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      page.setDefaultTimeout(4000);
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        const file = resolve(root, '.' + url.pathname, extname(url.pathname) ? '' : 'index.html');
        if (
          url.origin !== origin ||
          !file.startsWith(root + sep) ||
          route.request().method() !== 'GET'
        )
          return route.abort();
        return route.fulfill({ path: file });
      });
      for (const es of [false, true]) {
        const key = [engine.name(), width, es ? 'es' : 'en'].join('-');
        const check = (name, valid) => {
          if (!valid) failed.push(key + ' ' + name);
        };
        const shot = async (name) => {
          if (process.env.OIS_EVIDENCE && width === 320 && engine === chromium)
            await page.screenshot({
              path: resolve(process.env.OIS_EVIDENCE, key + '-' + name + '.png'),
            });
        };
        for (const route of es
          ? [
              '/es/seguro-de-vivienda-downey',
              '/es/auto-comercial-downey',
              '/es/seguro-de-auto-downey',
            ]
          : [
              '/home-insurance-downey-ca',
              '/commercial-auto-insurance-downey',
              '/auto-insurance-downey-ca',
            ]) {
          await page.goto(origin + route);
          const deck = page.locator('.guide-choices .coverage-deck');
          await deck.scrollIntoViewIfNeeded();
          const gap = await deck.evaluate(async (el) => {
            await document.fonts.ready;
            return (
              el.getBoundingClientRect().top -
              el.previousElementSibling.getBoundingClientRect().bottom
            );
          });
          check('guide spacing ' + route + ' ' + gap, gap >= 15);
        }
        await page.goto(origin + (es ? '/es' : '/'));
        const cafe = page.locator('#coverage-panel-business img');
        check(
          'cafe photo description',
          (await cafe.getAttribute('alt')).includes(es ? 'tazas' : 'cups'),
        );
        if (!es) {
          for (const [path, phrase] of [
            ['/about', 'in the California Department'],
            ['/business-insurance-downey', 'See our certificate of insurance guide'],
          ]) {
            await page.goto(origin + path);
            check(
              'inline link spacing ' + path,
              (await page.locator('main').textContent()).replace(/\s+/g, ' ').includes(phrase),
            );
          }
          await page.goto(origin + '/');
        }
        const policy = page.locator('.home-hero-start a[href$="#policy-tasks"]');
        await shot('home');
        check('existing policy shortcut', (await policy.count()) === 1);
        if (await policy.count()) {
          await policy.click();
          await page.waitForURL('**#policy-tasks');
          check('policy destination', await page.locator('#policy-tasks').isVisible());
        }
        if (width === 320) {
          await page.goto(origin + (es ? '/es/contacto' : '/contact'));
          await page.evaluate(() => {
            document.documentElement.style.fontSize = '200%';
          });
          await page.evaluate(() => document.fonts.ready.then(() => true));
          check(
            'enlarged contact',
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          );
          await shot('contact-large');
        }
        await page.goto(
          origin + (es ? '/es/servicios/pagos-del-seguro-de-auto' : '/services/auto-payments'),
        );
        const example = await page.locator('.guide-example li').last().innerText();
        const amounts = example.match(/\d+/g)?.map(Number) ?? [];
        const [start, installment, fee, total, upfront, difference] = amounts;
        check(
          'payment comparison',
          amounts.length === 6 &&
            start + 5 * (installment + fee) === total &&
            total - upfront === difference,
        );
        await page.goto(
          origin + (es ? '/es/servicios/seguro-de-vida-entera' : '/services/whole-life'),
        );
        check(
          'separate guaranteed and dividend examples',
          (await page.locator('.guide-example li strong').count()) === 2,
        );
        await page.goto(origin + (es ? '/es/preguntas' : '/faq'));
        const faq = page.locator('#faq-search');
        await faq.fill(es ? 'restablecer licencia' : 'DMV reinstatement');
        const filing = page.locator('#sr22-filing');
        check('filing found', await filing.isVisible());
        if (await filing.isVisible()) {
          await faq.press('ArrowDown');
          for (let i = 0; i < 5 && !(await filing.locator('summary:focus').count()); i++)
            await page.keyboard.press('ArrowDown');
          check('filing keyboard', !!(await filing.locator('summary:focus').count()));
          await page.keyboard.press('Enter');
          await filing.locator('a[href="#sr22-filing"]').click();
          await page.reload();
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
              ),
          );
          const box = await filing.locator('summary').boundingBox();
          check(
            'filing within viewport ' + box?.y,
            box && box.y >= 68 && box.y + box.height <= 570,
          );
          check('filing reload', await filing.locator('.faq-answer').isVisible());
          const alt = await page.locator('.language-switch').first().getAttribute('href');
          check('filing bilingual', alt.endsWith('#sr22-filing'));
        }
        await shot('faq');
        await page.goto(origin + (es ? '/es/servicios' : '/services'));
        const field = page.locator('.guide-finder input');
        const terms = es
          ? {
              'camioneta de trabajo': 'seguro-de-auto-comercial',
              comprobante: 'comprobante-de-seguro',
              póliza: 'revision-de-poliza',
              poliza: 'revision-de-poliza',
              'auto para mi hijo': 'seguro-de-auto',
              'necesito comprobante hoy': 'comprobante-de-seguro',
            }
          : {
              'work van': 'commercial',
              'truck for work': 'commercial',
              'used car': 'used-car',
              'SR 22': 'sr22',
              renters: 'renters',
              'car for my son': 'auto',
              'I need proof today': 'proof',
            };
        for (const [query, slug] of Object.entries(terms)) {
          await field.fill(query);
          const href = await page
            .locator('[data-keywords]:visible')
            .first()
            .getAttribute('href', { timeout: 300 })
            .catch(() => null);
          check(query + ' => ' + href, href?.endsWith('/' + slug));
        }
        await shot('finder');
        await field.press('Escape');
        check('clear', (await field.inputValue()) === '');
        await page.goto(origin + (es ? '/es/blog' : '/blog'));
        await page.locator('[data-filter="auto"]').click();
        const switcher = page.locator('.journal a[lang]').first();
        const dest = await switcher.getAttribute('href');
        await page.goto(new URL(dest, origin).href);
        check(
          'blog language',
          (await page.locator('[data-filter="auto"]').getAttribute('aria-pressed')) === 'true',
        );
        await page
          .locator('[data-filter="auto"]')
          .evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await shot('blog');
        for (const [city, en, spanish] of [
          ['bellflower', 'roommates', 'compañeros'],
          ['montebello', 'child care', 'cuidado infantil'],
          ['south-gate', 'catering', 'comida'],
        ]) {
          await page.goto(origin + (es ? '/es/seguros/' : '/insurance/') + city);
          const topic = es ? spanish : en;
          const meta = await page.locator('meta[name="description"]').getAttribute('content');
          const lead = (await page.locator('main').innerText()).slice(0, 360);
          check(
            city + ' example preview',
            [meta, lead].every((t) => t.toLowerCase().includes(topic)),
          );
        }
        for (const path of es
          ? ['/es/servicios/comprobante-de-seguro', '/es/servicios/certificado-de-seguro']
          : ['/services/proof', '/services/certificates']) {
          await page.goto(origin + path);
          if (path.endsWith('/proof') || path.endsWith('/comprobante-de-seguro')) {
            const text = (await page.locator('main').innerText()).toLowerCase();
            const terms = es
              ? ['titular', 'quien solicita', 'fecha límite', 'inicio solicitado']
              : ['policyholder', 'requesting proof', 'deadline', 'requested start'];
            for (const term of terms) check('proof checklist ' + term, text.includes(term));
          }
          await page.locator('#overview .actions .button').click();
          await page.waitForURL(origin + (es ? '/es/contacto' : '/contact') + '#*');
          check(
            path,
            (await page.locator('#topic').inputValue()) === 'Proof of insurance or documents',
          );
          await page.locator('#topic').evaluate((el) => el.scrollIntoView({ block: 'center' }));
          await shot('proof');
          await page.selectOption('#topic', 'Billing question');
          check('correctable', (await page.locator('#topic').inputValue()) === 'Billing question');
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
assert.deepEqual(failed, []);
console.log('Bilingual customer paths passed in both engines at 320 and 1440');
