import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

// Start the local Astro server separately. All submissions are intercepted.
const base = process.env.CONTACT_QA_BASE || 'http://127.0.0.1:3217';
assert.match(base, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/);
const endpoint = 'https://quotzal.com/api/forms/original-insurance/contact';

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [path, width] of [
      ['/contact', 320],
      ['/es/contacto', 390],
      ['/contact', 768],
      ['/es', 1440],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height: 850 },
        reducedMotion: 'reduce',
      });
      let release;
      let mode = 'failure';
      const ids = [];
      let observed;
      const firstRequest = new Promise((resolve) => {
        observed = resolve;
      });
      await page.route(endpoint, async (route) => {
        const { id } = route.request().postDataJSON();
        ids.push(id);
        if (mode === 'failure') {
          await new Promise((resolve) => {
            release = resolve;
            observed();
          });
          await route.abort('internetdisconnected');
        } else {
          await route.fulfill({ json: { success: true, reference: id } });
        }
      });
      await page.goto(base + path);
      const form = page.locator('#contact-form');
      const button = form.locator('button[type=submit]');
      const status = page.locator('#form-status');
      const submit = () => form.evaluate((element) => element.requestSubmit());
      const guarded = () =>
        page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
      await form.locator('#name').fill('Synthetic QA');
      await form.locator('#email').fill('qa@example.invalid');
      await form.locator('#topic').selectOption('General question');
      await form.locator('#message').fill('Synthetic message, intercepted before transmission.');
      await form.locator('[name=consent]').check();
      assert.equal(await guarded(), true);
      await button.focus();
      const initial = await button.boundingBox();
      await submit();
      await status.locator('xpath=self::*[@data-state="pending"]').waitFor();
      await firstRequest;
      assert.equal(await button.getAttribute('aria-disabled'), 'true');
      assert.equal(await button.evaluate((element) => element === document.activeElement), true);
      assert.equal(await button.boundingBox().then((box) => box.width), initial.width);
      assert.equal(await form.locator('#message').isDisabled(), true);
      await submit();
      assert.equal(ids.length, 1);
      assert.ok(release, 'Mock submission reached the route');
      release();
      await page.locator('#form-status[data-state=error]').waitFor();
      assert.match(await form.locator('#message').inputValue(), /Synthetic message/);
      assert.equal(await form.locator('#message').isEnabled(), true);
      assert.equal(await button.getAttribute('aria-disabled'), null);
      assert.equal(await guarded(), true);
      assert.equal(await button.evaluate((element) => element === document.activeElement), true);
      const retryLabel = await button.innerText();
      const originalMessage = await form.locator('#message').inputValue();
      await form.locator('#message').fill('Updated synthetic message.');
      assert.notEqual(await button.innerText(), retryLabel);
      await form.locator('#message').fill(originalMessage);
      assert.equal(await button.innerText(), retryLabel);
      mode = 'success';
      await submit();
      await page.locator('#form-status[data-state=success]').waitFor();
      assert.equal(ids.length, 2);
      assert.equal(ids[0], ids[1]);
      assert.equal(await form.locator('#message').inputValue(), '');
      assert.equal(await guarded(), false);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2),
        true,
      );
      await page.close();
      console.log(`${engine.name()} ${path} ${width}px passed`);
    }
  } finally {
    await browser.close();
  }
}
