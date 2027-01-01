# Verification — CityMETER · Land for Sale

**Release 0.1.2 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.1.1 (2027-01-01, cache tag `20270101-r4`):** citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. Otherwise this page looks and works as before. This demo's own tests pass.

What was checked, on which day, and what was not. Newest first.

## 0.1.0 · 2027-01-01 · before the first release

- Data: 5,578 rows of the research sheet read against their SHA-256; every price per square wah recomputed; every point looked for in the outline of the district its listing names. Every page of 10Property and Prakard Teedin was opened on 1 January 2027 (245 said they had expired, 6 were gone, 1 asked another price: left out); 100 pages of Teedin108 and Thaihometown were sampled on 31 December 2026 and all still showed. Not checked: the pages of Urban (the site answered with an error that day) and the rest of Teedin108 and Thaihometown.
- Code: `npm test` (all pass), the family's `check-new-demo.mjs` (all 19 checks), no name used before it is defined (ESLint).
- Screen: Thai and English, 1288 and 393 px, light and dark, on a local copy of the basemap for Chon Buri and Bangkok: the country, a province, a district, three plots, the table and the chart. Not checked: the page on its public address (it does not exist yet).
