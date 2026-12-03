import assert from 'node:assert/strict';
import { randomBytes, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { createServer, loadEnv } from 'vite';
Object.assign(process.env, loadEnv('hub', process.cwd(), ''));
const url = process.env.OIS_SUPABASE_URL,
  key = process.env.OIS_SUPABASE_PUBLISHABLE_KEY;
assert.equal(url, 'https://dvchhzagogqqnwttxfxd.supabase.co');
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.OIS_SUPABASE_SECRET_KEY, opts);
const browserClient = createClient(url, key, opts);
const ownerClient = createClient(url, key, opts);
const accounts = JSON.parse(await readFile('.hub-local/accounts.json', 'utf8'));
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
let userId, factorId;
const originals = { ...process.env };
try {
  const { handleHub } = await vite.ssrLoadModule('/src/server/hub.ts');
  const { handleIntake } = await vite.ssrLoadModule('/src/server/intake.ts');
  const { defaults, coverages, toggle } = await vite.ssrLoadModule('/src/intake/schema.ts');
  const email = `security-${randomBytes(7).toString('hex')}@example.com`,
    password = randomBytes(24).toString('base64url');
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { synthetic: true },
  });
  assert.ifError(created.error);
  userId = created.data.user.id;
  assert.ifError(
    (
      await admin
        .from('hub_staff')
        .insert({ id: userId, display_name: 'Synthetic security test', role: 'staff' })
    ).error,
  );
  const signed = await browserClient.auth.signInWithPassword({ email, password });
  assert.ifError(signed.error);
  const access = signed.data.session.access_token;
  let cookie = 'ois_hub_access=' + access;
  const call = (action, body, origin = 'http://127.0.0.1:3002') =>
    handleHub(
      new Request('http://127.0.0.1:3002/api/hub?action=' + action, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { cookie, origin, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  assert.equal((await call('queue')).status, 200);
  assert.equal((await call('callback', {}, 'https://evil.example')).status, 403, 'CSRF blocked');
  const noRole = await browserClient.from('hub_staff').update({ role: 'owner' }).eq('id', userId);
  assert.ok(noRole.error, 'Staff cannot edit roles');
  assert.equal((await call('staff-access', { employeeId: userId, enabled: true })).status, 403);
  const enrolled = await call('mfa-enroll', {});
  assert.equal(enrolled.status, 200, await enrolled.clone().text());
  const factor = await enrolled.json();
  factorId = factor.id;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of factor.totp.secret.replace(/=/g, '')) {
    bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  }
  const secret = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac('sha1', secret).update(counter).digest();
  const offset = digest[19] & 15;
  const code = String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
  const verified = await call('mfa-verify', { factorId, code });
  assert.equal(verified.status, 200, await verified.clone().text());
  const upgraded = verified.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('queue')).status, 403, 'Old AAL1 cookie denied after enrollment');
  const aal1Rows = await browserClient.from('hub_leads').select('id');
  assert.ifError(aal1Rows.error);
  assert.equal(aal1Rows.data.length, 0, 'RLS denies AAL1 directly');
  cookie = upgraded;
  assert.equal((await call('queue')).status, 200, 'Verified AAL2 accepted');
  assert.ifError((await ownerClient.auth.signInWithPassword(accounts[0])).error);
  assert.ifError(
    (
      await ownerClient.rpc('hub_manage_staff', {
        employee: userId,
        enabled: false,
        revoke_sessions: true,
      })
    ).error,
  );
  assert.equal(
    (await call('queue')).status,
    403,
    'Open session denied immediately after offboarding',
  );
  assert.ifError(
    (
      await ownerClient.rpc('hub_manage_staff', {
        employee: userId,
        enabled: true,
        revoke_sessions: false,
      })
    ).error,
  );
  assert.equal(
    (await call('queue')).status,
    403,
    'Restoring access does not resurrect revoked session',
  );
  await admin.auth.admin.mfa.deleteFactor({ userId, id: factorId });
  factorId = null;
  const recovered = await admin.auth.admin.generateLink({ type: 'recovery', email });
  assert.ifError(recovered.error);
  const recoveryClient = createClient(url, key, opts);
  const recovery = await recoveryClient.auth.verifyOtp({
    token_hash: recovered.data.properties.hashed_token,
    type: 'recovery',
  });
  assert.ifError(recovery.error);
  const recoveredPassword = randomBytes(24).toString('base64url');
  assert.ifError((await recoveryClient.auth.updateUser({ password: recoveredPassword })).error);
  await recoveryClient.auth.signOut();
  const newSession = await browserClient.auth.signInWithPassword({
    email,
    password: recoveredPassword,
  });
  assert.ifError(newSession.error);
  cookie = 'ois_hub_access=' + newSession.data.session.access_token;
  assert.equal((await call('queue')).status, 200, 'Supported recovery permits fresh sign-in');
  assert.equal((await call('logout', {})).status, 200);
  assert.ok(
    [401, 403].includes((await call('queue')).status),
    'Copied cookie denied after sign-out',
  );
  const formConfig =
    (
      await (
        await handleIntake(new Request('http://127.0.0.1:3002/api/intake?action=config'))
      ).json()
    ).config || defaults();
  const type = coverages.find((c) => c.id === 'home');
  const answers = {};
  for (const section of type.sections) {
    const row = {};
    for (const field of section.fields) {
      if (toggle(formConfig, type.id, section, field).required)
        row[field.id] =
          field.options?.[0] ||
          { email: 'outage@example.com', phone: '3105550100', zip: '90240' }[field.id] ||
          'Synthetic outage';
    }
    answers[section.id] = [row];
  }
  const payload = {
    id: crypto.randomUUID(),
    type: 'home',
    version: formConfig.version,
    answers,
    consent: true,
  };
  const submit = () =>
    handleIntake(
      new Request('http://127.0.0.1:3002/api/intake?action=submit', {
        method: 'POST',
        headers: { origin: 'http://127.0.0.1:3002', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
  process.env.OIS_HUB_TEST_MAIL_FAILURE = 'true';
  let result = await submit();
  assert.equal(result.status, 200, await result.clone().text());
  const retained = await admin.from('hub_leads').select('id').eq('request_id', payload.id).single();
  assert.ifError(retained.error);
  const notice = await admin
    .from('hub_notifications')
    .select('state')
    .eq('lead_id', retained.data.id)
    .single();
  assert.equal(notice.data.state, 'failed');
  delete process.env.OIS_HUB_TEST_MAIL_FAILURE;
  const { captureHubNotification } = await vite.ssrLoadModule('/src/server/hub.ts');
  await captureHubNotification(admin, retained.data.id);
  assert.equal(
    (await admin.from('hub_notifications').select('state').eq('lead_id', retained.data.id).single())
      .data.state,
    'sent',
  );
  process.env.OIS_SUPABASE_URL = 'http://127.0.0.1:1';
  payload.id = crypto.randomUUID();
  result = await submit();
  assert.equal(result.status, 503, 'Database failure never returns success');
  process.env.OIS_SUPABASE_URL = url;
  process.env.INTAKE_LOCAL_MODE = 'false';
  result = await handleIntake(
    new Request('https://originalinsurance.net/api/intake?action=submit', {
      method: 'POST',
      headers: { origin: 'https://originalinsurance.net', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
  assert.equal(
    result.status,
    503,
    'Development transport cannot silently accept production submissions',
  );
  assert.equal(
    (await admin.from('hub_leads').select('id').eq('request_id', payload.id)).data.length,
    0,
  );
  console.log(
    'PASS: CSRF; role denial; MFA enrollment/AAL1 denial/AAL2 access; offboarding and stale session revocation; supported recovery; logout; failed notice retains lead and retries; database outage fails closed.',
  );
} finally {
  Object.assign(process.env, originals);
  delete process.env.OIS_HUB_TEST_MAIL_FAILURE;
  if (userId) {
    await admin.from('hub_staff').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId);
  }
  await ownerClient.auth.signOut();
  await vite.close();
}
