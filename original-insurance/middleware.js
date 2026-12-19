import { coverageRedirect } from './src/server/coverage-routing.js';
import { quotzalStaffRedirect, quotzalPublicQuoteRedirect } from './src/server/quotzal-routing.js';
export const config = {
  // Content-hashed Astro bundles are static assets, like /assets and /images.
  matcher: ["/((?!api|assets|_astro/|images|favicon.ico|robots.txt|sitemap.xml).*)"],
};

export default function middleware(request) {
  const quote = quotzalPublicQuoteRedirect(request);
  if (quote) return quote;
  const staff = quotzalStaffRedirect(request);
  if (staff) return staff;
  const coverage = coverageRedirect(request);
  if (coverage) return coverage;
  const url = new URL(request.url);

  if (!url.searchParams.has("q")) {
    return undefined;
  }

  url.searchParams.delete("q");
  return Response.redirect(url, 308);
}
