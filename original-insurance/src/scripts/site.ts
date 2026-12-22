import './interactions';
import { installNavigationStyles } from './navigation-styles';
import { publicQuoteParams } from '../quote-navigation.js';
import { installSectionMotion } from './section-motion';
import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

const hostedSite =
  /^(?:www\.)?originalinsurance\.net$/.test(location.hostname) ||
  location.hostname.endsWith('.vercel.app');
if (import.meta.env.PROD && hostedSite && !document.documentElement.dataset.measurement) {
  const beforeSend = <T extends { url: string }>(event: T) => ({
    ...event,
    url: event.url.split(/[?#]/)[0],
  });
  inject({ beforeSend });
  injectSpeedInsights({ beforeSend });
}

import { trackAction } from './analytics';
import { intentRoutes, navigationContext, contextHref } from '../intake/context';
const referral = navigationContext(location.pathname, location.search);
document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]').forEach((link) => {
  link.setAttribute('href', contextHref(link.getAttribute('href')!, referral));
});
if (intentRoutes[location.pathname])
  trackAction('coverage_view', { coverage: intentRoutes[location.pathname].type });
document.addEventListener('click', (event) => {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  const scheme = link?.getAttribute('href')?.split(':')[0];
  if (link && scheme && ['tel', 'mailto'].includes(scheme)) {
    const placement = link.closest('.mobile-actions')
      ? 'mobile'
      : link.closest('header')
        ? 'header'
        : link.closest('footer')
          ? 'footer'
          : link.closest('.home-hero,.page-hero')
            ? 'hero'
            : location.pathname === '/es'
              ? 'spanish'
              : location.pathname.startsWith('/insurance/') ||
                  location.pathname.startsWith('/es/seguros/')
                ? 'city'
                : 'content';
    if (scheme === 'tel') trackAction('phone_click', { placement });
    trackAction('contact_click', {
      placement,
      contact_method: scheme === 'tel' ? 'phone' : 'email',
    });
  }
});

const menu = document.querySelector<HTMLDialogElement>('#mobile-nav');
const menuButton = document.querySelector<HTMLButtonElement>('button.menu-toggle');
const menuFallback = document.querySelector<HTMLElement>('[data-menu-fallback]');
if (menu && menuButton && typeof menu.showModal === 'function') {
  menuButton.hidden = false;
  if (menuFallback) menuFallback.hidden = true;
}
menuButton?.addEventListener('click', () => {
  menu?.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
});
document.querySelector('[data-close-menu]')?.addEventListener('click', () => menu?.close());
menu?.addEventListener('close', () => {
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.focus();
});
menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => menu.close()));

installNavigationStyles();

const recovery = document.querySelector<HTMLElement>('#quote-recovery')!;
const status = recovery.querySelector<HTMLElement>('[data-quote-status]')!;
const retry = recovery.querySelector<HTMLAnchorElement>('[data-quote-retry]')!;
let quoteTimer: number | undefined;
let lastQuoteLink: HTMLAnchorElement | null = null;

function hideQuoteRecovery() {
  window.clearTimeout(quoteTimer);
  quoteTimer = undefined;
  recovery.hidden = true;
  retry.removeAttribute('href');
}

function showQuoteRecovery(offline: boolean) {
  status.textContent = offline ? status.dataset.offline! : status.dataset.slow!;
  recovery.hidden = false;
  if (
    offline ||
    document.activeElement === lastQuoteLink ||
    document.activeElement === document.body
  )
    status.focus();
}

function startQuoteNavigation(destination: string, link: HTMLAnchorElement | null) {
  hideQuoteRecovery();
  lastQuoteLink = link;
  retry.href = destination;
  if (!navigator.onLine) {
    showQuoteRecovery(true);
    return false;
  }
  quoteTimer = window.setTimeout(() => showQuoteRecovery(false), 4000);
  return true;
}

