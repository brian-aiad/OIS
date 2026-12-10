# Local search and call baseline

Search Console, September 7 to December 7, 2026: Lynwood 641 impressions, 0 clicks, average position 18.0; Pico Rivera 312 impressions, 0 clicks, average position 22.8. These are page-level metrics, not map-grid rankings. The Lynwood result had substantial auto and quote-specific exposure. The Pico Rivera page supports auto and renters; the new renters button selects Home & renters rather than the auto flow. Keep the address honest: the office is in Downey, not in either service-area city.

November Business Profile email baseline: 325 views, 3 call-button clicks, 3 website clicks. A tap is not a connected call. GA4 showed no organic overview data for November 10 to December 7, and its only configured key event was purchase. Before using GA4 as a scorecard, verify live collection first, then measure phone taps separately from connected, qualified and quoted calls in office records. Count accepted quote requests separately from form opens and starts. Compare 28 days after release with the preceding 28 days and check impressions and clicks by landing page, not a single rank screenshot.

Release checks:
1. Verify the selected production quote provider loads and routes quotes correctly before sending additional website traffic. Legacy configuration returned HTTP 500 and the proposed Quotzal form returned 404 on December 9. A page shell responding HTTP 200 is not a successful form.
2. Verify the public guide, three call-first landing pages, source attribution from a fresh mobile click, and correct quote fallback. Make no test calls or test submissions without the office authorizing the test method.
3. Verify one phone_click event per tap via Google Tag Assistant, including the quote header, outage card and footer. Do not add contact_click to phone_click totals. Compare connected and qualified calls with office call logs. After a quote provider is verified, run the separately approved Pico Rivera Rent-to-staff acceptance check.

No advertising is needed for this verification pass. No fake reviews, artificial clicks, tracking phone number swap, or near-duplicate city pages.
