// Only the arrow moves. Read bounds once on entry, never during pointer movement.
export function installQuotePointer() {
  const allowed = matchMedia(
    '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
  let clear: (() => void) | undefined;
  const reset = () => clear?.();
  document.querySelectorAll<HTMLElement>('.button[data-quote]').forEach((button) => {
    const arrow = button.querySelector<SVGElement>(':scope > svg:last-child');
    if (!arrow) return;
    button.addEventListener('pointerenter', (event) => {
      if (!allowed.matches || event.pointerType !== 'mouse') return;
      reset();
      const rect = button.getBoundingClientRect();
      const offset = (n: number) => Math.max(-2, Math.min(2, Math.round(4 * n - 2))) + 'px';
      const follow = (e: PointerEvent) => {
        arrow.style.setProperty('--aim-x', offset((e.clientX - rect.left) / rect.width));
        arrow.style.setProperty('--aim-y', offset((e.clientY - rect.top) / rect.height));
      };
      clear = () => {
        button.removeEventListener('pointermove', follow);
        arrow.style.removeProperty('--aim-x');
        arrow.style.removeProperty('--aim-y');
        clear = undefined;
      };
      follow(event);
      button.addEventListener('pointermove', follow);
    });
    button.addEventListener('pointerleave', reset);
    button.addEventListener('pointercancel', reset);
    button.addEventListener('blur', reset);
  });
  allowed.addEventListener('change', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('keydown', reset);
  window.addEventListener('pagehide', reset);
}
