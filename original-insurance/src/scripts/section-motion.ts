/** One observer per document. Content stays painted and usable before and during entry. */
export type MotionGroups = Partial<
  Record<'heading' | 'item' | 'photo' | 'art' | 'scene' | 'copy', string>
>;

export function installSectionMotion(groups: MotionGroups) {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let observer: IntersectionObserver | undefined;
  const elements = new Set<HTMLElement>();
  const visited = new WeakSet<HTMLElement>();

  function observe() {
    observer?.disconnect();
    if (preference.matches) {
      for (const el of elements) el.classList.remove('reveal-enter');
      return;
    }
    if (!('IntersectionObserver' in window)) return;

    if (!elements.size) {
      for (const [kind, selector] of Object.entries(groups)) {
        if (!selector) continue;
        for (const el of document.querySelectorAll<HTMLElement>(selector)) {
          if (elements.has(el) || el.closest('[data-motion="off"], [aria-hidden="true"]')) continue;
          el.dataset.motionKind = kind;
          elements.add(el);
        }
      }
    }

    observer = new IntersectionObserver(
      (entries, instance) => {
        // Recompute the short stagger for siblings arriving together, even in filtered lists.
        if (preference.matches || instance !== observer) return;
        const siblings = new Map<Element, number>();
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          instance.unobserve(el);
          visited.add(el);
          // Leave restored scroll positions, keyboard targets and deep links steady.
          if (
            entry.boundingClientRect.top < 0 ||
            el.matches(':focus-within, :target') ||
            el.closest(':target')
          )
            continue;
          const group = el.parentElement;
          if (group && el.dataset.motionKind === 'item') {
            const index = siblings.get(group) ?? 0;
            el.style.setProperty('--motion-delay', Math.min(index, 3) * 42 + 'ms');
            siblings.set(group, index + 1);
          }
          el.classList.add('reveal-enter');
        }
      },
      { threshold: 0, rootMargin: '0px 0px -12px 0px' },
    );

    for (const el of elements) if (!visited.has(el)) observer.observe(el);
  }

  observe();
  preference.addEventListener('change', observe);
  return () => {
    observer?.disconnect();
    observer = undefined;
    preference.removeEventListener('change', observe);
    for (const el of elements) {
      el.classList.remove('reveal-enter');
      el.style.removeProperty('--motion-delay');
      delete el.dataset.motionKind;
    }
    elements.clear();
  };
}
