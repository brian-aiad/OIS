import { coverageRedirect } from './src/server/coverage-routing.js';
import { quotzalStaffRedirect, quotzalPublicQuoteRedirect } from './src/server/quotzal-routing.js';
export const config = {
  matcher: ["/((?!api|assets|images|favicon.ico|robots.txt|sitemap.xml).*)"],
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
