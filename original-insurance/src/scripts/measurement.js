// Use the public canonical, never the visitor's URL or query string.
const pageLocation = document.querySelector('link[rel="canonical"]')?.href;
// An error page may have a private or arbitrary address, even without a query.
const publicPath = document.documentElement.dataset.publicPath;
const knownPath =
  pageLocation &&
  new URL(pageLocation).pathname === location.pathname &&
  (publicPath === location.pathname || location.pathname === '/quote');

// A restored document can miss storage events. Check the preference again at dispatch.
function preference() {
  try {
    if (
      window.navigator?.globalPrivacyControl === true ||
      window.navigator?.doNotTrack === '1' ||
      window.doNotTrack === '1'
    )
      return 'browser';
    if (knownPath && window.localStorage.getItem('ois-measurement') !== 'off') return 'on';
  } catch {
    // Storage may become inaccessible after this page has opened.
  }
  return 'off';
}

// Once stopped, never replay this document's commands. Re-enable on a fresh page.
let stopped = false;
function refreshMeasurement(event) {
  const mode = preference();
  const data = document.documentElement.dataset;
  const changed = data.measurement !== mode;
  if (changed) data.measurement = mode;
  if (
    !stopped &&
    (mode !== 'on' || (event?.key === 'ois-measurement' && event.newValue === 'off'))
  ) {
    stopped = true;
    window['ga-disable-G-ZDREMBRV97'] = true;
    if (Array.isArray(window.dataLayer)) window.dataLayer.length = 0;
  }
  if (changed) window.dispatchEvent?.(new Event('ois:measurement-change'));
  return !stopped && mode === 'on';
}
window.oisMeasurementAllowed = refreshMeasurement;
for (const name of ['storage', 'pageshow', 'focus', 'visibilitychange']) {
  window.addEventListener?.(name, refreshMeasurement);
}
if (refreshMeasurement()) {
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      // Preserve the Google tag command format for config and conversion events.
      if (refreshMeasurement()) window.dataLayer.push(arguments);
    };
  let referrer = '';
  try {
    const url = new URL(document.referrer);
    referrer = url.origin;
  } catch {
    /* An empty referrer is valid for direct visits. */
  }
  // Strip query strings before the tag can observe them. Never put quote answers in events.
  window.gtag('set', { page_location: pageLocation, page_referrer: referrer });
  window.gtag('js', new Date());
  // Accept only known public campaign identities, never arbitrary URL values.
  const params = new URLSearchParams(location.search);
  const source = params.get('utm_source');
  const campaignName = params.get('utm_campaign');
  let campaign = {};
  if (source === 'bing' && campaignName === 'bing_places') {
    campaign = {
      campaign_source: 'bing',
      campaign_medium: 'organic',
      campaign_name: 'bing_places',
    };
  } else if (source === 'linkedin') {
    campaign = {
      campaign_source: 'linkedin',
      campaign_medium: 'social',
      campaign_name: campaignName === 'downey_office' ? 'downey_office' : 'linkedin_page',
    };
  } else if (
    (source === 'facebook' || source === 'instagram') &&
    params.get('utm_medium') === 'organic_social' &&
    (campaignName === 'ois_profile' ||
      (source === 'facebook' && campaignName === 'ois_downey_winter'))
  ) {
    campaign = {
      campaign_source: source,
      campaign_medium: 'organic_social',
      campaign_name: campaignName,
    };
  } else if (source === 'google' && campaignName === 'ois_coverage') {
    campaign = {
      campaign_source: 'google',
      campaign_medium: 'organic',
      campaign_name: 'ois_coverage',
    };
  }
  window.gtag('config', 'G-ZDREMBRV97', {
    ...campaign,
    page_location: pageLocation,
    page_referrer: referrer,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  // Fetch the tag asynchronously once the document is ready, not four seconds after load.
  // Visitors may tap to call and leave before the old timer ran.
  if (/^(?:www\.)?originalinsurance\.net$/.test(location.hostname)) {
    const loadTag = () => {
      if (!refreshMeasurement()) return;
      const script = document.createElement('script');
      script.async = true;
      script.fetchPriority = 'low';
      script.referrerPolicy = 'no-referrer';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=G-ZDREMBRV97';
      document.head.appendChild(script);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', loadTag, { once: true });
    } else {
      loadTag();
    }
  }
}
