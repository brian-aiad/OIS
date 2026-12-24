// Anchor the accent to the chosen control so reflow never leaves it behind.
export function selectionMarker() {
  const mark = document.createElement('i');
  mark.className = 'choice-accent';
  mark.setAttribute('aria-hidden', 'true');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let animation: Animation | undefined;
  return (button: HTMLElement) => {
    if (button === mark.parentElement) return;
    const from =
      mark.isConnected && motion.matches && typeof mark.animate === 'function'
        ? mark.getBoundingClientRect()
        : null;
    animation?.cancel();
    button.append(mark);
    if (!from || !from.width) return;
    const to = mark.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const x = from.left - to.left;
    const y = from.top - to.top;
    // On wrapped rows a short reveal avoids sweeping across other labels.
    const start =
      Math.abs(x) > 2 && Math.abs(y) > 2
        ? { opacity: 0 }
        : {
            transform:
              'translate(' +
              x +
              'px,' +
              y +
              'px) scale(' +
              from.width / to.width +
              ',' +
              from.height / to.height +
              ')',
          };
    animation = mark.animate([start, { transform: 'none', opacity: 1 }], {
      duration: 190,
      easing: 'ease-out',
    });
  };
}
