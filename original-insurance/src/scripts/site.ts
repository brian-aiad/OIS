import { bindCopy } from './copy-feedback';
import { documentEntry } from './interactions';
import { installNavigationStyles } from './navigation-styles';
import { publicQuoteParams } from '../quote-navigation.js';
import { installSectionMotion } from './section-motion';
import { trackAction } from './analytics';
import { intentRoutes, navigationContext, contextHref } from '../intake/context';

// Keep optional reporting off the initial path. A blocked privacy script must fail closed.
const hostedSite =
  /^(?:www\.)?originalinsurance\.net$/.test(location.hostname) ||
  location.hostname.endsWith('.vercel.app');
if (import.meta.env.PROD && hostedSite) {
  const report = () => {
    if (!window.oisMeasurementAllowed?.()) return;
    void import('./vercel-measurement').catch(() => {
      // Blocking optional scripts must not interrupt navigation or quote recovery.
    });
  };
  if (document.readyState === 'complete') report();
  else window.addEventListener('load', report, { once: true });
}

const referral = navigationContext(location.pathname, location.search);
if (referral.city || referral.language) {
  const selector = referral.city ? 'a[href^="/"]' : 'a[href^="/quote"]';
  document.querySelectorAll<HTMLAnchorElement>(selector).forEach((link) => {
    const href = link.getAttribute('href')!;
    const next = contextHref(href, referral);
    if (next !== href) link.setAttribute('href', next);
  });
}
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
const desktopNav = document.querySelector<HTMLElement>('.desktop-nav');

function isSameTabActivation(event: MouseEvent, link: HTMLAnchorElement) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    (!link.target || link.target === '_self') &&
    !link.hasAttribute('download')
  );
}

if (menu && menuButton && typeof menu.showModal === 'function') {
  const mobile = window.matchMedia('(max-width: 980px)');
  const restoreMenuFocus = () => {
    if (menu.open) return;
    menuButton.setAttribute('aria-expanded', 'false');
    // The browser can finish removing the backdrop and hidden mobile opener after close.
    requestAnimationFrame(() => {
      if (menu.open) return;
      const active = document.activeElement;
      if (active !== document.body && active !== menuButton && !menu.contains(active)) return;
      const destination = mobile.matches
        ? menuButton
        : (desktopNav?.querySelector<HTMLElement>('a[aria-current]') ??
          desktopNav?.querySelector<HTMLElement>('a'));
      if (active !== destination) destination?.focus({ preventScroll: true });
    });
  };
  menuButton.hidden = false;
  if (menuFallback) menuFallback.hidden = true;
  menuButton.addEventListener('click', () => {
    if (menu.open) return;
    menuButton.focus({ preventScroll: true });
    menu.showModal();
    menu.scrollTop = 0;
    menuButton.setAttribute('aria-expanded', 'true');
  });
  menu.querySelector('[data-close-menu]')?.addEventListener('click', () => menu.close());
  menu.addEventListener('close', restoreMenuFocus);
  menu.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (link && isSameTabActivation(event, link)) menu.close();
  });
  mobile.addEventListener('change', ({ matches }) => {
    if (matches || !menu.open) return;
    menu.close();
    restoreMenuFocus();
  });
}

installNavigationStyles();

const recovery = document.querySelector<HTMLElement>('#quote-recovery')!;
const status = recovery.querySelector<HTMLElement>('[data-quote-status]')!;
const retry = recovery.querySelector<HTMLAnchorElement>('[data-quote-retry]')!;
const announcement = document.querySelector<HTMLElement>('[data-quote-announcement]')!;
let quoteTimer: number | undefined;
let lastQuoteLink: HTMLAnchorElement | null = null;

function clearQuoteTimer() {
  window.clearTimeout(quoteTimer);
  quoteTimer = undefined;
}

function hideQuoteRecovery() {
  clearQuoteTimer();
  recovery.hidden = true;
  retry.removeAttribute('href');
  announcement.textContent = '';
}

function showQuoteRecovery(state: 'offline' | 'slow' | 'opening' | 'online') {
  const wasHidden = recovery.hidden;
  const message = status.dataset[state]!;
  if (status.textContent !== message) status.textContent = message;
  recovery.hidden = false;
  const active = document.activeElement;
  if (
    wasHidden &&
    (active === lastQuoteLink ||
      active === document.body ||
      (active === menuButton && menu?.contains(lastQuoteLink)))
  ) {
    status.focus();
  } else if (announcement.textContent !== message) {
    announcement.textContent = message;
  }
}

