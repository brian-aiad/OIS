import logo from '../assets/logo-badge.webp?url';
import { escape as e } from '../intake/ui';
import { coverages } from '../intake/schema';
import { calendarDialog } from './calendar';
type Staff = { id: string; display_name: string; role: string };
type Lead = {
  id: string;
  contact_name: string;
  email: string | null;
  phone: string | null;
  product: string;
  preferred_language: string | null;
  preferred_method: string | null;
  preferred_time: string | null;
  owner_id: string | null;
  stage: string;
  arrived_at: string;
  callback_due_at: string;
  first_attempt_at: string | null;
  first_contact_at: string | null;
  next_action: string;
  next_action_at: string;
  version: number;
  source: string;
};
type Activity = {
  id: string;
  kind: string;
  note: string;
  occurred_at: string;
  actor_id: string | null;
  next_action: string | null;
  next_action_at: string | null;
};
const root = document.querySelector<HTMLElement>('#hub-root')!;
let profile: Staff,
  leads: Lead[] = [],
  staff: Staff[] = [],
  history: Activity[] = [];
let notices: { lead_id: string; state: string }[] = [];
let selected = '',
  filter = 'Everyone',
  product = 'all',
  query = '',
  feedback = '',
  failure = false;
const fmt = (v: string | null) =>
  v
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(v))
    : 'Not yet';