retry.addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  if (!startQuoteNavigation(retry.href, lastQuoteLink)) event.preventDefault();
});
recovery.querySelector('[data-quote-dismiss]')!.addEventListener('click', () => {
  hideQuoteRecovery();
  if (lastQuoteLink?.getClientRects().length) lastQuoteLink.focus();
  else menuButton?.focus();
});
window.addEventListener('offline', () => {
  if (quoteTimer !== undefined || !recovery.hidden) {
    window.clearTimeout(quoteTimer);
    showQuoteRecovery(true);
  }
});
window.addEventListener('pageshow', hideQuoteRecovery);
window.addEventListener('pagehide', hideQuoteRecovery);
// Campaign pages can change the target after load. Read the final link on click.
document.addEventListener('click', (event) => {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.origin !== location.origin || link.pathname !== '/quote') return;
  trackAction('quote_open', {
    coverage: new URL(link.href).searchParams.get('type') || '',
    placement: link.closest('header')
      ? 'header'
      : link.closest('footer')
        ? 'footer'
        : link.closest('.mobile-actions')
          ? 'mobile'
          : link.closest('[data-coverage-explorer]')
            ? 'explorer'
            : link.closest('[data-markets]')
              ? 'markets'
              : location.pathname === '/es'
                ? 'spanish'
                : location.pathname.startsWith('/insurance/') ||
                    location.pathname.startsWith('/es/seguros/')
                  ? 'city'
                  : link.closest('.home-hero,.page-hero')
                    ? 'hero'
                    : 'content',
  });

  // Keep other activation modes and the no-JS link native. Read the final campaign
  // choice once, and only accelerate the same-tab navigation on the public OIS site.
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    (link.target && link.target !== '_self') ||
    link.hasAttribute('download') ||
    link.hasAttribute('data-quote-retry')
  )
    return;

  const direct =
    document.documentElement.dataset.directQuotes === 'enabled' &&
    location.origin === 'https://originalinsurance.net';
  const destination = direct
    ? new URL('https://quotzal.com/f/original-insurance')
    : new URL(link.href);
  if (direct) destination.search = publicQuoteParams(new URL(link.href).searchParams).toString();
  if (!startQuoteNavigation(destination.href, link)) {
    event.preventDefault();
    return;
  }
  if (!direct) return;

  const original = link.getAttribute('href')!;
  const originalPolicy = link.getAttribute('referrerpolicy');
  link.referrerPolicy = 'no-referrer';
  link.href = destination.href;
  window.setTimeout(() => {
    if (link.href !== destination.href) return;
    link.setAttribute('href', original);
    if (originalPolicy === null) link.removeAttribute('referrerpolicy');
    else link.setAttribute('referrerpolicy', originalPolicy);
  }, 0);
});
window.addEventListener('openQuoteModal', () => {
  if (startQuoteNavigation(new URL('/quote', location.origin).href, null))
    location.assign('/quote');
});
document.querySelectorAll<HTMLDialogElement>('dialog').forEach((dialog) =>
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  }),
);

