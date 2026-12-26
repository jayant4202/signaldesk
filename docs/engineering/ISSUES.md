# Issues

| # | Issue | Status |
|---|---|---|
| 1 | Word rules miss most synonyms, sarcasm and languages other than English | Known, limits usefulness. 0.3.0 handles simple negation and more spellings |
| 2 | Each comment joined one theme, even if it raised two problems | Fixed in 0.3.0. A person can count it in a second theme |
| 3 | A comment that wraps across lines is read as several | Fixed in 0.3.0 by hand: "Join to above" in the preview |
| 4 | Names aren't masked | Known, stated on the page |
| 5 | Re-running edited feedback started decisions again | Fixed in 0.3.0 |
| 6 | Plan and monthly limit reset when browser data is cleared | Accepted for a demo |
| 7 | No lockfile | Fixed in 0.2.0. Copied from Campaign Crafter, which pins the same packages. CI has since passed with it |
| 8 | No demo video | Open. Deployed 26 December 2026 |
| 9 | Name, trademark and web address not checked | Open |
| 10 | Walkthrough video not recorded | Open, owner to record |
| 11 | Product document v2 has a revenue error and unreadable rupee signs ([AUDIT](../product/AUDIT.md) V1, V2) | Open, owner to fix |
| 12 | `docs/product/v1/` holds the corrected v1 document with $19 prices | Superseded by v2. Kept for history; say if you want it removed |
| 13 | The local test server stopped when a browser cancelled a request, failing later tests | Fixed in 0.2.0. Never affected the Worker |
| 14 | Cloudflare added scripts to the page on the custom domain; the security policy blocked them and the console showed errors | Fixed in 0.2.1 and confirmed live on 26 December 2026: 26 of 26 smoke checks |
| 15 | Back button trap, double saves, unreadable saves after a wipe in another tab, lost dialog text, shared theme IDs, lost decisions | Fixed in 0.3.0, each with a regression test (R01 to R10) |
| 16 | Masking missed numbers with unusual spaces or digits, and masked dates | Fixed in 0.3.0 (U23) |
| 17 | GitHub code-scanning alert 1: a text replacement in a unit test (U17) changed only the first `*` | Fixed in 0.3.0. GitHub closed the alert on commit `dc037ba` |
| 18 | False matches: "cost of living" counts as pricing, "Report a bug" as a bug | Known limit of word rules. The evidence is shown and can be moved |
| 19 | The page is 16 px too wide on screens under 300 px | Accepted. 320 px and up is supported |
| 20 | Documents were in one flat folder, unlike other projects | Fixed in 0.3.1, checked in CI |
