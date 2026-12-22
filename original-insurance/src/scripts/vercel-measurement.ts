import { inject } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';

// Use only the public route stamped into the static document, including for late events.
const publicPath = document.documentElement.dataset.publicPath;
if (publicPath && publicPath === location.pathname) {
  const beforeSend = <T extends { url: string }>(event: T) => ({
    ...event,
    url: location.origin + publicPath,
  });
  inject({ beforeSend });
  injectSpeedInsights({ beforeSend });
}