// One shared language-neutral map covers every public template. Components own their
// interactive state and illustrations. Only non-positioning elements move on entry.
installSectionMotion({
  scene: [
    '[data-reveal]',
    '.coverage-explorer',
    '.coverage-diagram',
    '.customer-stories-heading',
    '.guide-preparation',
    '.original-history-line > li',
    '.broker-steps > li',
  ].join(','),
  art: [
    '.page-hero-image',
    '.broker-policy-art',
    '.information-help-art',
    '.guide-preparation-heading figure',
    '.contact-quote-note figure',
    '[data-motion="art"]',
  ].join(','),
  photo:
    '.product .opening .photo, .journal-lead > picture, .journal-lead > img, .contact-workspace figure:has(img), [data-motion="photo"]',
  item: [
    '.quote-start a',
    '.city-choices a',
    '.coverage-feature-grid > a',
    '.coverage-tile',
    '.service-related-options > a',
    '.area-city-links a',
    '.members > li',
    '.place-guide',
    '.journal-row',
    '.journal-year',
    '.contact-channels > a',
    '.ready-list > li',
    '.journal-checklist > li',
    '.related .actions > a',
    '.additional-services > article',
    '.coverage-directory > div',
    '.guide-chapter > summary',
    '.faq-group details > summary',
    '.directory-group article',
    '.carrier-line > *',
    '.coverage-rows > .coverage-row',
    '.reading-grid > a',
    '.neighbor > a',
    '.guide-quick-paths > a',
    '.faq-list > details > summary:not(.faq-group summary)',
    '.policy-tasks > a',
    '[data-motion="item"]',
  ].join(','),
  heading:
    'main h1:not(.home-hero h1), main h2:not(.sr-only, details h2, .coverage-tile h2, .journal-row h2), [data-motion="heading"]',
  copy: [
    '.product .opening .intro',
    '.guide-finder > label',
    '.catalog-office .policy-note',
    '.journal-deck',
    '.journal-credit',
    '.cta-actions',
    '.field-note',
    '.takealong',
    '.compare-tool .sheet',
    '.footer-opening',
    '.local-office',
    '.information-help > p',
    '.locations-prepare > p',
    '.locations-hours > p',
    '.locations-practical > p',
    '.original-story-heading > p',
    '.contact-quote-note > p',
    '.locations-map-column .locations-map-caption',
    '.product .reading',
    '[data-motion="copy"]',
  ].join(','),
});

const form = document.querySelector<HTMLFormElement>('#contact-form');
if (form) {
  const es = form.closest('[lang]')?.getAttribute('lang') === 'es';
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const label = button.querySelector('span')!;
  const status = document.querySelector<HTMLElement>('#form-status')!;
  const backup = form.querySelector<HTMLElement>('#contact-backup')!;
  const initial = label.textContent;
  const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('#name, #message');
  // Keep the receipt in memory only. A response lost after acceptance can be retried safely.
  let attempt: { body: string; id: string } | undefined;
  fields.forEach((field) => field.addEventListener('input', () => field.setCustomValidity('')));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    for (const field of fields)
      field.setCustomValidity(
        field.value.trim()
          ? ''
          : es
            ? 'Escriba algo más que espacios.'
            : 'Please enter more than spaces.',
      );
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get('botcheck')) return;
    const values = {
      ...Object.fromEntries(data),
      locale: es ? 'es' : 'en',
      consent: data.has('consent'),
    };
    const body = JSON.stringify(values);
    button.disabled = true;
    label.textContent = es ? 'Enviando…' : 'Sending…';
    form.setAttribute('aria-busy', 'true');
    status.textContent = '';
    status.removeAttribute('data-state');
    backup.hidden = true;
    // Avoid clearing new edits while a slow submission is in flight.
    const controls = form.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input,select,textarea');
    controls.forEach((el) => {
      el.disabled = true;
    });
    try {
      if (attempt?.body !== body) attempt = { body, id: crypto.randomUUID() };
      const response = await fetch(form.action, {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'strict-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...values, id: attempt.id }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true || result.reference !== attempt.id)
        throw Error('No matching receipt');
      const ref = attempt.id.slice(0, 8).toUpperCase();
      attempt = undefined;
      form.reset();
      status.dataset.state = 'success';
      status.textContent = es
        ? 'Mensaje recibido. Su referencia es ' +
          ref +
          '. Revisaremos su mensaje en horario de oficina.'
        : 'Message received. Your reference is ' +
          ref +
          '. Our office will review your message during business hours.';
    } catch {
      status.dataset.state = 'error';
      backup.hidden = false;
      status.textContent = es
        ? 'No pudimos confirmar la entrega. Sus datos siguen aquí. Puede volver a intentarlo.'
        : "We couldn't confirm receipt. Your details are still here. You can try again.";
    } finally {
      label.textContent = initial;
      form.removeAttribute('aria-busy');
      controls.forEach((el) => {
        el.disabled = false;
      });
      button.disabled = false;
      status.focus();
    }
    if (status.dataset.state === 'success') {
      trackAction('contact_message_sent');
      trackAction('contact_submit');
    }
  });
  button.disabled = false;
  backup.hidden = true;
  document.querySelector<HTMLElement>('.contact-required-note')!.hidden = false;
  form.dataset.ready = 'true';
}