function startQuoteNavigation(destination: string, link: HTMLAnchorElement | null) {
  clearQuoteTimer();
  lastQuoteLink = link;
  retry.href = destination;
  if (!navigator.onLine) {
    showQuoteRecovery('offline');
    return false;
  }
  if (!recovery.hidden) showQuoteRecovery('opening');
  quoteTimer = window.setTimeout(() => {
    quoteTimer = undefined;
    showQuoteRecovery('slow');
  }, 4000);
  return true;
}

retry.addEventListener('click', (event) => {
  if (!isSameTabActivation(event, retry)) return;
  if (!startQuoteNavigation(retry.href, lastQuoteLink)) event.preventDefault();
});

function dismissQuoteRecovery() {
  hideQuoteRecovery();
  const destination = lastQuoteLink?.getClientRects().length
    ? lastQuoteLink
    : menuButton?.getClientRects().length
      ? menuButton
      : document.querySelector<HTMLElement>('.nav-quote, #main-content');
  destination?.focus({ preventScroll: true });
}

recovery.querySelector('[data-quote-dismiss]')!.addEventListener('click', dismissQuoteRecovery);
recovery.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') dismissQuoteRecovery();
});
window.addEventListener('offline', () => {
  if (quoteTimer !== undefined || !recovery.hidden) {
    clearQuoteTimer();
    showQuoteRecovery('offline');
  }
});
window.addEventListener('online', () => {
  if (!recovery.hidden && status.textContent === status.dataset.offline) {
    showQuoteRecovery('online');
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
  if (!isSameTabActivation(event, link) || link.hasAttribute('data-quote-retry')) return;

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
    '.department-route',
    '.information-group-heading',
    '.locations-hours',
    '.group-title',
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
  const topic = form.querySelector<HTMLSelectElement>('#topic')!;
  const initial = label.textContent;
  const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('#name, #message');
  const controls = form.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >('input,select,textarea');
  const snapshot = (source = form) => JSON.stringify(Object.fromEntries(new FormData(source)));
  // Tabbing can leave only the first line of the message box above the fold.
  form.querySelector('textarea')?.addEventListener('focus', (event) => {
    const field = event.target as HTMLTextAreaElement;
    if (!field.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== field) return;
      const rect = field.getBoundingClientRect();
      if (rect.bottom > window.innerHeight && rect.height < window.innerHeight) {
        field.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
  });
  // WebKit can restore fields before this module runs. Compare against markup defaults,
  // without resetting the customer's actual form or retaining a copy of its inputs.
  let shortcutDraft: string | undefined;
  const blankDraft = (() => {
    const defaults = form.cloneNode(true) as HTMLFormElement;
    defaults.reset();
    const blank = snapshot(defaults);
    if (documentEntry) {
      defaults.querySelector<HTMLSelectElement>('#topic')!.value = documentEntry;
      shortcutDraft = snapshot(defaults);
    }
    return blank;
  })();
  let pending = false;
  const needsWarning = () => {
    const draft = snapshot();
    return (
      pending ||
      status.dataset.state === 'unconfirmed' ||
      status.dataset.state === 'error' ||
      (draft !== blankDraft && draft !== shortcutDraft)
    );
  };
  const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
    if (!needsWarning()) return;
    event.preventDefault();
    event.returnValue = true;
  };
  const syncDraftGuard = () => {
    // Keep drafts on this page only. Do not store contact details in browser storage.
    window.removeEventListener('beforeunload', warnBeforeLeaving);
    if (needsWarning()) window.addEventListener('beforeunload', warnBeforeLeaving);
  };
  // Keep attempted drafts in this page only so restoring an earlier draft also restores its ID.
  const attemptIds = new Map<string, string>();
  let submittedDraft = '';
  let lastReceipt = '';
  const syncDraftState = () => {
    syncDraftGuard();
    if (pending) return;
    if (status.dataset.state === 'success' && snapshot() !== blankDraft) {
      status.dataset.state = 'draft';
      status.textContent = es
        ? 'Nuevo mensaje sin enviar. Referencia del mensaje anterior: ' + lastReceipt + '.'
        : 'New message not sent. Previous message reference: ' + lastReceipt + '.';
    }
    if (status.dataset.state !== 'error') return;
    const draft = snapshot();
    const changed = draft !== submittedDraft && !attemptIds.has(draft);
    const nextLabel = changed ? initial : es ? 'Reintentar envío' : 'Try again';
    if (label.textContent !== nextLabel) label.textContent = nextLabel;
    const message = changed
      ? es
        ? 'No se confirmó el envío anterior. Al enviar estos cambios, se iniciará un nuevo mensaje.'
        : 'The previous message was not confirmed. Sending these changes starts a new message.'
      : es
        ? 'No pudimos confirmar la recepción. Sus datos siguen aquí. Puede reintentar el mismo envío.'
        : "We couldn't confirm receipt. Your details are still here. You can retry the same message.";
    if (status.textContent !== message) status.textContent = message;
  };
  fields.forEach((field) => field.addEventListener('input', () => field.setCustomValidity('')));
  form.addEventListener('input', syncDraftState);
  form.addEventListener('change', syncDraftState);
  // A fresh history document can recover native inputs without the in-memory receipt.
  // Keep only an uncertainty flag on this entry. Never store draft values or attempt IDs.
  const markUnconfirmed = (value: boolean) => {
    try {
      const entry = { ...history.state };
      if (value) entry.oisUnconfirmed = true;
      else delete entry.oisUnconfirmed;
      history.replaceState(entry, '');
    } catch {
      // Restricted history must not prevent sending or showing the actual result.
    }
  };
  if (history.state?.oisUnconfirmed) {
    status.dataset.state = 'unconfirmed';
    status.textContent = es
      ? 'No se pudo confirmar el envío anterior. Antes de enviar otro mensaje, llame a la oficina para verificar si lo recibió.'
      : 'The previous message was not confirmed. Before sending another message, call the office to check whether it arrived.';
  }
  window.addEventListener('pageshow', () => {
    syncDraftState();
    // Some browsers restore their native field values after pageshow.
    setTimeout(syncDraftState, 0);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (pending || button.disabled) return;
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
    submittedDraft = snapshot();
    pending = true;
    syncDraftGuard();
    // Retain the submit button's focus while guarding keyboard and pointer re-submission.
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    label.textContent = es ? 'Enviando…' : 'Sending…';
    markUnconfirmed(true);
    status.dataset.state = 'pending';
    status.textContent = es
      ? 'Enviando su mensaje… Espere la confirmación.'
      : 'Sending your message… Waiting for confirmation.';
    backup.hidden = true;
    // Keep the submitted snapshot stable while a response is in flight.
    controls.forEach((el) => {
      el.disabled = true;
    });
    try {
      const id = attemptIds.get(submittedDraft) ?? crypto.randomUUID();
      attemptIds.set(submittedDraft, id);
      const response = await fetch(form.action, {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        referrerPolicy: 'strict-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...values, id }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true || result.reference !== id)
        throw Error('No matching receipt');
      const ref = id.slice(0, 8).toUpperCase();
      markUnconfirmed(false);
      // After confirmation, selecting proof again starts a new message.
      shortcutDraft = undefined;
      lastReceipt = ref;
      submittedDraft = '';
      attemptIds.clear();
      form.reset();
      topic.dispatchEvent(new Event('change'));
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
    } finally {
      label.textContent = initial;
      button.removeAttribute('aria-disabled');
      button.removeAttribute('aria-busy');
      controls.forEach((el) => {
        el.disabled = false;
      });
      pending = false;
      syncDraftState();
    }
    if (status.dataset.state === 'success') {
      trackAction('contact_message_sent');
      trackAction('contact_submit');
    }
  });
  button.disabled = false;
  backup.hidden = status.dataset.state !== 'unconfirmed';
  document.querySelector<HTMLElement>('.contact-required-note')!.hidden = false;
  form.dataset.ready = 'true';
  syncDraftGuard();
}

const addressButton = document.querySelector<HTMLButtonElement>('[data-copy-address]');
const copyStatus = document.querySelector<HTMLElement>('#copy-status');
if (addressButton?.dataset.copyAddress && copyStatus) {
  bindCopy(
    addressButton,
    copyStatus,
    addressButton.dataset.copyAddress,
    document.documentElement.lang === 'es' ? 'Dirección copiada.' : 'Address copied.',
  );
}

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
