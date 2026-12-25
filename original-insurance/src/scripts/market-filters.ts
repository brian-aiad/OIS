import { selectionMarker } from './selection-marker';
import { trackAction } from './analytics';

// All market groups remain visible and indexable without JavaScript.
document.querySelectorAll<HTMLElement>('[data-markets]').forEach((section) => {
  // Some browsers render only a missing-image icon even with descriptive alt text.
  section.querySelectorAll<HTMLImageElement>('[data-company] img').forEach((image) => {
    const showName = () => {
      const cell = image.closest<HTMLElement>('[data-company]');
      if (!cell?.dataset.company) return;
      const label = document.createElement('span');
      label.textContent = cell.dataset.company;
      cell.dataset.logoShape = 'text';
      image.replaceWith(label);
    };
    if (image.complete && !image.naturalWidth) showName();
    else image.addEventListener('error', showName, { once: true });
  });

  const filters = section.querySelector<HTMLElement>('.market-filters');
  if (!filters) return;
  filters.hidden = false;
  const mark = selectionMarker();
  const initial = section.dataset.marketDefault || 'all';
  filters
    .querySelectorAll<HTMLButtonElement>('[data-market]')
    .forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.market === initial)),
    );
  const selected = filters.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (selected) mark(selected);
  section.querySelectorAll<HTMLElement>('[data-market-group]').forEach((group) => {
    group.hidden = initial !== 'all' && group.dataset.marketGroup !== initial;
  });
  filters.querySelectorAll<HTMLButtonElement>('[data-market]').forEach((button) =>
    button.addEventListener('click', () => {
      mark(button);
      filters
        .querySelectorAll('button')
        .forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      section.querySelectorAll<HTMLElement>('[data-market-group]').forEach((group) => {
        group.hidden =
          button.dataset.market !== 'all' && group.dataset.marketGroup !== button.dataset.market;
      });
      trackAction('carrier_section_interaction', { category: button.dataset.market! });
    }),
  );
});

for (const box of document.querySelectorAll<HTMLElement>('.company-lookup')) {
  const input = box.querySelector('input')!;
  const status = box.querySelector('[role="status"]')!;
  const section = box.closest('[data-markets]')!;
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const show = () => {
    const term = normalize(input.value);
    const market =
      section.querySelector<HTMLElement>('[data-market][aria-pressed="true"]')?.dataset.market ||
      'all';
    const names = new Set<string>();
    for (const group of section.querySelectorAll<HTMLElement>('[data-market-group]')) {
      const include = market === 'all' || group.dataset.marketGroup === market;
      let matches = 0;
      for (const carrier of group.querySelectorAll<HTMLElement>('[data-company]')) {
        const name = carrier.dataset.company!;
        carrier.hidden = !!term && !normalize(name).includes(term);
        if (include && !carrier.hidden) {
          names.add(name);
          matches++;
        }
      }
      group.hidden = !matches;
    }
    status.textContent =
      document.documentElement.lang === 'es'
        ? names.size
          ? names.size + (names.size === 1 ? ' compañía' : ' compañías')
          : 'No hay resultados. Pruebe con otro nombre o elija Todas.'
        : names.size
          ? names.size + (names.size === 1 ? ' company' : ' companies')
          : 'No matches. Try all markets or another name.';
  };
  box.hidden = false;
  input.addEventListener('input', show);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.isComposing || !input.value) return;
    event.preventDefault();
    input.value = '';
    show();
  });
  section.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-market]')) show();
  });
  show();
}
