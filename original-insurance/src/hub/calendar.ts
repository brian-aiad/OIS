import { escape as e } from '../intake/ui';
type Exception = {
  day: string;
  closed: boolean;
  open_time: string | null;
  close_time: string | null;
  note: string;
};
type Calendar = {
  schedule: { version: number; open_time: string; close_time: string; holidays: string[] };
  exceptions: Exception[];
};
export async function calendarDialog(api: (action: string, body?: unknown) => Promise<Calendar>) {
  const dialog = document.createElement('dialog');
  dialog.className = 'security-dialog calendar-dialog';
  dialog.innerHTML =
    '<h2>Business calendar</h2><p role="status">Loading…</p><button data-close>Close</button>';
  document.body.append(dialog);
  dialog.showModal();
  dialog.addEventListener('close', () => dialog.remove());
  dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
  try {
    const data = await api('calendar');
    const row = (x: Exception) =>
      `<fieldset class="exception"><legend>Date exception</legend><label>Date<input name="day" type="date" required value="${e(x.day)}"/></label><label><input name="closed" type="checkbox" ${x.closed ? 'checked' : ''}/> Closed all day</label><label>Opens<input name="open_time" type="time" value="${e(x.open_time?.slice(0, 5) || '10:00')}"/></label><label>Closes<input name="close_time" type="time" value="${e(x.close_time?.slice(0, 5) || '17:30')}"/></label><label>Reason<input name="note" required maxlength="200" value="${e(x.note)}"/></label><button type="button" data-remove>Remove exception</button></fieldset>`;
    dialog.innerHTML = `<form><h2>Business calendar</h2><p>Monday–Friday · Pacific time. Changes apply to new inquiries. Existing deadlines stay in history.</p><label>Office opens<input name="opens" type="time" required value="${e(data.schedule.open_time.slice(0, 5))}"/></label><label>Office closes<input name="closes" type="time" required value="${e(data.schedule.close_time.slice(0, 5))}"/></label><label>Holiday dates, one per line<textarea name="holidays" rows="3" placeholder="2026-12-25">${e(data.schedule.holidays.join('\n'))}</textarea></label><p>Use an exception for a special opening or closure on a particular date. It overrides the normal hours and holiday list.</p><div id="exceptions">${data.exceptions.map(row).join('')}</div><button type="button" data-add>Add date exception</button><p role="alert" hidden></p><button class="primary">Save calendar</button><button type="button" data-close>Cancel</button></form>`;
    dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (ev) => {
      const el = ev.target as HTMLElement;
      if (el.matches('[data-remove]')) el.closest('fieldset')?.remove();
    });
    dialog.querySelector('[data-add]')!.addEventListener('click', () => {
      dialog
        .querySelector('#exceptions')!
        .insertAdjacentHTML(
          'beforeend',
          row({ day: '', closed: true, open_time: null, close_time: null, note: '' }),
        );
      dialog.querySelector<HTMLInputElement>('fieldset:last-child input')?.focus();
    });
    dialog.querySelector('form')!.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget as HTMLFormElement;
      const values = new FormData(form);
      const button = form.querySelector<HTMLButtonElement>('button.primary')!;
      button.disabled = true;
      try {
        const holidays = String(values.get('holidays')).split(/\s+/).filter(Boolean);
        if (holidays.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d)))
          throw Error('Use YYYY-MM-DD for each holiday.');
        const exceptions = Array.from(form.querySelectorAll('fieldset')).map((field) => {
          const v = (name: string) => field.querySelector<HTMLInputElement>(`[name=${name}]`)!;
          return {
            day: v('day').value,
            closed: v('closed').checked,
            open_time: v('open_time').value,
            close_time: v('close_time').value,
            note: v('note').value,
          };
        });
        await api('calendar', {
          version: data.schedule.version,
          opens: values.get('opens'),
          closes: values.get('closes'),
          holidays,
          exceptions,
        });
        dialog.innerHTML =
          '<h2>Calendar saved</h2><p>New inquiries will use these business hours.</p><button data-close>Done</button>';
        dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
      } catch (err) {
        const alert = form.querySelector<HTMLElement>('[role=alert]')!;
        alert.hidden = false;
        alert.textContent = (err as Error).message;
        button.disabled = false;
      }
    });
  } catch (err) {
    dialog.querySelector('p')!.textContent = (err as Error).message;
  }
}
