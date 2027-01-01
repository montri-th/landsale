# CityMETER Land for Sale — rules for whoever changes this repository

Started 2027-01-01 (release 0.1.0), at the owner's request: the first of four demos of property on offer (land for sale, condominiums for sale, condominiums for rent, houses for sale).

This repository is the “listings by district” kind of the CityMETER demo family: the code of CityMETER · Shophouse for Sale (montri-th/shophousesale) carried to plots of land with the demo hub's recipe (montri-th/CityMETER `docs/new-demo/STARTER.md`): the same layout, camera, panels, map code and family rules. What belongs to this dataset is in `js/dataset.js`, `js/model.js`, `js/plots.js`, `scripts/dataset.json`, `data/` and the documents.

## Family rules

- LDS 0.9.7 (v0.9.7-owner.1, standalone-0.9.7-r1, color-srgb-10, SHA-256 d3085cbc…5432d96) and the map-first CityMETER layout. Colours come only from `assets/theme.css` and `js/scales.js`; never approximate a value by eye.
- Colour scales always use all 41 LDS samples. `js/scales.js` takes the LDS `count` and `price` LUTs unchanged. A count takes the sample of its rank among the values being read; a price takes its sample on ONE ramp built from every counted listing of the file (`buildFixedRamp`), so the same price has the same colour on areas, marks, tags, lists and the chart, whatever is filtered. The legend says ต่ำ / สูง (lower / higher), never cheap or dear. The same HEX on both themes; no opacity on a data colour; zero is a measured fact, never a level; missing is never zero.
- Focus + quiet: detail only for the focused part; the rest stays visible but quiet.
- One marker is one record; never aggregate listings.
- Secondary items (credits, labels, counters, badges, the legend) never cover or pull attention from the content.
- Every page is bilingual TH/EN (`<meta name="citymeter:languages" content="th en">`, `js/lang.js`, `js/lang-en.js`, `js/words.js`). Names come from the data's own English (provinces, districts, stations, and roads where OpenStreetMap has one). Before a release, walk the English page and read `window.__citymeterI18n.missing`.
- Discovery: every page carries `<meta name="robots" content="noindex, nofollow">`; no robots.txt block, no sitemap, no canonical to landometer.com (`tests/discovery-and-group.test.js`).
- Area for Thai readers is ไร่ or ตร.กม., never hectares.
- Every figure carries dataset · source · date · boundary: each view ends with exactly one provenance line (`js/panel.js`), which also names the source of the area context when it shows.
- Charts: matrix cells are equal in size; only the number and its colour carry meaning. No CSV download control. No decorative brackets or coloured left rails. Visible focus everywhere.
- Review actual Thai and English at desktop and 393 px in light and dark before claiming a change is done; local renders are not proof of a live release — run `npm run verify:live` and look at the live page.
- Anything that needs editing in the research sheet or the dataset registry is done there by the research team, then re-exported and rebuilt with `scripts/build-data.py`; never patch `data/` by hand.
- Public files, commits and pull requests never quote the owner (write “at the owner's request”), never carry a sheet or Drive id, a production API address, a credential or a person's data.

## This dataset

- One row = one plot offered for sale on a public listing site, on the day it was listed. Never write a vacant plot, a plot “still available”, a transaction, a market price or a valuation. Asking price = ราคาที่ขอ.
- **Price per square wah** = the price of the whole plot ÷ the size the listing states. `scripts/build-data.py` stops when the sheet's own figure differs. A row outside the plausible range (`range` in `scripts/dataset.json`) is shown and is in no median (`odd`).
- **Compare within one band of plot size.** Small plots ask far more per square wah than large ones, so a sentence that sets one place against another goes through `likeForLike` (`js/price-compare.js`), says its range and is labelled ข้ออนุมาน / Inference. When the range includes “no difference”, the page says it cannot be told.
- **Asking prices over time** (`data/history.json`, `scripts/build-history.py`): offers of an earlier half-year are those still showing when the sheet was read. Never draw them as a history of prices, never carry the line forward, and never join it to the official index.
- **The point is the seller's.** It was checked to lie in the district the listing names, nothing more. A point from a map search link is approximate: hollow mark, no circle.
- **The dashed circle** (`js/plots.js`) has the area the listing states. It is not the plot's shape or its boundary: say so wherever it is drawn. Never draw a plot's outline from a listing.
- **Roads and stations** are straight-line distances from the seller's point (`scripts/measure-access.py`). Never write that a plot fronts a road, has a way in, or is a walk away.
- **Rights.** Only sites whose terms were read and hold no ban on using listing data are shown (`sites`); no site has given written permission. Every listing names its site and leads back to its page. Sites that ask for permission first, or forbid collecting, are plain links (`refer`) and none of their data is used. A site whose robots.txt asks programs to stay out is left out (`left`).
- **Never published:** titles and text of listings, addresses and landmarks, telephone numbers, names of sellers and agents, photographs. `tests/data.test.js` looks for them.
- The 0.8 multiplier some use on an asking price is an assumption: it is not in the data and not on the page.
- What the page does not know it says: way in, encumbrances, zoning colour, flooding, expropriation. The checks before a deposit (`data/checklist.json`) lead to the offices' own pages.
- A listing whose page is gone or says it has expired is neither shown nor counted; pages are opened again every data round, the oldest first.

## Shared shell

- `js/shell/` is citymeter-shell 0.14.0 (`js/shell/manifest.json`), the same bytes as in every other demo. Never edit it in one repository: change it in every repository that carries it and rebuild the manifest from the bytes (`tests/shell.test.js`, the same file everywhere, checks each hash). `navigation.css`, `market.css`, `subareas.css`, `trend.css` and the control font are shared bytes too.
- The register is read in parts (`js/shell/parts.js`): the first file has every listing with what a search, a list and a median need; exact points, addresses of the source pages and distances come for the area on view. The file in this repository is whole; the site that publishes it cuts it.
- The scene is of the family `ground` (`js/look.js` → `js/shell/scene.js`): an opened plot is seen from above, its circle on the ground, with the buildings round it solid.
- When the page is left, one line of numbers goes to the site itself (`js/shell/count.js`; vocabulary in `js/shell/tally.js`): never a name, a text, an address or a code for a reader.
- Every optional file has an entry in `PARTIAL` (`js/app.js`) and its failure calls `partial(key)`.
- On the CityMETER Pages site the modules are also served from a versioned path with a one-year cache: never give a module an address relative to the page; keep data fetches relative. That site sends a Content-Security-Policy: a new outside host must be added there first.

## Release

- One cache tag `?v=YYYYMMDD-rN` on every entry of `index.html` (and through its import map on every module), together with `package.json` version, `design-intent.json` and `handoff/product-brief.json`. A new module must be added to the import map (`tests/release.test.js`).
- A new export of the sheet: `scripts/measure-access.py`, `scripts/build-history.py`, `scripts/build-data.py`, then `npm run build:docs` (it writes the figures into README.md, DATA_METHOD.md, PRODUCT_STATEMENT.md, llms.txt and `handoff/product-brief.json`; `tests/release.test.js` fails while they are out of step), then the tests. Never type a figure of the data into those files.
- `npm test`, then `node <hub>/scripts/check-new-demo.mjs . --family <another demo>`.
- A merge into `main` publishes: it needs the owner's approval each time.
- The page and the documents it opens have no link to GitHub (`tests/no-github-link.test.js`).

- Since release 0.1.1 (2027-01-01): citymeter-shell 0.15.0. `mapTrouble` in `js/shell/maplibre-guard.js` turns the error of a map that cannot start into a sentence a reader understands (no WebGL, no memory, no file); `js/shell/market.js` takes its section and its strip away where the site holds no market files (a 404), instead of waiting for them, and says where the register of a kind does not reach (`beyond`), round a point as well: a few known places there are never read as few places; `js/shell/coming.js` is the new block “What opens, grows or closes”: it reads Administrative Area's `data/market/coming.json` (`citymeter-coming/1`) for the open area or within 5 km of the open point, keeps being built, announced, put off and past its date apart, and adds nothing up into a score or a forecast.
- Since release 0.1.2 (2027-01-01): citymeter-shell 0.16.0. `js/shell/datasets.js` lists Condo for Sale (`condosale`), Condo for Rent (`condorent`) and House for Sale (`housesale`), in Land; in `js/shell/links.js` the item of the first two is the condominium (`record`), of the third the estate (`estate`); `js/shell/coming.js` names the page's own place “here” instead of a distance to itself, and keeps a space between a name that ends in a bracket or a figure and the Thai word after it.
