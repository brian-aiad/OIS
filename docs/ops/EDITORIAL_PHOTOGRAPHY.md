# Website photography

December 15, 2026. These illustrative photographs come from the free collection under the [Unsplash License](https://unsplash.com/license). Each source page links to the photographer. The website serves local responsive copies from `original-insurance/src/assets/photos/`. These scenes do not identify agency staff, clients, insured properties or affiliated businesses.

| Asset | Original |
| --- | --- |
| article-life.webp | [Photo Cc1RmGnf20E](https://unsplash.com/photos/person-holding-child-walking-on-pathway-Cc1RmGnf20E) |
| article-auto-review.webp | [Photo Cr4PfYt3E_8](https://unsplash.com/photos/cars-on-road-during-daytime-Cr4PfYt3E_8) |
| article-home.webp | [Photo bqUZEAeWuok](https://unsplash.com/photos/holding-house-keys-in-front-of-the-entrance-bqUZEAeWuok) |
| article-earthquake.webp | [Photo NTaMwCblLT4](https://unsplash.com/photos/a-white-wall-with-a-crack-in-it-NTaMwCblLT4) |
| article-flood.webp | [Photo NvzUyc9VifQ](https://unsplash.com/photos/a-flooded-house-with-a-house-NvzUyc9VifQ) |
| article-renters.webp | [Photo wS40ELZROLE](https://unsplash.com/photos/a-woman-moving-boxes-in-a-living-room-wS40ELZROLE) |
| article-term-life.webp | [Photo mtYs85dFFkI](https://unsplash.com/photos/the-bank-of-california-facade-with-columns-mtYs85dFFkI) |
| article-auto.webp | [Photo Zrv97HdAN04](https://unsplash.com/photos/car-side-mirror-showing-car-on-road-during-daytime-Zrv97HdAN04) |
| article-business.webp | [Photo jcav1COVvOc](https://unsplash.com/photos/warehouse-shelving-with-cardboard-boxes-jcav1COVvOc) |
| article-condo.webp | [Photo t0tpZNlkaOU](https://unsplash.com/photos/an-empty-kitchen-with-white-cabinets-and-wood-floors-t0tpZNlkaOU) |
| article-used-car.webp | [Photo vMneecAwo34](https://unsplash.com/photos/cars-parked-on-parking-lot-during-daytime-vMneecAwo34) |
| guide-property.webp | [Photo eDKrWCFn8is](https://unsplash.com/photos/sunny-modern-apartment-living-room-with-balcony-and-kitchen-counter-eDKrWCFn8is) |
| downey-sr22.webp | [Photo LNnmSumlwO4](https://unsplash.com/photos/a-person-sitting-at-a-desk-with-a-calculator-and-a-notebook-LNnmSumlwO4) |

The delivery article retains the brokerage site's existing florist photograph to match its example. The Downey vehicle and home pages reuse the existing editorial collection. The office and city images retain their separate sources and credits. See `src/data/communities.json` for the location photographs.

The Commerce preview uses [Hikki Nagasaki’s photograph](https://commons.wikimedia.org/wiki/File:Facing_west_at_Commerce_station,_February_2022.jpg), resized into a sharing card. The source lists the photograph as public domain. The Santa Fe Springs page and card use [Northwalker’s farmers market photograph](https://commons.wikimedia.org/wiki/File:Santa_Fe_Springs_Farmers_Market_at_City_Hall.jpg) under CC0. Recreate both cards from the app directory with `node scripts/generate-city-cards.mjs`.

## December 20, 2026

- `downey-entrance-clean.webp` is a non-generative retouch of the supplied storefront photograph. The correction removes residue beside the INSURANCE lettering and retains the original sign and doorway. The unedited source remains in `docs/brand-assets/ois-logo-sources/OIS STOREFRONT.png`. The indexing check pins each file separately.
- `guide-riding-gear.webp` uses an AI-generated editorial scene of a parked motorcycle with leather saddlebags. It replaces the former [Unsplash close-up](https://unsplash.com/photos/leather-motorcycle-saddlebags-sit-on-a-bike-cEVHspHqH4I).
- `downey-office.webp` and `downey-consultation.webp` are color-balanced WebP conversions of the actual empty office photographs from `342d8f60^` in `public/images/ois-office-interior-real.jpg` and `public/images/ois-consultation-room-real.jpg`. Exposure, saturation and sharpening were adjusted with Sharp. No furnishings or fixtures were generated. We excluded generated restorations that omitted wall fixtures and removed the old synthetic scenes showing people.
- Commerce displays the credited station photograph at up to its native width. The page adjusts display brightness and contrast for Lynwood and Paramount. Santa Fe Springs now shows the farmers market at City Hall in place of the narrow locomotive photograph.

## December 21, 2026

The shared AI Brain folder `Assets/Brand/OIS_Google_Photos_2026-12-21` contains the approved location photographs and publishing guidance. Use the retouched storefront for the exterior and the balanced office and consultation photographs for interior views. Check the current premises before reuse and avoid duplicate Google uploads. Generated concepts in the separate internal folder change signs or furnishings and are unsuitable for location listings. Google submissions may remain pending review.

## December 23, 2026 · Bilingual editorial scenes

These generated scenes replace the previous stock photos. They illustrate coverage situations and do not document OIS staff, customers, premises or a specific business. Use daylight, natural skin tones and restrained navy accents. Keep the action legible in both mobile and desktop crops. Keep verified place and team photos separate.

- guide-delivery.webp — Driver carrying a package from a van
- guide-auto-review.webp — Driver on a residential street
- guide-proof.webp — Driver checking a card while parked
- guide-certificates.webp — Business owner reviewing a document in a workshop
- downey-business.webp — Café owner preparing cups
