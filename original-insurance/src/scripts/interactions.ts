// All links and summaries work without this module. The page holds the only copy of any selections.
const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

for (const link of all<HTMLAnchorElement>('[data-scene]')) {
  link.addEventListener('click', (event) => {
    const tab = document.getElementById('coverage-tab-' + link.dataset.scene);
    if (
      !tab?.closest('[data-enhanced]') ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      event.metaKey
    )
      return;
    event.preventDefault();
    tab.click();
    tab.focus({ preventScroll: true });
    const tabs = tab.parentElement!;
    if (tabs.scrollWidth > tabs.clientWidth)
      tabs.scrollLeft +=
        tab.getBoundingClientRect().left -
        tabs.getBoundingClientRect().left -
        (tabs.clientWidth - tab.offsetWidth) / 2;
    document
      .getElementById('coverage')
      ?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
  });
}

// Keep the linked places and the drawing synchronized for keyboard and pointer users.
function connect(
  root: HTMLElement,
  control: string,
  route: string,
  initial: () => string | undefined,
) {
  const nodes = all<HTMLElement | SVGElement>('[data-' + control + '],[data-' + route + ']', root);
  const paint = (key?: string) =>
    nodes.forEach((n) =>
      n.classList.toggle('lit', !!key && (n.dataset[control] ?? n.dataset[route]) === key),
    );
  const restore = () => paint(initial());
  for (const node of nodes.filter((n) => n.dataset[control])) {
    const light = () => paint(node.dataset[control]);
    node.addEventListener('pointerenter', light);
    node.addEventListener('pointerleave', () =>
      document.activeElement === node ? light() : restore(),
    );
    node.addEventListener('focus', light);
    node.addEventListener('blur', restore);
  }
  restore();
  window.addEventListener('hashchange', restore);
}
for (const nav of all('.department-route'))
  connect(nav, 'dept', 'branch', () => location.hash.slice(1));
for (const area of all('.local-area'))
  connect(
    area,
    'city',
    'route',
    () => area.querySelector<HTMLElement>('[data-city][aria-current="page"]')?.dataset.city,
  );

for (const diagram of all('.coverage-diagram')) {
  const items = all<HTMLDetailsElement>('details', diagram);
  const current = diagram.querySelector('.selected-topic')!;
  const markers = all<HTMLButtonElement>('[data-marker]', diagram);
  markers.forEach((marker, i) => {
    marker.hidden = false;
    marker.addEventListener('click', () => {
      items[i].open = !items[i].open;
      if (items[i].open)
        items[i].scrollIntoView({
          block: 'nearest',
          behavior: reduced.matches ? 'instant' : 'smooth',
        });
    });
  });
  diagram.querySelector('.diagram-instruction')!.textContent =
    document.documentElement.lang === 'es'
      ? 'Seleccione un número en la ilustración o abra un tema para ver los detalles.'
      : 'Select a number in the drawing or open a topic to see how they connect.';
  const sync = () => {
    const index = items.findIndex((el) => el.open);
    current.textContent =
      index < 0
        ? ''
        : document.documentElement.lang === 'es'
          ? 'Tema ' + (index + 1) + ' de ' + items.length
          : 'Topic ' + (index + 1) + ' of ' + items.length;
    markers.forEach((marker, i) => marker.setAttribute('aria-expanded', String(items[i].open)));
    all('[data-point]', diagram).forEach((point, i) =>
      point.classList.toggle('lit', items[i].open),
    );
  };
  items.forEach((el) => el.addEventListener('toggle', sync));
  sync();
}

