import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer, loadEnv } from 'vite';
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
Object.assign(process.env, loadEnv('hub', process.cwd(), ''));
const base = 'http://127.0.0.1:3002';
const accounts = JSON.parse(await readFile('.hub-local/accounts.json', 'utf8'));
const admin = createClient(process.env.OIS_SUPABASE_URL, process.env.OIS_SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
assert.equal(process.env.OIS_SUPABASE_URL, 'https://dvchhzagogqqnwttxfxd.supabase.co');
const out = '../output/ois-hub';
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { coverages, toggle } = await vite.ssrLoadModule('/src/intake/schema.ts');
  const config = (await (await fetch(base + '/api/intake?action=config')).json()).config;
  const type = coverages.find((c) => c.id === 'auto');
  const answers = {};
  for (const section of type.sections) {
    const row = {};
    for (const field of section.fields) {
      if (!toggle(config, type.id, section, field).required) continue;
      row[field.id] =
        field.options?.[0] ||
        { email: 'synthetic@example.com', phone: '3105550100', zip: '90240', year: '2022' }[
          field.id
        ] ||
        'Synthetic test';
    }
    answers[section.id] = [row];
  }
  answers.contact[0] = {
    ...answers.contact[0],
    name: 'Jordan Example · synthetic',
    email: 'jordan@example.com',
    phone: '3105550100',
    language: 'Spanish',
    method: 'Phone call',
  };
  answers.vehicles = [
    { year: '2022', make: 'Toyota', model: 'Camry', driver: '0' },
    { year: '2023', make: 'Toyota', model: 'RAV4', driver: '0' },
  ];
  const payload = {
    id: crypto.randomUUID(),
    type: 'auto',
    version: config.version,
    answers,
    consent: true,
    context: { source: '/auto-insurance-downey-ca' },
  };
  const submit = () =>
    fetch(base + '/api/intake?action=submit', {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  const accepted = await submit();
  assert.equal(accepted.status, 200, await accepted.text());
  const retry = await submit();
  assert.equal(retry.status, 200, await retry.text());
  const stored = await admin.from('hub_leads').select('*').eq('request_id', payload.id);
  assert.ifError(stored.error);
  assert.equal(stored.data.length, 1);
  const lead = stored.data[0];
  assert.equal(lead.first_attempt_at, null);
  assert.ok(lead.owner_id);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(base + '/admin');
  await page.getByLabel('Email', { exact: true }).fill(accounts[0].email);
  await page.getByLabel('Password', { exact: true }).fill(accounts[0].password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
  const calendarBefore = await (await ctx.request.get(base + '/api/hub?action=calendar')).json();
  await page.getByRole('button', { name: 'Business calendar', exact: true }).click();
  await page.getByLabel('Office opens').waitFor();
  await page.getByRole('button', { name: 'Add date exception', exact: true }).click();
  await page.getByLabel('Date', { exact: true }).last().fill('2027-01-09');
  await page.getByLabel('Closed all day').last().uncheck();
  await page.getByLabel('Opens', { exact: true }).last().fill('12:00');
  await page.getByLabel('Closes', { exact: true }).last().fill('13:00');
  await page.getByLabel('Reason', { exact: true }).last().fill('Synthetic test opening');
  try {
    const ca = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    assert.deepEqual(
      ca.violations.map((v) => v.id),
      [],
      'Calendar accessibility',
    );
    await page.getByRole('button', { name: 'Save calendar', exact: true }).click();
    await page.getByRole('heading', { name: 'Calendar saved', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    const calendarNow = await (await ctx.request.get(base + '/api/hub?action=calendar')).json();
    assert.equal(calendarNow.schedule.version, calendarBefore.schedule.version + 1);
    assert.ok(calendarNow.exceptions.some((x) => x.day === '2027-01-09' && x.closed === false));
    const staleCalendar = await ctx.request.post(base + '/api/hub?action=calendar', {
      headers: { Origin: base },
      data: {
        version: calendarBefore.schedule.version,
        opens: '10:00',
        closes: '17:30',
        holidays: [],
        exceptions: [],
      },
    });
    assert.equal(staleCalendar.status(), 409);
  } finally {
    const current = await (await ctx.request.get(base + '/api/hub?action=calendar')).json();
    const restored = await ctx.request.post(base + '/api/hub?action=calendar', {
      headers: { Origin: base },
      data: {
        version: current.schedule.version,
        opens: calendarBefore.schedule.open_time,
        closes: calendarBefore.schedule.close_time,
        holidays: calendarBefore.schedule.holidays,
        exceptions: calendarBefore.exceptions,
      },
    });
    assert.equal(restored.status(), 200, 'Restore test calendar');
  }
  await page.screenshot({ path: out + '/today-desktop.png', fullPage: true });
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  assert.deepEqual(
    axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
    [],
    'Today accessibility',
  );
  await page.locator(`[data-open="${lead.id}"]`).click();
  await page.getByRole('heading', { name: answers.contact[0].name, exact: true }).waitFor();
  await page.getByLabel('Assigned employee').selectOption({ label: 'Saida (test)' });
  await page.locator('select[name=outcome]').selectOption('Left message');
  await page.getByLabel('What happened?').fill('Synthetic callback: left a message.');
  await page.getByLabel('Next action', { exact: true }).fill('Follow up on the two vehicles');
  await page.getByLabel('Follow-up date and time (Pacific)').fill('2026-12-10T11:00');
  await page.getByRole('button', { name: 'Save outcome', exact: true }).click();
  await page
    .getByText('Outcome saved. The next action is on the work list.', { exact: true })
    .waitFor();
  const saved = (await admin.from('hub_leads').select('*').eq('id', lead.id).single()).data;
  assert.ok(saved.first_attempt_at);
  assert.equal(saved.first_contact_at, null);
  assert.equal(saved.version, 2);
  assert.equal(saved.next_action_at, '2026-12-10T19:00:00+00:00');
  const stale = await ctx.request.post(base + '/api/hub?action=callback', {
    headers: { Origin: base },
    data: {
      id: lead.id,
      version: 1,
      outcome: 'Reached',
      note: 'stale',
      nextAction: 'Retry',
      nextAt: '2026-12-11T19:00:00Z',
      ownerId: saved.owner_id,
    },
  });
  assert.equal(stale.status(), 409, await stale.text());
  const concurrent = await Promise.all(
    [1, 2].map((n) =>
      ctx.request.post(base + '/api/hub?action=callback', {
        headers: { Origin: base },
        data: {
          id: lead.id,
          version: 2,
          outcome: 'Assigned',
          note: 'Synthetic concurrent edit ' + n,
          nextAction: 'Follow up',
          nextAt: '2026-12-11T19:00:00Z',
          ownerId: saved.owner_id,
        },
      }),
    ),
  );
  assert.deepEqual(
    concurrent.map((r) => r.status()).sort(),
    [200, 409],
    'Exactly one concurrent edit succeeds',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: out + '/callback-mobile.png', fullPage: true });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    'No mobile horizontal overflow',
  );
  const detailAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  assert.deepEqual(
    detailAxe.violations.map((v) => v.id),
    [],
    'Callback accessibility',
  );
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(accounts[1].email);
  await page.getByLabel('Password', { exact: true }).fill(accounts[1].password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('heading', { name: 'Today', exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Quote form settings' }).count(), 0);
  const staffQueue = await ctx.request.get(base + '/api/hub?action=queue');
  assert.equal(staffQueue.status(), 200);
  assert.ok((await staffQueue.json()).leads.some((l) => l.id === lead.id));
  const settings = await ctx.request.get(base + '/api/intake?action=session');
  assert.equal((await settings.json()).authenticated, false);
  assert.equal((await ctx.request.get(base + '/api/hub?action=calendar')).status(), 403);
  const direct = createClient(
    process.env.OIS_SUPABASE_URL,
    process.env.OIS_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false } },
  );
  const session = await direct.auth.signInWithPassword(accounts[1]);
  assert.ifError(session.error);
  const roleEscalation = await direct
    .from('hub_staff')
    .update({ role: 'owner' })
    .eq('id', session.data.user.id);
  assert.ok(roleEscalation.error, 'RLS/browser credentials cannot promote staff');
  await direct.auth.signOut();
  const revoked = await direct.from('hub_leads').select('*');
  assert.ok(revoked.error || revoked.data.length === 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: hosted quote persistence/retry; two employees; callback assignment/outcome/next action; stale-edit conflict; staff owner denial; desktop/mobile axe; no page errors.',
  );
  console.log('Synthetic demonstration inquiry retained:', lead.id);
} finally {
  await browser.close();
  await vite.close();
}
