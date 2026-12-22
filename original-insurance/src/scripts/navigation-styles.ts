// Warm at most one immutable stylesheet, never a destination document or form.
// Unsupported browsers keep ordinary links and their normal caching behavior.
export function installNavigationStyles() {
  const hint = document.createElement('link');
  if (!hint.relList.supports?.('prefetch') || !document.querySelector('a[data-nav-style]')) return;
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let timer: number | undefined;

  function warm(link: HTMLAnchorElement) {
    const href = link.dataset.navStyle;
    if (
      !href ||
      !/^\/_astro\/[\w.-]+\.css$/.test(href) ||
      !navigator.onLine ||
      document.hidden ||
      connection?.saveData ||
      (connection?.effectiveType && connection.effectiveType !== '4g') ||
      link.origin !== location.origin ||
      link.pathname === '/quote' ||
      link.search ||
      link.hash ||
      link.target ||
      link.hasAttribute('download') ||
      link.hasAttribute('data-quote')
    )
      return;

    listeners.abort();
    window.clearTimeout(timer);
    hint.rel = 'prefetch';
    hint.as = 'style';
    hint.referrerPolicy = 'no-referrer';
    hint.fetchPriority = 'low';
    hint.href = href;
    document.head.append(hint);
  }

  function cancel() {
    window.clearTimeout(timer);
  }
  function schedule(event: Event) {
    if (
      !(event.target instanceof Element) ||
      ('pointerType' in event && event.pointerType !== 'mouse')
    )
      return;
    const link = event.target.closest<HTMLAnchorElement>('a[data-nav-style]');
    if (!link) return;
    cancel();
    // Focusing a link can scroll a different element out from under the mouse.
    // Check the intended link itself, so that pointerout cannot cancel keyboard intent.
    timer = window.setTimeout(() => {
      if (link.matches(':hover, :focus-visible')) warm(link);
    }, 100);
  }
  document.addEventListener('pointerover', schedule, options);
  document.addEventListener('focusin', schedule, options);
  window.addEventListener('pagehide', cancel, options);
  document.querySelector('.menu-toggle')?.addEventListener(
    'click',
    () => {
      const item = document.querySelector<HTMLAnchorElement>(
        '#mobile-nav[open] nav a[data-nav-style]',
      );
      if (item) warm(item);
    },
    options,
  );
}