for (const panel of all('.broker-connection')) {
  const question = panel.querySelector('.connection-needs strong')!;
  const answer = panel.querySelector('.connection-needs span:last-child')!;
  const action = document.createElement('a');
  action.className = 'example-guide';
  action.hidden = true;
  answer.after(action);
  const choices = all<HTMLAnchorElement>('[data-example]', panel).map((link) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(...link.childNodes);
    button.setAttribute('aria-pressed', 'false');
    link.replaceWith(button);
    button.addEventListener('click', () => {
      for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === button));
      question.textContent = link.dataset.question!;
      answer.textContent = link.dataset.answer!;
      action.textContent =
        document.documentElement.lang === 'es'
          ? 'Ver opciones de ' + button.textContent!.trim().toLowerCase() + ' →'
          : 'Explore ' + button.textContent!.trim().toLowerCase() + ' coverage →';
      action.href = link.getAttribute('href')!;
      action.hidden = false;
      if (!reduced.matches)
        all<SVGPathElement>('svg > path[pathLength]', panel).forEach((path, i) => {
          path.animate(
            [
              { strokeDasharray: '1', strokeDashoffset: '1' },
              { strokeDasharray: '1', strokeDashoffset: '0' },
            ],
            { duration: 360, delay: i * 180, fill: 'backwards', easing: 'ease-out' },
          );
        });
    });
    return button;
  });
}

for (const meter of all('.ready-meter')) {
  const fields = all<HTMLInputElement>('input[type="checkbox"]', meter.previousElementSibling!);
  if (!fields.length) continue;
  const reset = meter.querySelector<HTMLButtonElement>('[data-reset-list]')!;
  const status = meter.querySelector('[role="status"]');
  const spanish = document.documentElement.lang === 'es';
  const print = meter.querySelector('.print-list');
  print?.addEventListener('click', () => window.print());
  const next = meter.closest('.preparation')?.querySelector('[data-pending]');
  function sync() {
    const left = fields.filter((f) => !f.checked);
    const count = fields.length - left.length;
    reset.disabled = !count;
    meter.style.setProperty('--fraction', String(count / fields.length));
    if (status)
      status.textContent = spanish
        ? count + ' de ' + fields.length + (print ? ' listos' : ' puntos listos')
        : count + ' of ' + fields.length + ' ready';
    if (!next) return;
    if (!left.length) {
      next.textContent = spanish
        ? 'Su lista está completa. Téngala a la mano cuando llame.'
        : 'Your checklist is complete. Have it nearby when you call.';
      return;
    }
    const list = document.createElement('ul');
    for (const field of left) {
      const item = document.createElement('li');
      item.textContent = field.nextElementSibling?.textContent?.trim() ?? '';
      list.append(item);
    }
    next.replaceChildren(spanish ? 'Le falta preparar' : 'Still on your list', list);
  }
  meter.hidden = false;
  reset.addEventListener('click', () => {
    fields.forEach((f) => {
      f.checked = false;
    });
    fields[0].dispatchEvent(new Event('change', { bubbles: true }));
    fields[0].focus();
  });
  fields.forEach((f) => f.addEventListener('change', sync));
  window.addEventListener('pageshow', sync);
  sync();
}

