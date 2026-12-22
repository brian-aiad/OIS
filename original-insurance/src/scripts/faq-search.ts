const faqSearch = document.querySelector<HTMLInputElement>('#faq-search');
if (faqSearch) {
  faqSearch.closest<HTMLElement>('.faq-search')!.hidden = false;
  faqSearch.addEventListener('input', () => {
    const normalize = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/sr[ -]?22/g, 'sr22');
    const term = normalize(faqSearch.value.trim());
    let count = 0;
    document.querySelectorAll<HTMLElement>('.information-group').forEach((group) => {
      let visible = 0;
      const matchesTopic = normalize(group.querySelector('h2')?.textContent ?? '').includes(term);
      group.querySelectorAll<HTMLDetailsElement>('.faq-list > details').forEach((answer) => {
        const match = matchesTopic || normalize(answer.textContent!).includes(term);
        answer.hidden = !match;
        if (match) {
          visible++;
          count++;
        }
      });
      group.hidden = !visible;
      const link = document.querySelector<HTMLElement>(
        '.information-topics a[href="#' + group.id + '"]',
      );
      if (link) link.hidden = !visible;
    });
    document.querySelector('#faq-search-status')!.textContent =
      document.documentElement.lang === 'es' && term
        ? count
          ? (count === 1 ? 'Una respuesta.' : count + ' respuestas.') +
            ' Elija una pregunta para leer más.'
          : 'No hay resultados. Pruebe otra palabra o llámenos.'
        : term
          ? count
            ? `${count} matching answers. Choose a question to read more.`
            : 'No matching answers. Try a different word or call our team.'
          : '';
  });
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
  label();
}
