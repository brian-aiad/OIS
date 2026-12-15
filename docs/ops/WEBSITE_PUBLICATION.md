# Bilingual website publication

Use the release steps in [AI workflow](../AI_WORKFLOW.md). Keep the public site release separate from private operations work. Only `bash scripts/deploy.sh` at the repository root publishes production.

## Check the deployed pages

After the release script passes, keep the same `dist` directory. Run the following from `original-insurance`.

```sh
node scripts/qa-production-links.mjs ../output/live-audit.json
```

The script compares the deployed sitemap and public HTML with the build, tests the paired language links and index directives, checks internal paths and fragments, flags orphan pages, and checks the office details, card, social profile, assets and quote redirects. Quote checks stop at the redirect. No lead is submitted. Run with Chrome available and a connection to the public site.

The report records the shortest number of links from each language's homepage. The check walks the English and Spanish sites separately and rejects disconnected clusters. Each visible footer language switch must point to the matching page. It also checks for missing or duplicate descriptions.

The adjacent `.links` inventory contains outbound URLs for separate review. Some third-party sites limit automated requests. Record those results separately. A live page, a crawler submission and a search engine's indexing decision are distinct. Use current URL Inspection evidence for the last one.

## Market names and artwork

The [Aegis General Insurance Agency](https://www.aegisgeneral.com/) logo uses its [full-color transparent artwork](https://cdn.prod.website-files.com/681d02cc1e34a76ca16910b9/681d06c5e2365ad1b42af70d_AegisGeneralInsuranceAgency_color.svg), rendered at 550 pixels wide for responsive delivery. Preserve the original aspect ratio, colors and clear space.

[California FAIR Plan](https://www.cfpnet.com/about-fair-plan/) and [Integrated Specialty Coverages](https://www.iscmga.com/exclusive-programs/) appear by name. The directory lists insurance markets, including intermediaries. It does not guarantee that a given company writes a particular policy. Keep unapproved logos as names and confirm the relationship and line of business before listing a new market. Do not publish private evidence or appointment records.