// Keep the ordinary link groups for desktop, print and browsers without scripts.
const narrow = matchMedia('screen and (max-width: 760px)');
for (const index of all('.footer-index')) {
  const controls = index.querySelector<HTMLElement>('.footer-sections')!;
  const buttons = all<HTMLButtonElement>('button', controls);
  const menus = buttons.map((button) =>
    document.getElementById(button.getAttribute('aria-controls')!)!,
  );
  const language = index.querySelector<HTMLAnchorElement>('.footer-switch')!;
  const original = language.parentElement!;
  const legal = index.closest('footer')!.querySelector<HTMLElement>('.footer-legal > div')!;
  let selection = 0;
  function select(i: number) {
    selection = i;
    buttons.forEach((button, j) => {
      button.setAttribute('aria-pressed', String(j === i));
      menus[j].inert = narrow.matches && j !== i;
    });
  }
  function adaptFooter() {
    const active = menus.findIndex((menu) => menu.contains(document.activeElement));
    controls.hidden = !narrow.matches;
    if (narrow.matches) legal.prepend(language);
    else original.append(language);
    select(active >= 0 ? active : selection);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  narrow.addEventListener('change', adaptFooter);
  adaptFooter();
}

const category = document.querySelector<HTMLElement>('#browse-group');
if (category) {
  const groups = all('.directory-group');
  const phone = narrow;
  const highlights = document.querySelector<HTMLElement>('.service-highlights');
  // Leave all guides in the HTML for ordinary anchor navigation without JavaScript.
  function showCategory(scroll: boolean) {
    const anchor = document.getElementById(location.hash.slice(1));
    const target = anchor?.closest('.directory-group');
    const showAll = anchor?.id === 'more-insurance';
    if (highlights) highlights.hidden = !!target || showAll || phone.matches;
    for (const group of groups) group.hidden = target ? target !== group : !showAll;
    for (const link of all<HTMLAnchorElement>('a', category!)) {
      if (link.hash === (target ? '#' + target.id : showAll ? '#more-insurance' : ''))
        link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    // A previously hidden hash target has no position until its group opens.
    const alternate = document.querySelector<HTMLAnchorElement>('#directory .intro-links a[lang]');
    if (alternate) alternate.hash = target || showAll ? location.hash : '';
    if (scroll && anchor && (target || showAll || anchor.id === 'directory')) {
      const input = document.querySelector<HTMLInputElement>('#directory #find-insurance');
      if (input?.value) {
        input.value = '';
        input.dispatchEvent(new Event('input'));
      }
      const destination = anchor.closest<HTMLElement>('.coverage-tile') ?? anchor;
      destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
      // Finish the jump before a second category tap. Only the new content animates.
      destination.scrollIntoView({ block: 'start', behavior: 'instant' });
      if (target && !reduced.matches) {
        all('.coverage-info', target)
          .slice(0, 3)
          .forEach((item, i) => {
            item.animate(
              [
                { opacity: 0.7, transform: 'translateY(9px)' },
                { opacity: 1, transform: 'none' },
              ],
              {
                duration: 350,
                delay: i * 55,
                easing: 'cubic-bezier(.22,1,.36,1)',
                fill: 'backwards',
              },
            );
          });
      }
    }
  }
  category.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    if (
      link?.hash === location.hash &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      showCategory(true);
    }
  });
  window.addEventListener('hashchange', () => showCategory(true));
  phone.addEventListener('change', () => showCategory(false));
  showCategory(true);
}
for (const box of all('.company-lookup')) {
  const input = box.querySelector('input')!;
  const status = box.querySelector('[role="status"]')!;
  const section = box.closest('[data-markets]')!;
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const show = () => {
    const term = normalize(input.value);
    const market =
      section.querySelector<HTMLElement>('[data-market][aria-pressed="true"]')?.dataset.market ||
      'all';
    const names = new Set<string>();
    for (const group of all('[data-market-group]', section)) {
      const include = market === 'all' || group.dataset.marketGroup === market;
      let matches = 0;
      for (const carrier of all('[data-company]', group)) {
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
  section.addEventListener('click', (e) => {
    if ((e.target as Element).closest('[data-market]')) show();
  });
  show();
}

const topic = document.querySelector<HTMLSelectElement>('#topic');
if (topic) {
  const note = document.querySelector('#topic-help')!;
  const hints: Record<string, string> =
    topic.closest('[lang]')?.getAttribute('lang') === 'es'
      ? {
          'Question about my policy': 'Cuéntenos su duda sin incluir el número de póliza.',
          'Proof of insurance or documents': 'Indique qué documento necesita y para cuándo.',
          'Request a policy change':
            'Describa el cambio y la fecha solicitada. Espere la confirmación de la agencia o aseguradora.',
          'Help with a claim':
            'Para reportar un siniestro, llame al número de reclamos de su póliza. Omita detalles médicos y del accidente.',
          'Coverage question': '¿Qué necesita asegurar y qué desea comparar?',
          'Billing question':
            'Indique la fecha de pago. No incluya datos bancarios ni de tarjetas.',
          'General question': 'Cuéntenos cómo podemos ayudarle.',
          'Something else': 'Describa brevemente su solicitud.',
        }
      : {
          'Question about my policy':
            'Tell us which part of the policy you want to understand. Leave out policy numbers.',
          'Proof of insurance or documents':
            'Name the document and when you need it. We can arrange a way to share the details.',
          'Request a policy change':
            'Describe the change and requested date. Wait for confirmation before relying on a change.',
          'Help with a claim':
            'To report a loss, use the claims contact on your policy. We can help locate it. Keep medical and accident details out of this form.',
          'Coverage question': 'What are you insuring, and what would you like to compare?',
          'Billing question':
            'Mention the payment question and due date. Keep card and bank details private.',
          'General question': 'Tell us what you need and when we can reach you.',
          'Something else':
            'Briefly describe your request. We’ll help you find the right department.',
        };
  const links = all<HTMLAnchorElement>('[data-help-topic]');
  const heading = document.getElementById('message-heading')!;
  const defaultHeading = heading.textContent;
  const update = () => {
    const current = links.find((link) => link.dataset.helpTopic === topic.value);
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    heading.textContent = current?.textContent?.trim() || defaultHeading;
    note.textContent = hints[topic.value] ?? '';
  };
  topic.addEventListener('change', update);
  for (const link of links) {
    link.addEventListener('click', (event) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      topic.value = link.dataset.helpTopic!;
      topic.dispatchEvent(new Event('change', { bubbles: true }));
      if (!reduced.matches)
        heading.animate(
          [
            { transform: 'translateX(-6px)', opacity: 0.65 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 400, easing: 'ease-out' },
        );
    });
  }
  topic.form?.addEventListener('reset', () => {
    queueMicrotask(update);
  });
  update();
}

const expand = document.querySelector<HTMLButtonElement>('.expand-answers');
if (expand) {
  const answers = all<HTMLDetailsElement>('.information-answers .faq-list > details');
  const visible = () => answers.filter((a) => !a.hidden);
  function label() {
    const items = visible();
    expand!.hidden = !items.length;
    expand!.textContent =
      document.documentElement.lang === 'es'
        ? items.every((a) => a.open)
          ? 'Ocultar respuestas'
          : items.length === answers.length
            ? 'Mostrar todas las respuestas'
            : 'Mostrar resultados'
        : items.every((a) => a.open)
          ? 'Collapse answers'
          : items.length === answers.length
            ? 'Expand all answers'
            : 'Expand matching answers';
  }
  expand.addEventListener('click', () => {
    const items = visible(),
      open = items.some((a) => !a.open);
    for (const answer of items) answer.open = open;
    label();
  });
  answers.forEach((a) => a.addEventListener('toggle', label));
  document.querySelector('#faq-search')?.addEventListener('input', () => queueMicrotask(label));
  label();
}

for (const nav of all('.information-topics, .guide-index')) {
  const refs = all<HTMLAnchorElement>('a[href^="#"]', nav).map((link) => ({
    link,
    section: document.getElementById(link.hash.slice(1)),
  }));
  let pending = false;
  const read = () => {
    pending = false;
    const shown = refs.filter(({ section }) => section && !section.hidden);
    let active = shown[0];
    for (const entry of shown)
      if (entry.section!.getBoundingClientRect().top < Math.max(160, innerHeight * 0.28))
        active = entry;
    for (const item of refs) {
      if (item === active) item.link.setAttribute('aria-current', 'location');
      else item.link.removeAttribute('aria-current');
      item.link.hidden = !!item.section?.hidden;
    }
  };
  const schedule = () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(read);
    }
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.querySelector('#faq-search')?.addEventListener('input', schedule);
  document.addEventListener('toggle', schedule, true);
  read();
}
export {};
