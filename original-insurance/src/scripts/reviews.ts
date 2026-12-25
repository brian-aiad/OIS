document.querySelectorAll<HTMLElement>('[data-review-gallery]').forEach((gallery) => {
  const reviews = [...gallery.querySelectorAll<HTMLElement>('[data-review]')];
  const supporting = [...gallery.querySelectorAll<HTMLElement>('[data-support-review]')];
  const support = gallery.querySelector<HTMLElement>('.review-support');
  if (support) support.hidden = false;
  let index = 0;
  const stops = gallery.querySelectorAll('.review-path i');
  const es = document.documentElement.lang === 'es';
  const forward = getComputedStyle(gallery).direction === 'rtl' ? -1 : 1;
  const show = (step = 0) => {
    if (step) {
      index = (index + step + reviews.length) % reviews.length;
      gallery.dataset.direction = step * forward > 0 ? 'next' : 'prev';
      const name = reviews[index].querySelector('strong')!.textContent;
      gallery.querySelector('[data-review-status]')!.textContent =
        (es ? 'Reseña ' : 'Review ') +
        (index + 1) +
        (es ? ' de ' : ' of ') +
        reviews.length +
        ', ' +
        name;
    }
    stops.forEach((stop, i) => stop.classList.toggle('passed', i <= index));
    reviews.forEach((review, i) => {
      review.hidden = i !== index;
      review.classList.toggle('review-enter', Boolean(step) && i === index);
    });
    supporting.forEach((review, i) => {
      review.hidden = i !== (index + 1) % reviews.length && i !== (index + 2) % reviews.length;
    });
    gallery.querySelector('[data-review-count]')!.textContent =
      `0${index + 1} / 0${reviews.length}`;
  };
  gallery.querySelector<HTMLElement>('.review-controls')!.hidden = false;
  gallery.querySelector('[data-review-prev]')!.addEventListener('click', () => {
    show(-1);
  });
  gallery.querySelector('[data-review-next]')!.addEventListener('click', () => {
    show(1);
  });
  // A horizontal swipe on the featured review moves only one story.
  const stage = gallery.querySelector<HTMLElement>('.customer-stage')!;
  let start: { x: number; y: number } | undefined;
  stage.addEventListener(
    'touchstart',
    (e) => {
      const touch = e.touches[0];
      start = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : undefined;
    },
    { passive: true },
  );
  stage.addEventListener('touchcancel', () => {
    start = undefined;
  });
  stage.addEventListener(
    'touchend',
    (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x,
        dy = e.changedTouches[0].clientY - start.y;
      start = undefined;
      if (Math.abs(dx) < 55 || Math.abs(dx) < 2 * Math.abs(dy) || window.getSelection()?.toString())
        return;
      show(dx < 0 ? forward : -forward);
    },
    { passive: true },
  );
  gallery.querySelector('.review-controls')!.addEventListener('keydown', (event) => {
    if (
      !(event instanceof KeyboardEvent) ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey
    )
      return;
    const steps: Record<string, number> = {
      ArrowRight: forward,
      ArrowLeft: -forward,
      Home: -index,
      End: reviews.length - 1 - index,
    };
    const step = steps[event.key];
    if (typeof step !== 'number') return;
    event.preventDefault();
    if (step) show(step);
  });
  show();
});
