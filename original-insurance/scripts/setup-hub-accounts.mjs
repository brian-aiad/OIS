import { loadEnv } from 'vite';
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
Object.assign(process.env, loadEnv('hub', process.cwd(), ''));
const url = process.env.OIS_SUPABASE_URL;
if (url !== 'https://dvchhzagogqqnwttxfxd.supabase.co')
  throw Error('Only the dedicated OIS development project is allowed.');
const admin = createClient(url, process.env.OIS_SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
await mkdir('.hub-local', { recursive: true });
let accounts;
try {
  accounts = JSON.parse(await readFile('.hub-local/accounts.json', 'utf8'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
  accounts = ['aiman', 'saida'].map((name) => ({
    name,
    email: `${name}.demo@example.com`,
    password: randomBytes(24).toString('base64url'),
  }));
  await writeFile('.hub-local/accounts.json', JSON.stringify(accounts, null, 2), {
    mode: 0o600,
    flag: 'wx',
  });
}
const existing = await admin.auth.admin.listUsers();
if (existing.error) throw existing.error;
for (const account of accounts) {
  let user = existing.data.users.find((u) => u.email === account.email);
  if (!user) {
    const result = await admin.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { synthetic: true },
    });
    if (result.error) throw result.error;
    user = result.data.user;
  }
  const role = account.name === 'aiman' ? 'owner' : 'staff';
  const { error } = await admin
    .from('hub_staff')
    .upsert(
      {
        id: user.id,
        display_name: account.name === 'aiman' ? 'Aiman (test)' : 'Saida (test)',
        role,
      },
      { onConflict: 'id' },
    );
  if (error) throw error;
  console.log(`${account.name}: individual synthetic ${role} account ready`);
}
console.log(
  'Credentials stay in ignored .hub-local/accounts.json. No invitation or external email sent.',
);
