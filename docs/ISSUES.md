# Issues

| # | Issue | Status |
|---|---|---|
| 1 | Word rules miss synonyms, sarcasm and languages other than English | Known, limits usefulness |
| 2 | Each comment joins one theme, even if it raises two problems | Known. Split it onto two lines |
| 3 | A comment that wraps across lines is read as several | Known |
| 4 | Names aren't masked | Known, stated on the page |
| 5 | Re-running edited feedback starts decisions again | Open |
| 6 | Plan and monthly limit reset when browser data is cleared | Accepted for a demo |
| 7 | No lockfile | Fixed in 0.2.0. Copied from Campaign Crafter, which pins the same packages. CI has since passed with it |
| 8 | No demo video | Open. Deployed 26 December 2026 |
| 9 | Name, trademark and web address not checked | Open |
| 10 | Walkthrough video not recorded | Open, owner to record |
| 11 | Product document v2 has a revenue error and unreadable rupee signs ([AUDIT](AUDIT.md) V1, V2) | Open, owner to fix |
| 12 | `docs/product/` holds the corrected v1 document with $19 prices | Superseded by v2. Kept for history; say if you want it removed |
| 13 | The local test server stopped when a browser cancelled a request, failing later tests | Fixed in 0.2.0. Never affected the Worker |
| 14 | Cloudflare adds scripts to the page on the custom domain; the security policy blocks them and the console shows errors | Fixed in 0.2.1, to be confirmed live |
