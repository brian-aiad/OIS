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

const proofTopic = 'Proof of insurance or documents';
export const documentEntry = location.hash === '#request-documents' ? proofTopic : '';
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
  const translation = document.querySelector<HTMLAnchorElement>('#request-documents a[lang]');
  const refreshTranslation = () => {
    // Carry only the public guide shortcut. Never encode a customer's selection.
    if (translation && documentEntry)
      translation.hash = topic.value === documentEntry ? 'request-documents' : 'office-message';
  };
  const update = () => {
    refreshTranslation();
    const current = links.find((link) => link.dataset.helpTopic === topic.value);
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    heading.textContent = current?.textContent?.trim() || defaultHeading;
    note.textContent =
      hints[topic.value] ??
      (topic.closest('[lang]')?.getAttribute('lang') === 'es'
        ? 'Seleccione un tema para ver qué información puede ayudarnos.'
        : 'Choose a topic for guidance on what to include in your message.');
  };
  // Public guide shortcut only. Never override a restored or deliberately changed topic.
  if (
    !topic.value &&
    documentEntry &&
    links.some((link) => link.dataset.helpTopic === documentEntry)
  )
    topic.value = documentEntry;
  // A history traversal may restore native controls after pageshow, without change events.
  window.addEventListener('pageshow', () => setTimeout(update, 0));
  window.addEventListener('popstate', () => setTimeout(update, 0));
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
      if (topic.disabled) return;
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