const owner = (id: string | null) => staff.find((s) => s.id === id)?.display_name || 'Unassigned';
const products: Record<string, string> = Object.fromEntries(coverages.map((c) => [c.id, c.label]));
class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function api(action: string, body?: unknown) {
  const r = await fetch('/api/hub?action=' + action, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw new ApiError(r.status, data.error || 'Request failed');
  return data;
}
const brand = `<a class="hub-brand" href="/"><img src="${logo}" width="40" height="40" alt=""/><span>Original Insurance<small>Employee workspace</small></span></a>`;
function login(message = '') {
  root.innerHTML = `<header class="login-header">${brand}<a href="/">Back to website</a></header><main id="main" class="login-layout"><section><h1>Your next action.<br/>One place.</h1><p>Inquiries, callbacks and follow-ups for the whole agency.</p><p class="muted">Development workspace · synthetic records only</p></section><form class="login-card"><h2>Employee sign in</h2><p>Use your individual account.</p><label>Email<input name="email" type="email" autocomplete="username" required maxlength="254"/></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="256"/></label><p role="alert" class="error" ${message ? '' : 'hidden'}>${e(message)}</p><button class="primary">Sign in</button><p class="muted">Invitation-only access. Contact Aiman if you need an account.</p><a href="/admin/form-studio">Quote form studio</a></form></main>`;
  root.querySelector('form')!.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const b = form.querySelector('button')!;
    b.disabled = true;
    try {
      const signedIn = await api('login', {
        email: data.get('email'),
        password: data.get('password'),
      });
      if (signedIn.factors?.length) {
        b.disabled = false;
        verifyMfa(signedIn.factors[0].id);
        return;
      }
      await init();
    } catch (err) {
      const alert = form.querySelector<HTMLElement>('[role=alert]')!;
      alert.hidden = false;
      alert.textContent = (err as Error).message;
      b.disabled = false;
    }
  });
}
function verifyMfa(factorId: string, secret?: string) {
  const dialog = document.createElement('dialog');
  dialog.className = 'security-dialog';
  dialog.innerHTML = `<form><h2>${secret ? 'Set up your authenticator' : 'Verify your sign-in'}</h2>${secret ? `<p>Add this setup key to your authenticator, then enter its current code.</p><code class="mfa-secret">${e(secret)}</code>` : '<p>Enter the code from your OIS authenticator.</p>'}<label>Authenticator code<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required/></label><p role="alert" hidden></p><button class="primary">Verify code</button><button type="button" data-cancel>Cancel</button></form>`;
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('[data-cancel]')!.addEventListener('click', () => dialog.remove());
  dialog.querySelector('form')!.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget as HTMLFormElement;
    try {
      await api('mfa-verify', { factorId, code: new FormData(form).get('code') });
      dialog.remove();
      await init();
    } catch (err) {
      const alert = form.querySelector<HTMLElement>('[role=alert]')!;
      alert.hidden = false;
      alert.textContent = (err as Error).message;
    }
  });
}
async function security() {
  try {
    const data = await api('security');
    const dialog = document.createElement('dialog');
    dialog.className = 'security-dialog';
    dialog.innerHTML = `<h2>Account security</h2><p>${data.factors.length ? 'Authenticator enabled. Each new sign-in requires a code.' : 'Add an authenticator to protect your employee account.'}</p>${data.factors.length ? '' : '<button id="enroll">Set up authenticator</button>'}${
      profile.role === 'owner'
        ? `<h3>Employee access</h3>${data.staff
            .filter((s: Staff) => s.id !== profile.id)
            .map(
              (s: Staff & { active: boolean }) =>
                `<p>${e(s.display_name)} · ${s.active ? 'Active' : 'Disabled'} <button data-staff="${s.id}" data-enabled="${!s.active}">${s.active ? 'Disable and revoke sessions' : 'Restore access'}</button></p>`,
            )
            .join('')}`
        : ''
    }<p class="muted">For lost-account recovery, contact the owner. Recovery changes require a verified identity.</p><p role="alert" hidden></p><button data-close>Close</button>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.remove());
    dialog.querySelector('#enroll')?.addEventListener('click', async () => {
      try {
        const factor = await api('mfa-enroll', {});
        dialog.remove();
        verifyMfa(factor.id, factor.totp.secret);
      } catch (err) {
        const alert = dialog.querySelector<HTMLElement>('[role=alert]')!;
        alert.hidden = false;
        alert.textContent = (err as Error).message;
      }
    });
    dialog.querySelectorAll<HTMLElement>('[data-staff]').forEach((b) =>
      b.addEventListener('click', async () => {
        b.setAttribute('disabled', '');
        try {
          await api('staff-access', {
            employeeId: b.dataset.staff,
            enabled: b.dataset.enabled === 'true',
          });
          dialog.remove();
          await security();
        } catch (err) {
          const alert = dialog.querySelector<HTMLElement>('[role=alert]')!;
          alert.hidden = false;
          alert.textContent = (err as Error).message;
          b.removeAttribute('disabled');
        }
      }),
    );
  } catch (err) {
    feedback = (err as Error).message;
    failure = true;
    render();
  }
}
const isOpen = (l: Lead) => !['Bound', 'Closed'].includes(l.stage);
function filtered() {
  return leads.filter(
    (l) =>
      (product === 'all' || l.product === product) &&
      `${l.contact_name} ${l.email || ''} ${l.phone || ''}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === 'Everyone' ||
        (filter === 'Mine' && l.owner_id === profile.id) ||
        (filter === 'Unassigned' && !l.owner_id) ||
        (filter === 'Overdue' && isOpen(l) && Date.parse(l.next_action_at) < Date.now()) ||
        (filter === 'Weekend / Spanish' &&
          (l.preferred_language === 'Spanish' || owner(l.owner_id).startsWith('Saida')))),
  );
}
function rows() {
  return (
    filtered()
      .map(
        (l) =>
          `<button class="work-row ${selected === l.id ? 'selected' : ''}" data-open="${l.id}" aria-pressed="${selected === l.id}"><span><strong>${e(l.contact_name)}</strong><small>${e(products[l.product] || l.product)} · ${e(l.preferred_language || 'Language not specified')}</small></span><span>${e(!isOpen(l) ? l.stage : !l.first_attempt_at ? 'Needs first human response' : l.next_action)}<small>${e(l.stage)} · ${e(owner(l.owner_id))}</small></span><span class="${isOpen(l) && Date.parse(l.next_action_at) < Date.now() ? 'overdue' : ''}">${isOpen(l) && Date.parse(l.next_action_at) < Date.now() ? 'Overdue · ' : ''}${e(fmt(l.next_action_at))}<small>Pacific time</small></span><span aria-hidden="true">→</span></button>`,
      )
      .join('') ||
    `<div class="empty"><h3>${leads.length ? 'No matching work' : 'Your queue is clear'}</h3><p>${leads.length ? 'Try another filter or search.' : 'New website inquiries appear here with an owner and callback deadline.'}</p><a href="/quote?type=auto">Open the quote form</a></div>`
  );
}
function detail() {
  const l = leads.find((x) => x.id === selected);
  if (!l)
    return '<div class="empty"><h2>Make the next move</h2><p>Select an inquiry to call, record an outcome and set the next action.</p><p class="muted">An automatic receipt is not a human response.</p></div>';
  return `<section class="record"><button id="close-record">← Back to work list</button><h2 id="record-title" tabindex="-1">${e(l.contact_name)}</h2><p>${e(products[l.product] || l.product)} · ${e(l.stage)}</p>${l.phone ? `<a class="primary" href="tel:${e(l.phone.replace(/[^+\d]/g, ''))}">Call ${e(l.phone)}</a>` : ''}<dl>${[
    ['Email', l.email || 'Not supplied'],
    [
      'Contact preference',
      `${l.preferred_method || 'Not specified'} · ${l.preferred_time || 'Not specified'}`,
    ],
    ['Received', fmt(l.arrived_at)],
    ['First attempt due', fmt(l.callback_due_at)],
    ['First human attempt', fmt(l.first_attempt_at)],
    ['First two-way contact', fmt(l.first_contact_at)],
  ]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`)
    .join(
      '',
    )}</dl><form id="callback"><h3>Log outcome & next action</h3><input type="hidden" name="version" value="${l.version}"/><label>Assigned employee<select name="ownerId"><option value="">Unassigned</option>${staff.map((s) => `<option value="${s.id}" ${s.id === l.owner_id ? 'selected' : ''}>${e(s.display_name)}</option>`).join('')}</select></label><label>Outcome<select name="outcome">${['Reached', 'Left message', 'Wrong number', 'Customer requested later contact', 'Closed', 'Assigned'].map((o) => `<option>${o}</option>`).join('')}</select></label><label>What happened?<textarea name="note" required maxlength="2000" rows="3"></textarea></label><label>Next action<input name="nextAction" required maxlength="300"/></label><label>Follow-up date and time (Pacific)<input name="nextAt" type="datetime-local" required/></label><p class="muted">Closing requires a reason in “What happened?” and clears the task.</p><button class="primary">Save outcome</button></form><section class="history"><h3>Activity history</h3>${history.map((a) => `<article><strong>${e(a.kind)}</strong><small>${e(fmt(a.occurred_at))} · ${e(owner(a.actor_id))}</small><p>${e(a.note)}</p>${a.next_action ? `<p class="muted">Next: ${e(a.next_action)} · ${e(fmt(a.next_action_at))}</p>` : ''}</article>`).join('') || '<p>No activity loaded.</p>'}</section></section>`;
}
function pacificISO(value: string) {
  const wall = new Date(value + 'Z');
  let instant = wall.getTime();
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .format(new Date(instant))
      .replace(' ', 'T');
    instant += wall.getTime() - new Date(parts + 'Z').getTime();
  }
  return new Date(instant).toISOString();
}
function render() {
  root.innerHTML = `<div class="hub-shell"><aside class="sidebar">${brand}<nav aria-label="Employee navigation"><a href="/admin" aria-current="page">Today ↗</a><a href="/quote">Open quote form</a>${profile.role === 'owner' ? '<a href="/admin/form-studio">Quote form settings</a>' : ''}</nav><div class="person"><strong>${e(profile.display_name)}</strong><small>${profile.role === 'owner' ? 'Agency owner' : 'Agency staff'}</small><button id="signout">Sign out</button></div></aside><main id="main" class="main"><header class="topbar"><span>Original Insurance Services</span><span>Development · test records</span></header><div class="heading"><div><h1>Today</h1><p>One business hour to the first human callback. All times Pacific.</p></div><button id="refresh">Refresh work</button></div><p id="feedback" role="${failure ? 'alert' : 'status'}" class="feedback ${failure ? 'error' : ''}" ${feedback ? '' : 'hidden'}>${e(feedback)}</p>${notices.length ? `<section class="warning"><strong>${notices.length} notifications need attention.</strong><p>The inquiries are saved. Aiman owns notification recovery.</p>${profile.role === 'owner' ? notices.map((n) => `<button data-retry="${n.lead_id}">Retry notice for ${e(leads.find((l) => l.id === n.lead_id)?.contact_name || 'inquiry')}</button>`).join('') : ''}</section>` : ''}<div class="filters"><label>Search inquiries<input id="search" type="search" value="${e(query)}" placeholder="Name, email or phone"/></label><label>Product<select id="product"><option value="all">All products</option>${Object.entries(
    products,
  )
    .map(
      ([id, name]) => `<option value="${id}" ${id === product ? 'selected' : ''}>${name}</option>`,
    )
    .join(
      '',
    )}</select></label></div><div class="views" aria-label="Work filters">${['Everyone', 'Mine', 'Unassigned', 'Overdue', 'Weekend / Spanish'].map((v) => `<button data-filter="${v}" aria-pressed="${v === filter}">${v}</button>`).join('')}</div><div class="workspace ${selected ? 'has-selection' : ''}"><section class="work-list" aria-label="Agency work list"><div class="list-heading"><h2>Leads & callbacks</h2><span id="result-count">${filtered().length} inquiries</span></div><div id="work-rows">${rows()}</div></section><aside class="detail" aria-label="Inquiry details">${detail()}</aside></div></main></div>`;
  root.querySelector('#signout')!.addEventListener('click', async () => {
    try {
      await api('logout', {});
      login();
    } catch (err) {
      feedback = (err as Error).message;
      failure = true;
      render();
    }
  });
  root.querySelector('#refresh')!.addEventListener('click', () => void refresh());
  const securityButton = document.createElement('button');
  securityButton.textContent = 'Account security';
  securityButton.addEventListener('click', () => void security());
  root.querySelector('.person')!.prepend(securityButton);
  if (profile.role === 'owner') {
    const calendarButton = document.createElement('button');
    calendarButton.textContent = 'Business calendar';
    calendarButton.addEventListener('click', () => void calendarDialog(api));
    root.querySelector('.person')!.prepend(calendarButton);
  }
  root.querySelector('#search')!.addEventListener('input', (ev) => {
    query = (ev.target as HTMLInputElement).value;
    renderRows();
  });
  root.querySelector('#product')!.addEventListener('change', (ev) => {
    product = (ev.target as HTMLSelectElement).value;
    renderRows();
  });
  root.querySelectorAll<HTMLElement>('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.filter!;
      render();
    }),
  );
  bindRows();
  root.querySelector('#close-record')?.addEventListener('click', () => {
    const id = selected;
    selected = '';
    history = [];
    render();
    root.querySelector<HTMLElement>(`[data-open="${id}"]`)?.focus();
  });
  root.querySelectorAll<HTMLElement>('[data-retry]').forEach((b) =>
    b.addEventListener('click', async () => {
      b.setAttribute('disabled', '');
      try {
        await api('retry-notification', { id: b.dataset.retry });
        await refresh();
      } catch (err) {
        feedback = (err as Error).message;
        failure = true;
        render();
      }
    }),
  );
  const form = root.querySelector<HTMLFormElement>('#callback');
  form?.querySelector('[name=outcome]')?.addEventListener('change', (ev) => {
    const closed = (ev.target as HTMLSelectElement).value === 'Closed';
    for (const name of ['nextAction', 'nextAt']) {
      const input = form.querySelector<HTMLInputElement>(`[name=${name}]`)!;
      input.required = !closed;
      input.disabled = closed;
    }
  });
  form?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = new FormData(form);
    const b = form.querySelector('button')!;
    b.disabled = true;
    b.textContent = 'Saving…';
    try {
      await api('callback', {
        id: selected,
        version: Number(data.get('version')),
        ownerId: data.get('ownerId'),
        outcome: data.get('outcome'),
        note: data.get('note'),
        nextAction: data.get('nextAction') || '',
        nextAt: data.get('nextAt') ? pacificISO(String(data.get('nextAt'))) : null,
      });
      feedback = 'Outcome saved. The next action is on the work list.';
      failure = false;
      await refresh();
    } catch (err) {
      feedback = (err as Error).message;
      failure = true;
      const msg = root.querySelector<HTMLElement>('#feedback')!;
      msg.hidden = false;
      msg.classList.add('error');
      msg.setAttribute('role', 'alert');
      msg.textContent = feedback;
      b.disabled = false;
      b.textContent = 'Save outcome';
    }
  });
}
function renderRows() {
  root.querySelector('#work-rows')!.innerHTML = rows();
  root.querySelector('#result-count')!.textContent = `${filtered().length} inquiries`;
  bindRows();
}
function bindRows() {
  root.querySelectorAll<HTMLElement>('[data-open]').forEach((b) =>
    b.addEventListener('click', async () => {
      selected = b.dataset.open!;
      history = [];
      b.setAttribute('disabled', '');
      try {
        history = (await api('history&id=' + selected)).activities;
        render();
        root.querySelector<HTMLElement>('#record-title')?.focus();
      } catch (err) {
        feedback = (err as Error).message;
        failure = true;
        render();
      }
    }),
  );
}
async function refresh() {
  try {
    const data = await api('queue');
    leads = data.leads;
    staff = data.staff;
    notices = data.notifications;
    if (selected) history = (await api('history&id=' + selected)).activities;
    render();
  } catch (err) {
    if (err instanceof ApiError && [401, 403].includes(err.status)) {
      login(err.message);
      return;
    }
    feedback = (err as Error).message;
    failure = true;
    render();
  }
}
async function init() {
  try {
    profile = (await api('session')).profile;
    await refresh();
  } catch (err) {
    login((err as Error).message);
  }
}
void init();
