const reduceDirectoryMotion = matchMedia('(prefers-reduced-motion: reduce)');
const category = document.querySelector<HTMLElement>('#browse-group');
if (category) {
  const groups = document.querySelectorAll<HTMLElement>('.directory-group');
  const highlights = document.querySelector<HTMLElement>('.service-highlights');
  const spanish = document.documentElement.lang === 'es';
  const alternatePath = spanish ? '/services' : '/es/servicios';
  const languageLinks = [...document.querySelectorAll<HTMLAnchorElement>(`a[lang="${spanish ? 'en' : 'es'}"]`)]
    .filter((link) => link.origin === location.origin && link.pathname === alternatePath);
  // Leave all guides in the HTML for ordinary anchor navigation without JavaScript.
  function showCategory(scroll: boolean) {
    const anchor = document.getElementById(location.hash.slice(1));
    const target = anchor?.closest('.directory-group');
    const showAll = anchor?.id === 'more-insurance';
    if (highlights) highlights.hidden = !!target || showAll;
    for (const group of groups) group.hidden = target ? target !== group : !showAll;
    for (const link of category!.querySelectorAll<HTMLAnchorElement>('a')) {
      if (link.hash === (target ? '#' + target.id : showAll ? '#more-insurance' : ''))
        link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    // A previously hidden hash target has no position until its group opens.
    const fragment = target || showAll ? location.hash : '';
    for (const link of languageLinks)
      link.setAttribute('href', `${alternatePath}${link.search}${fragment}`);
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
      if (target && !reduceDirectoryMotion.matches) {
        [...target.querySelectorAll<HTMLElement>('.coverage-info')]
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
  showCategory(true);
}
