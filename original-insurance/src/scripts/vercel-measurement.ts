import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

// Use only the public route stamped into the static document, including for late events.
const publicPath = document.documentElement.dataset.publicPath;
if (publicPath && publicPath === location.pathname && window.oisMeasurementAllowed?.()) {
  const beforeSend = <T extends { url: string }>(event: T) =>
    window.oisMeasurementAllowed?.()
      ? {
          ...event,
          url: location.origin + publicPath,
        }
      : null;
  inject({ beforeSend });
  injectSpeedInsights({ beforeSend });
}