document
  .querySelector<HTMLButtonElement>('[data-copy-address]')
  ?.addEventListener('click', async (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const status = document.querySelector<HTMLElement>('#copy-status');
    const es = document.documentElement.lang === 'es';
    try {
      await navigator.clipboard.writeText(button.dataset.copyAddress ?? '');
      if (status) status.textContent = es ? 'Dirección copiada.' : 'Address copied.';
    } catch {
      if (status)
        status.textContent = es
          ? 'Seleccione la dirección de arriba para copiarla manualmente.'
          : 'Could not copy. Select the address above to copy it manually.';
    }
  });

import './quote';

// A static set of linked coverage panels becomes a keyboard-operable tab interface.
document.querySelectorAll<HTMLElement>('[data-coverage-explorer]').forEach((explorer) => {
  const tablist = explorer.querySelector<HTMLElement>('.explorer-tabs')!;
  const tabs = [...explorer.querySelectorAll<HTMLButtonElement>('[data-coverage-tab]')];
  const panels = [...explorer.querySelectorAll<HTMLElement>('[data-coverage-panel]')];
  tablist.hidden = false;
  tablist.setAttribute('role', 'tablist');
  const mobileTabs = matchMedia('(max-width: 760px)');
  const orient = () =>
    tablist.setAttribute('aria-orientation', mobileTabs.matches ? 'horizontal' : 'vertical');
  orient();
  mobileTabs.addEventListener('change', orient);
  explorer.dataset.enhanced = '';
  const select = (index: number) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', tab.id);
      panels[i].hidden = i !== index;
      panels[i].classList.toggle('coverage-selected', i === index);
    });
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      let next: number;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
        next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });
  });
  const followTopic = () => {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex((panel) => !!target && panel.contains(target));
    if (index >= 0) {
      select(index);
      explorer.scrollIntoView({ block: 'start' });
    }
  };
  select(0);
  if (location.hash) followTopic();
  window.addEventListener('hashchange', followTopic);
});

// All market groups remain visible and indexable without JavaScript.
document.querySelectorAll<HTMLElement>('[data-markets]').forEach((section) => {
  const filters = section.querySelector<HTMLElement>('.market-filters');
  if (!filters) return;
  filters.hidden = false;
  const initial = section.dataset.marketDefault || 'all';
  filters
    .querySelectorAll<HTMLButtonElement>('[data-market]')
    .forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.market === initial)),
    );
  section.querySelectorAll<HTMLElement>('[data-market-group]').forEach((group) => {
    group.hidden = initial !== 'all' && group.dataset.marketGroup !== initial;
  });
  filters.querySelectorAll<HTMLButtonElement>('[data-market]').forEach((button) =>
    button.addEventListener('click', () => {
      filters
        .querySelectorAll('button')
        .forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      section.querySelectorAll<HTMLElement>('[data-market-group]').forEach((group) => {
        group.hidden =
          button.dataset.market !== 'all' && group.dataset.marketGroup !== button.dataset.market;
      });
      trackAction('carrier_section_interaction', { category: button.dataset.market! });
    }),
  );
});

document
  .querySelectorAll('[data-spanish]')
  .forEach((link) => link.addEventListener('click', () => trackAction('spanish_switch')));
document
  .querySelectorAll('a[href*="maps.google.com"], a[href*="google.com/maps"]')
  .forEach((link) => link.addEventListener('click', () => trackAction('directions_click')));

// Jump links open server-rendered guide chapters before moving focus.
function openGuideHash() {
  const id = location.hash.slice(1);
  if (!/^guide-\d+$/.test(id)) return;
  const chapter = document.getElementById(id);
  if (chapter instanceof HTMLDetailsElement) {
    chapter.open = true;
    chapter.scrollIntoView({ block: 'start' });
  }
}
window.addEventListener('hashchange', openGuideHash);
if (location.hash) openGuideHash();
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
