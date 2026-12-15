document.querySelectorAll<HTMLElement>('[data-review-gallery]').forEach((gallery) => {
  const reviews = [...gallery.querySelectorAll<HTMLElement>('[data-review]')];
  const supporting = [...gallery.querySelectorAll<HTMLElement>('[data-support-review]')];
  const support = gallery.querySelector<HTMLElement>('.review-support');
  if (support) support.hidden = false;
  let index = 0;
  const stops = gallery.querySelectorAll('.review-path i');
  const show = () => {
    stops.forEach((stop, i) => stop.classList.toggle('passed', i <= index));
    reviews.forEach((review, i) => {
      review.hidden = i !== index;
      if (i === index) review.classList.add('review-enter');
    });
    supporting.forEach((review, i) => {
      review.hidden = i !== (index + 1) % reviews.length && i !== (index + 2) % reviews.length;
    });
    gallery.querySelector('[data-review-count]')!.textContent =
      `0${index + 1} / 0${reviews.length}`;
  };
  gallery.querySelector<HTMLElement>('.review-controls')!.hidden = false;
  gallery.querySelector('[data-review-prev]')!.addEventListener('click', () => {
    index = (index + reviews.length - 1) % reviews.length;
    show();
  });
  gallery.querySelector('[data-review-next]')!.addEventListener('click', () => {
    index = (index + 1) % reviews.length;
    show();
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
      index = (index + (dx < 0 ? 1 : -1) + reviews.length) % reviews.length;
      show();
    },
    { passive: true },
  );
  gallery.querySelector('.review-controls')!.addEventListener('keydown', (event) => {
    if (!(event instanceof KeyboardEvent) || !['ArrowLeft', 'ArrowRight'].includes(event.key))
      return;
    event.preventDefault();
    index = (index + (event.key === 'ArrowRight' ? 1 : -1) + reviews.length) % reviews.length;
    show();
  });
  show();
});
