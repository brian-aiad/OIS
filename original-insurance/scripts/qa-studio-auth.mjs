import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
export async function signInStudio(context, page, base) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Local tests only');
  const state = await (await context.request.get(base + '/api/intake?action=session')).json();
  if (state.hub) {
    const account = JSON.parse(readFileSync('.hub-local/accounts.json', 'utf8')).find(
      (a) => a.name === 'aiman',
    );
    const response = await context.request.post(base + '/api/hub?action=login', {
      data: { email: account.email, password: account.password },
      headers: { Origin: base },
    });
    assert.equal(response.status(), 200, 'Synthetic owner signs in');
    await page.goto(base + '/admin/form-studio');
  } else {
    await page.goto(base + '/admin/form-studio');
    await page
      .getByLabel('Admin password')
      .fill(readFileSync('.intake-local-password', 'utf8').trim());
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  }
  await page.getByRole('heading', { name: 'Quote form settings' }).waitFor();
  return state.hub;
}
