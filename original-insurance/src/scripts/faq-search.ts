import { bindLocalSearch } from './local-search';

const faqSearch = document.querySelector<HTMLInputElement>('#faq-search');
if (faqSearch) {
  const searchBox = faqSearch.closest<HTMLElement>('.faq-search')!;
  const resultRegion = document.querySelector<HTMLElement>('#faq-results')!;

  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/sr[\s‐‑–-]*22/g, 'sr22')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  // Match words across the topic and its answer, excluding decorative row numbers.
  const groups = [...document.querySelectorAll<HTMLElement>('.information-group')].map((group) => {
    const heading = group.querySelector('h2')?.textContent ?? '';
    const answers = [...group.querySelectorAll<HTMLDetailsElement>('.faq-list > details')].map(
      (answer) => {
        const question = answer.querySelector('summary span:not([aria-hidden])')?.textContent;
        const copy = answer.querySelector('.faq-answer')?.textContent;
        const aliases = answer.id === 'sr22-filing'
          ? 'reinstatement reinstating license restablecer licencia recuperar reactivar'
          : '';
        return { answer, text: normalize([heading, question, copy, aliases].join(' ')) };
      },
    );
    return {
      group,
      answers,
      link: document.querySelector<HTMLElement>('.information-topics a[href="#' + group.id + '"]'),
    };
  });
  const update = () => {
    const query = faqSearch.value.trim();
    const term = normalize(query);
    const words = term.split(' ');
    let count = 0;
    for (const { group, answers, link } of groups) {
      let visible = 0;
      for (const { answer, text } of answers) {
        const match = !query || (!!term && words.every((word) => text.includes(word)));
        answer.hidden = !match;
        if (match) visible++;
      }
      count += visible;
      group.hidden = !visible;
      if (link) link.hidden = !visible;
    }
    document.querySelector('#faq-search-status')!.textContent =
      document.documentElement.lang === 'es' && query
        ? count
          ? (count === 1 ? 'Una respuesta.' : count + ' respuestas.') +
            ' Elija una pregunta para leer más.'
          : 'No hay resultados. Pruebe otra palabra o llámenos.'
        : query
          ? count
            ? `${count} matching ${count === 1 ? 'answer' : 'answers'}. Choose a question to read more.`
            : 'No matching answers. Try a different word or call our team.'
          : '';
  };
  // Only carry the paired answer ID across languages. Search terms stay on the page.
  const alternate = document.documentElement.lang === 'es' ? '/faq' : '/es/preguntas';
  const links = [...document.querySelectorAll<HTMLAnchorElement>('a[lang]')].filter(
    (link) => link.origin === location.origin && link.pathname === alternate,
  );
  const revealAnswer = () => {
    const target = location.hash === '#sr22-filing'
      ? resultRegion.querySelector<HTMLDetailsElement>('#sr22-filing')
      : null;
    for (const link of links) link.setAttribute('href', alternate + (target ? location.hash : ''));
    if (!target) return;
    if (faqSearch!.value) {
      faqSearch!.value = '';
      faqSearch!.dispatchEvent(new Event('input', { bubbles: true }));
    }
    target.open = true;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  window.addEventListener('hashchange', revealAnswer);
  bindLocalSearch({
    input: faqSearch,
    clear: searchBox.querySelector<HTMLButtonElement>('[data-clear-search]')!,
    resultRegion,
    results: () => [
      ...resultRegion.querySelectorAll<HTMLElement>('.faq-list details:not([hidden]) > summary'),
    ],
    update,
  });
  if (location.hash === '#sr22-filing') {
    revealAnswer();
    // A reload can restore the old filtered scroll offset after the answer opens.
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) requestAnimationFrame(revealAnswer);
    }, { once: true });
  }
}

const expand = document.querySelector<HTMLButtonElement>('.expand-answers');
if (expand) {
  const answers = [
    ...document.querySelectorAll<HTMLDetailsElement>('.information-answers .faq-list > details'),
  ];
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
  expand.disabled = false;
  label();
}
