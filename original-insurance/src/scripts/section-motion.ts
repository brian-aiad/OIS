/** One observer per document. Content stays painted and usable before and during entry. */
export type MotionGroups = Partial<
  Record<'heading' | 'item' | 'photo' | 'art' | 'scene' | 'copy', string>
>;

export function installSectionMotion(groups: MotionGroups) {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width: 760px)');
  const localScenes =
    '.department-route, .information-group-heading, .locations-hours, .group-title';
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
        const combinedSelector = kind === 'scene' ? `${selector},${localScenes}` : selector;
        for (const el of document.querySelectorAll<HTMLElement>(combinedSelector)) {
          if (elements.has(el) || el.closest('[data-motion="off"], [aria-hidden="true"]')) continue;
          el.dataset.motionKind = kind;
          elements.add(el);
        }
      }
    }

    let initialDelivery = true;
    observer = new IntersectionObserver(
      (entries, instance) => {
        // Recompute the short stagger for siblings arriving together, even in filtered lists.
        if (preference.matches || instance !== observer) return;
        const initial = initialDelivery;
        initialDelivery = false;
        const siblings = new Map<Element, number>();
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          instance.unobserve(el);
          visited.add(el);
          // Keep the initial viewport, restored scroll positions and navigation targets steady.
          // Initial scenes may still animate their decorative, non-LCP elements.
          if (
            entry.boundingClientRect.top < 0 ||
            (initial && el.dataset.motionKind !== 'scene') ||
            el.matches(':focus-within, :target') ||
            el.closest(':target')
          )
            continue;
          const group = el.parentElement;
          if (group && el.dataset.motionKind === 'item') {
            const index = siblings.get(group) ?? 0;
            const delay = compact.matches ? Math.min(index, 2) * 30 : Math.min(index, 3) * 45;
            el.style.setProperty('--motion-delay', `${delay}ms`);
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
