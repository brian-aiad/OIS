import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const hubEnabled = () => process.env.OIS_HUB_ENABLED === 'true';
const opts = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};
function config() {
  const url = process.env.OIS_SUPABASE_URL;
  const key = process.env.OIS_SUPABASE_PUBLISHABLE_KEY;
  if (!hubEnabled() || !url || !key) throw new HubError(503, 'The employee hub is not configured.');
  return { url, key };
}
export function hubService() {
  const { url } = config();
  const key = process.env.OIS_SUPABASE_SECRET_KEY;
  if (!key) throw new HubError(503, 'The employee hub is unavailable. Please retry.');
  return createClient(url, key, opts);
}
class HubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const json = (value: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
function token(req: Request) {
  return req.headers
    .get('cookie')
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith('ois_hub_access='))
    ?.slice(15);
}
function cookie(req: Request, access = '') {
  return `ois_hub_access=${access}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${access ? 3600 : 0}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
}
async function authRequest(req: Request, path: string, body: unknown) {
  const { url, key } = config();
  const access = token(req);
  if (!access) throw new HubError(401, 'Sign in again.');
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new HubError(400, 'Authenticator verification failed. Check the code and try again.');
  return data;
}
export async function hubIdentity(req: Request) {
  const { url, key } = config();
  const access = token(req);
  if (!access) throw new HubError(401, 'Sign in to your employee account.');
  const client = createClient(url, key, {
    ...opts,
    global: { headers: { Authorization: `Bearer ${access}` } },
  });
  const { data, error } = await client.auth.getUser(access);
  if (error || !data.user) throw new HubError(401, 'Your session expired. Sign in again.');
  const profile = await client
    .from('hub_staff')
    .select('id,display_name,role')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profile.error || !profile.data)
    throw new HubError(403, 'Employee access is unavailable or has been revoked. Contact Aiman.');
  return { client, profile: profile.data, access };
}
export async function hubOwner(req: Request) {
  try {
    return (await hubIdentity(req)).profile.role === 'owner';
  } catch {
    return false;
  }
}
function checked<T>(result: { data: T; error: { code?: string; message: string } | null }): T {
  if (result.error)
    throw new HubError(
      result.error.code === '40001' ? 409 : result.error.code === '42501' ? 403 : 400,
      result.error.message,
    );
  return result.data;
}
export async function captureHubNotification(client: SupabaseClient, id: string) {
  const lead = checked(
    await client.from('hub_leads').select('id,request_id').eq('id', id).single(),
  );
  const outbox = checked(
    await client.from('hub_notifications').select('*').eq('lead_id', id).single(),
  );
  if (!lead || !outbox) throw new HubError(404, 'Inquiry not found.');
  if (outbox.state === 'sent') return;
  // Development delivery is deliberately a local sink. The outbox contains no underwriting answers.
  try {
    if (process.env.INTAKE_LOCAL_MODE !== 'true' || process.env.VERCEL)
      throw Error('Notification transport not enabled');
    if (process.env.OIS_HUB_TEST_MAIL_FAILURE === 'true') throw Error('Synthetic mail failure');
    const dir = resolve('.hub-local/mail');
    await mkdir(dir, { recursive: true });
    await writeFile(
      resolve(dir, `${id}.json`),
      JSON.stringify({
        subject: 'An OIS inquiry is ready',
        reference: lead.request_id,
        staffPath: '/admin',
        testOnly: true,
      }),
      { mode: 0o600 },
    );
    checked(
      await client
        .from('hub_notifications')
        .update({
          state: 'sent',
          attempts: outbox.attempts + 1,
          last_attempt_at: new Date().toISOString(),
          sent_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('lead_id', id),
    );
  } catch {
    checked(
      await client
        .from('hub_notifications')
        .update({
          state: 'failed',
          attempts: outbox.attempts + 1,
          last_attempt_at: new Date().toISOString(),
          last_error: 'Local notification capture failed. Owner can retry from Today.',
        })
        .eq('lead_id', id),
    );
  }
}
export async function handleHub(req: Request): Promise<Response> {
  try {
    config();
    const action = new URL(req.url).searchParams.get('action') || 'session';
    if (!['GET', 'POST'].includes(req.method)) return json({ error: 'Method not allowed' }, 405);
    if (req.method === 'POST' && req.headers.get('origin') !== new URL(req.url).origin)
      throw new HubError(403, 'Reload the page and try again.');
    let body: Record<string, unknown> = {};
    if (req.method === 'POST') {
      if (!req.headers.get('content-type')?.startsWith('application/json'))
        throw new HubError(415, 'Use JSON.');
      const reader = req.body?.getReader();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      if (!reader) throw new HubError(400, 'Missing request.');
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.byteLength;
        if (bytes > 16384) {
          await reader.cancel();
          throw new HubError(413, 'Request too large.');
        }
        chunks.push(part.value);
      }
      body = JSON.parse(Buffer.concat(chunks).toString());
      if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new HubError(400, 'Invalid request.');
    }
    if (action === 'login' && req.method === 'POST') {
      if (
        typeof body.email !== 'string' ||
        typeof body.password !== 'string' ||
        body.email.length > 254 ||
        body.password.length > 256
      )
        throw new HubError(400, 'Enter your email and password.');
      const { url, key } = config();
      const client = createClient(url, key, opts);
      const result = await client.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      if (result.error || !result.data.session)
        throw new HubError(401, 'Sign-in failed. Check your details and try again.');
      const responseHeaders = { 'Set-Cookie': cookie(req, result.data.session.access_token) };
      const factors =
        result.data.user.factors
          ?.filter((f) => f.status === 'verified')
          .map((f) => ({ id: f.id, name: f.friendly_name })) || [];
      return json({ ok: true, factors }, 200, responseHeaders);
    }
    if (action === 'logout' && req.method === 'POST') {
      const access = token(req);
      if (access) {
        const result = await hubService().auth.admin.signOut(access, 'local');
        if (result.error && ![401, 403, 404].includes(result.error.status || 0))
          throw new HubError(503, 'Sign out was not confirmed. Please retry.');
      }
      return json({ ok: true }, 200, { 'Set-Cookie': cookie(req) });
    }
    if (action === 'mfa-verify' && req.method === 'POST') {
      if (
        typeof body.factorId !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(body.factorId) ||
        typeof body.code !== 'string' ||
        !/^\d{6}$/.test(body.code)
      )
        throw new HubError(400, 'Enter a six-digit authenticator code.');
      const challenge = await authRequest(req, `factors/${body.factorId}/challenge`, {});
      const verified = await authRequest(req, `factors/${body.factorId}/verify`, {
        challenge_id: challenge.id,
        code: body.code,
      });
      return json({ ok: true }, 200, { 'Set-Cookie': cookie(req, verified.access_token) });
    }
    const { client, profile, access } = await hubIdentity(req);
    if (action === 'security' && req.method === 'GET') {
      const user = await client.auth.getUser(access);
      return json({
        factors:
          user.data.user?.factors
            ?.filter((f) => f.status === 'verified')
            .map((f) => ({ id: f.id, name: f.friendly_name })) || [],
        staff:
          profile.role === 'owner'
            ? checked(await client.from('hub_staff').select('id,display_name,active'))
            : [],
      });
    }
    if (action === 'mfa-enroll' && req.method === 'POST')
      return json(
        await authRequest(req, 'factors', {
          factor_type: 'totp',
          friendly_name: 'OIS employee authenticator',
          issuer: 'Original Insurance',
        }),
      );
    if (action === 'staff-access' && req.method === 'POST') {
      if (profile.role !== 'owner') throw new HubError(403, 'Owner access required.');
      checked(
        await client.rpc('hub_manage_staff', {
          employee: body.employeeId,
          enabled: body.enabled,
          revoke_sessions: true,
        }),
      );
      return json({ ok: true });
    }
    if (action === 'session' && req.method === 'GET') return json({ profile, synthetic: true });
    if (action === 'calendar' && req.method === 'GET') {
      if (profile.role !== 'owner') throw new HubError(403, 'Owner access required.');
      return json({
        schedule: checked(await client.from('hub_schedule').select('*').single()),
        exceptions: checked(await client.from('hub_calendar_exceptions').select('*').order('day')),
      });
    }
    if (action === 'calendar' && req.method === 'POST') {
      return json({
        version: checked(
          await client.rpc('hub_save_calendar', {
            expected_version: body.version,
            opens: body.opens,
            closes: body.closes,
            holidays: body.holidays,
            exceptions: body.exceptions,
          }),
        ),
      });
    }
    if (action === 'queue' && req.method === 'GET') {
      const [leads, staff, notifications] = await Promise.all([
        client.from('hub_leads').select('*').order('next_action_at'),
        client.from('hub_staff').select('id,display_name,role').eq('active', true),
        client.from('hub_notifications').select('lead_id,state,last_error').neq('state', 'sent'),
      ]);
      return json({
        leads: checked(leads),
        staff: checked(staff),
        notifications: checked(notifications),
      });
    }
    if (action === 'history' && req.method === 'GET')
      return json({
        activities: checked(
          await client
            .from('hub_activities')
            .select('*')
            .eq('lead_id', new URL(req.url).searchParams.get('id'))
            .order('occurred_at', { ascending: false }),
        ),
      });
    if (action === 'callback' && req.method === 'POST')
      return json({
        lead: checked(
          await client.rpc('hub_log_callback', {
            lead: body.id,
            expected_version: body.version,
            outcome: body.outcome,
            note: body.note,
            next_action: body.nextAction,
            next_at: body.nextAt,
            assigned_to: body.ownerId || null,
          }),
        ),
      });
    if (action === 'retry-notification' && req.method === 'POST') {
      if (profile.role !== 'owner')
        throw new HubError(403, 'Only Aiman can retry notification delivery.');
      if (typeof body.id !== 'string' || !/^[a-f0-9-]{36}$/.test(body.id))
        throw new HubError(400, 'Choose a valid inquiry.');
      await captureHubNotification(hubService(), body.id);
      return json({ ok: true });
    }
    throw new HubError(404, 'Not found.');
  } catch (error) {
    return json(
      {
        error:
          error instanceof HubError
            ? error.message
            : 'The employee service is unavailable. Your changes were not confirmed. Retry or sign in again.',
      },
      error instanceof HubError ? error.status : 503,
    );
  }
}
