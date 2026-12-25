import { chromium, webkit } from 'playwright';
import { existsSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
const host = 'https://originalinsurance.net',
  root = resolve('dist');
const errors = [];
// Full Chromium supports actual back-forward caching with interception still enabled.
const cache = process.argv.includes('--cache');
for (const engine of cache ? [chromium] : [chromium, webkit]) {
  const browser = await engine.launch(
    cache
      ? {
          channel: 'chromium',
          ignoreDefaultArgs: ['--disable-back-forward-cache'],
          args: ['--enable-features=BackForwardCache'],
        }
      : engine === chromium
        ? { ignoreDefaultArgs: ['--disable-back-forward-cache'] }
        : {},
  );
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
    ctx.setDefaultTimeout(20000);
    const loads = [],
      posts = [],
      handoffs = [];
    let outcome = 'lost',
      pause,
      delayModule,
      delayTag;
    await ctx.route('**/*', async (r) => {
      const req = r.request(),
        url = new URL(req.url()),
        path = url.pathname;
      if (url.href === 'https://quotzal.com/api/forms/original-insurance/contact') {
        const headers = {
          'access-control-allow-origin': host,
          'access-control-allow-methods': 'POST',
          'access-control-allow-headers': 'content-type',
        };
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
        if (req.method() === 'POST') {
          const id = req.postDataJSON().id;
          posts.push(id);
          const mode = outcome;
          if (mode === 'held') {
            pause.reached();
            await pause.wait;
          }
          return r
            .fulfill({
              headers,
              json: { success: true, reference: mode === 'ok' ? id : 'unknown' },
            })
            .catch(() => {});
        }
      }
      if (url.origin === 'https://quotzal.com' && path === '/f/original-insurance') {
        handoffs.push(url);
        return r.fulfill({ contentType: 'text/html', body: '<h1>Local handoff</h1>' });
      }
      if (url.hostname === 'www.googletagmanager.com' || path.startsWith('/_vercel/')) {
        loads.push(path);
        if (delayTag && url.hostname === 'www.googletagmanager.com') {
          delayTag.reached();
          await delayTag.wait;
        }
        return r
          .fulfill({ contentType: 'application/javascript', body: '/* inert local substitute */' })
          .catch(() => {});
      }
      if (delayModule && path.includes('vercel-measurement.')) {
        delayModule.reached();
        await delayModule.wait;
      }
      const file = resolve(root, '.' + path, extname(path) ? '' : 'index.html');
      if (
        url.origin !== host ||
        req.method() !== 'GET' ||
        !file.startsWith(root + sep) ||
        !existsSync(file)
      )
        return r.abort();
      return r
        .fulfill({ path: file, headers: cache ? { 'cache-control': 'private, max-age=60' } : {} })
        .catch(() => {});
    });
    await ctx.addInitScript(() => {
      window.shows = [];
      window.actions = [];
      addEventListener('pageshow', (e) => window.shows.push(e.persisted));
      addEventListener('ois:conversion', (e) => window.actions.push(e.detail.name));
      addEventListener(
        'click',
        (e) => {
          if (e.target.closest('a[href^="tel:"],a[href^="mailto:"]')) e.preventDefault();
        },
        true,
      );
    });
    const log = (...s) => console.log(engine.name(), ...s);
    const check = (ok, label) => {
      if (!ok) errors.push(engine.name() + ' ' + label);
    };
    const gate = () => {
      const a = Promise.withResolvers(),
        b = Promise.withResolvers();
      return { reached: a.resolve, ready: a.promise, wait: b.promise, release: b.resolve };
    };
    const office = await ctx.newPage(),
      privacy = await ctx.newPage(),
      other = await ctx.newPage();
    const enableCache = async (p) => {
      if (!cache) return;
      const session = await ctx.newCDPSession(p);
      session.on('Page.backForwardCacheNotUsed', (e) =>
        log(
          'cache miss',
          e.notRestoredExplanations.map((x) => x.reason),
        ),
      );
      await session.send('Page.enable');
      await session.send('Network.setCacheDisabled', { cacheDisabled: false });
    };
    await enableCache(other);
    const go = (p, path) => p.goto(host + path);
    const mode = (p) => p.locator('html').getAttribute('data-measurement');
    const toggle = async () => {
      await Promise.all([
        privacy.waitForEvent('load'),
        privacy.locator('[data-privacy-change]').click(),
      ]);
    };
    const probe = async (page) =>
      page.evaluate(() => {
        const callbacks = [window.vaq, window.siq].map(
          (q) => q?.find((x) => x[0] === 'beforeSend')?.[1],
        );
        const n = window.dataLayer?.length || 0,
          count = window.actions.length;
        document.querySelector('a[href^="tel:"]').click();
        return {
          mode: document.documentElement.dataset.measurement,
          queue: window.dataLayer?.length || 0,
          added: (window.dataLayer?.length || 0) - n,
          local: window.actions.length - count,
          late: callbacks.map((fn) =>
            fn ? fn({ url: 'https://example.invalid/?private=1' })?.url || null : 'missing',
          ),
          shows: window.shows,
        };
      });
    await go(privacy, '/es/privacidad');
    await go(other, '/privacy');
    await go(office, '/contact');
    await office.locator('#message').fill('local draft only');
    await office.waitForFunction(() => window.vaq?.length && window.siq?.length);
    const yes = await probe(office);
    log('control', yes);
    assert(yes.added > 0 && yes.local > 0 && yes.late.every((url) => url === host + '/contact'));
    await toggle();
    const no = await probe(office);
    log('declined', no, await other.locator('[data-privacy-change]').innerText());
    check(
      no.added === 0 && no.queue === 0 && no.mode === 'off' && no.late.every((v) => v === null),
      'decline and delayed callbacks',
    );
    check(
      (await mode(other)) === 'off' &&
        /Allow analytics/.test(await other.locator('[data-privacy-change]').innerText()),
      'stale peer UI',
    );
    assert.equal(await office.locator('#message').inputValue(), 'local draft only');
    await office.locator('#message').fill('');
    await go(other, '/about');
    await toggle();
    await other.goBack({ waitUntil: 'commit' });
    await other.waitForFunction(
      () =>
        location.pathname === '/privacy' &&
        window.shows?.length &&
        document.readyState === 'complete',
    );
    if (cache) await other.waitForFunction(() => window.shows.includes(true));
    log('history', await other.evaluate(() => window.shows));
    check(
      (await mode(other)) === 'on' &&
        /Turn off analytics/.test(await other.locator('[data-privacy-change]').innerText()),
      'restored choice',
    );
    assert.equal((await probe(office)).added, 0);
    await office.reload();
    await office.waitForFunction(() => window.vaq?.length);
    assert((await probe(office)).added > 0);
    await other.locator('[data-privacy-change]').click();
    await privacy.waitForFunction(() => document.documentElement.dataset.measurement === 'off');
    assert.match(await privacy.locator('[data-privacy-change]').innerText(), /Permitir/);
    assert.equal((await probe(office)).added, 0);
    await toggle();
    await office.reload();
    await office.waitForFunction(() => window.vaq?.length);
    // Same-document storage changes do not fire a storage event here.
    await office.evaluate(() => {
      localStorage.setItem('ois-measurement', 'off');
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    const simulated = await probe(office);
    assert.equal(simulated.mode, 'off');
    assert.equal(simulated.added, 0);
    log('synthetic persisted pageshow only', simulated.shows);
    await privacy.waitForFunction(() => document.documentElement.dataset.measurement === 'off');
    await toggle();
    await office.reload();
    await office.waitForFunction(() => window.vaq?.length);
    for (const flag of ['globalPrivacyControl', 'doNotTrack', 'localStorage']) {
      await office.evaluate((f) => {
        Object.defineProperty(f === 'localStorage' ? window : navigator, f, {
          configurable: true,
          get() {
            if (f === 'localStorage') throw Error('blocked');
            return f === 'doNotTrack' ? '1' : true;
          },
        });
        window.dispatchEvent(new Event('focus'));
      }, flag);
      const stopped = await probe(office);
      check(stopped.added === 0 && stopped.late.every((v) => v === null), flag);
      await office.reload();
      await office.waitForFunction(() => window.vaq?.length);
    }
    for (const k of ['module', 'tag']) {
      const hold = gate();
      if (k === 'module') delayModule = hold;
      else delayTag = hold;
      const slow = await ctx.newPage();
      const nav = slow.goto(host + '/contact', { waitUntil: 'domcontentloaded' });
      await Promise.race([
        hold.ready,
        new Promise((_, reject) => setTimeout(() => reject(Error('no ' + k)), 20000)),
      ]);
      await nav;
      delayModule = delayTag = null;
      await toggle();
      const start = loads.length;
      hold.release();
      await slow.waitForLoadState('load');
      await slow.waitForTimeout(250);
      const state = await probe(slow);
      log(k, state, loads.slice(start));
      check(
        !state.queue && !state.added && state.mode === 'off' && !loads.slice(start).length,
        k + ' slow startup',
      );
      await slow.close();
      await toggle();
    }
    for (const path of ['/contact', '/es/contacto', '/es']) {
      const p = await ctx.newPage();
      await enableCache(p);
      let leave = true,
        dialogs = 0;
      const stayed = Promise.withResolvers();
      p.on('dialog', async (d) => {
        dialogs++;
        if (leave) await d.accept();
        else {
          await d.dismiss();
          stayed.resolve();
        }
      });
      await go(p, path);
      const form = p.locator('#contact-form[data-ready]'),
        msg = form.locator('#message'),
        submit = form.locator('button[type=submit]');
      const state = (s) => p.locator('#form-status[data-state=' + s + ']').waitFor();
      const sent = () =>
        p.evaluate(() => window.actions.filter((a) => a === 'contact_submit').length);
      const fill = async () => {
        await form.locator('#name').fill('Synthetic Test');
        await form.locator('#email').fill('test@example.invalid');
        await form.locator('#topic').selectOption('Billing question');
        await msg.fill('Synthetic message only');
        await form.locator('[name=consent]').check();
      };
      const shows = () => p.evaluate(() => window.shows);
      const cycle = async () => {
        await go(p, '/about');
        await p.goBack({ waitUntil: 'commit' });
        await form.waitFor();
        await p.waitForFunction(() => window.shows?.length && document.readyState === 'complete');
        await p.goForward({ waitUntil: 'commit' });
        await p.waitForFunction(
          () =>
            location.pathname === '/about' &&
            window.shows?.length &&
            document.readyState === 'complete',
        );
        await p.goBack({ waitUntil: 'commit' });
        await form.waitFor();
        await p.waitForFunction(() => window.shows?.length && document.readyState === 'complete');
      };
      await fill();
      const start = posts.length;
      outcome = 'held';
      pause = gate();
      await submit.click();
      await state('pending');
      await Promise.race([
        pause.ready,
        new Promise((_, rej) => setTimeout(() => rej(Error('no post')), 3500)),
      ]);
      await form.evaluate((f) => f.requestSubmit());
      await go(p, '/about');
      pause.release();
      await p.goBack({ waitUntil: 'commit' });
      await form.waitFor();
      await msg.waitFor();
      await p.waitForFunction(() => !document.querySelector('#message').disabled);
      log(
        path,
        'pending back',
        await shows(),
        dialogs,
        (await msg.inputValue()) !== '',
        await p.locator('#form-status').getAttribute('data-state'),
      );
      assert.equal(posts.length, start + 1);
      assert.equal(await sent(), 0);
      if (!(await shows()).includes(true)) {
        await state('unconfirmed');
        assert(await p.locator('#contact-backup').isVisible());
        assert.deepEqual(await p.evaluate(() => history.state), { oisUnconfirmed: true });
      }
      await fill();
      outcome = 'lost';
      await submit.click();
      await state('error');
      const lost = posts.at(-1);
      await p.evaluate(() => (location.hash = 'contact-form'));
      await p.goBack({ waitUntil: 'commit' });
      await p.goForward({ waitUntil: 'commit' });
      await submit.click();
      await state('error');
      assert.equal(posts.at(-1), lost);
      assert.equal(await sent(), 0);
      await msg.fill('Synthetic correction');
      leave = false;
      await Promise.all([p.waitForEvent('dialog'), p.evaluate(() => location.assign('/about'))]);
      await stayed.promise;
      assert.equal(await msg.inputValue(), 'Synthetic correction');
      leave = true;
      outcome = 'ok';
      await submit.focus();
      await p.keyboard.press('Enter');
      await state('success');
      assert(!(await p.evaluate(() => history.state?.oisUnconfirmed)));
      assert.equal(await msg.inputValue(), '');
      assert(await p.locator('#contact-backup').isHidden());
      assert.notEqual(posts.at(-1), lost);
      assert.equal(await sent(), 1);
      // A cached document retains its one original event. A new document starts empty.
      await p.evaluate(() => {
        window.qaAcknowledged = true;
      });
      const noReplay = async () =>
        assert.equal(await sent(), await p.evaluate(() => (window.qaAcknowledged ? 1 : 0)));

      assert.equal(posts.length, start + 4);
      await cycle();
      await noReplay();
      log(path, 'confirmed back', await shows(), dialogs, await sent());
      assert.equal(await msg.inputValue(), '');
      assert.equal(posts.length, start + 4);
      assert(!(await p.evaluate(() => history.state?.oisUnconfirmed)));
      await msg.fill('Synthetic second draft');
      assert.notEqual(await p.locator('#form-status').getAttribute('data-state'), 'success');
      await msg.fill('');
      await fill();
      outcome = 'lost';
      await submit.click();
      await state('error');
      await cycle();
      assert.equal(posts.length, start + 5);
      await noReplay();
      if (!(await shows()).includes(true)) await state('unconfirmed');
      await msg.fill('Corrected after lost receipt');
      await cycle();
      assert.equal(posts.length, start + 5);
      await noReplay();
      if (!(await shows()).includes(true)) await state('unconfirmed');
      log(
        path,
        'lost and edited returns',
        await shows(),
        (await msg.inputValue()) === 'Corrected after lost receipt',
      );
      await p.close();
    }
    const city = await ctx.newPage();
    await enableCache(city);
    await city.addInitScript(() =>
      document.addEventListener(
        'DOMContentLoaded',
        () => (document.documentElement.dataset.directQuotes = 'enabled'),
      ),
    );
    await go(city, '/es/seguros/anaheim');
    const auto = city.locator('main a[href^="/quote?type=auto&city=anaheim"]').first();
    await ctx.setOffline(true);
    await auto.click();
    const retry = city.locator('#quote-recovery:not([hidden]) [data-quote-retry]');
    await retry.waitFor();
    assert.equal(handoffs.length, 0);
    await ctx.setOffline(false);
    await city.waitForFunction(() =>
      document.querySelector('[data-quote-retry]').hasAttribute('href'),
    );
    assert(!(await city.evaluate(() => window.actions.some((x) => x.endsWith('_submit')))));
    await retry.click();
    await city.locator('h1').filter({ hasText: 'Local handoff' }).waitFor();
    await city.goBack({ waitUntil: 'commit' });
    await auto.waitFor();
    await city.waitForFunction(() => window.shows?.length && document.readyState === 'complete');
    assert(await retry.isHidden());
    log(
      'quote back',
      await city.evaluate(() => window.shows),
      handoffs.map((x) => x.search),
    );
    assert.equal(handoffs.length, 1);
    for (const [k, v] of Object.entries({ type: 'auto', lang: 'es', city: 'anaheim' }))
      assert.equal(handoffs[0].searchParams.get(k), v);
    await city.goForward({ waitUntil: 'commit' });
    await city.locator('h1').filter({ hasText: 'Local handoff' }).waitFor();
    await city.goBack({ waitUntil: 'commit' });
    await auto.waitFor();
    await city.waitForFunction(() => window.shows?.length && document.readyState === 'complete');
    assert(await retry.isHidden());
    assert(!(await city.evaluate(() => window.actions.some((x) => x.endsWith('_submit')))));

    await go(city, '/es/servicios/seguro-de-auto?city=anaheim');
    const product = city.locator('main a[href^="/quote?type=auto"]').first();
    await product.click();
    await city.locator('h1').filter({ hasText: 'Local handoff' }).waitFor();
    assert.equal(handoffs.at(-1).searchParams.get('type'), 'auto');
    assert.equal(handoffs.at(-1).searchParams.get('city'), 'anaheim');
    assert.equal(handoffs.at(-1).searchParams.get('lang'), 'es');
    await city.goBack({ waitUntil: 'commit' });
    await product.waitFor();
    log('product and city', handoffs.at(-1).search);
    await ctx.close();
  } finally {
    await browser.close();
  }
}
assert.deepEqual(errors, []);
