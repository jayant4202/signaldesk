# Testing

**Strategy.** The engine is tested as pure functions, including random input. Every user journey runs in five browser profiles with the production security policy on. Any console error, page error or outside request fails a test. Each fault in the original has a regression test.

## Results for 0.3.1, 26 December 2026, on a Mac
| Check | Result |
|---|---|
| Unit and Worker | 42 of 42 |
| Browser, 5 profiles | 195 passed, 4 skipped, 1 timed out: E13 in Firefox, while another project's suite ran on the same Mac. Run alone, it passed 6 of 6 |
| Live site, 0.3.0 at `dc037ba` | Healthy. Hidden files, unknown paths, other methods, old TLS and other origins are all refused |
| Documents | Links, indexes, order and rollback plans pass |

Lighthouse was not rerun: only the version number changed in the app.

## Results for 0.3.0, 26 December 2026, on a Mac
| Check | Result |
|---|---|
| Unit (U01 to U32) and Worker (W01 to W10) | 42 of 42 |
| Browser (E, R, A, T × 5 profiles) | 196 passed, 4 skipped |
| Tests written to fail on 0.2.1 (R01 to R10) | 9 of 10 failed on 0.2.1 in Chromium and WebKit. All pass on 0.3.0 |
| Hostile requests to the Worker | 3,168 sent, no server error, every reply had the security headers |
| Upgrade from 0.2.1 and rollback to it, with saved work (Chromium) | Opens in both directions |
| Lighthouse, mobile and desktop | 100 for performance, accessibility, best practices and SEO. No layout shift |
| Page weight, compressed | 62 KB, scripts 33 KB |
| Worker bundle (dry run) and HTML validation | Pass |

The skips are E19 on the WebKit profiles (Playwright can't read beacons there) and R05 on the phone profiles (it needs a mouse). **Not run here:** Semgrep, CodeQL, the dependency audit and `lhci`. CI runs them on push. Dependencies didn't change.

## Results for 0.2.1, 26 December 2026
30 of 30 unit and Worker tests; 98 browser tests passed and 2 skipped, as in 0.2.0. Live: 26 of 26 smoke checks on the custom domain, the page is byte-identical to the source, and CI passed.

## Live results for 0.2.0, 26 December 2026
Commit `cfd2d92`, the same on GitHub and both live addresses. CI and the production smoke workflow passed on it.

| Check | Result |
|---|---|
| Smoke, `workers.dev` address, with certificate | 26 of 26 |
| Smoke, custom domain | 24 of 25. The home page differed because Cloudflare adds scripts (issue 14) |
| Full browser suite, `workers.dev`, Chromium | 20 of 20 |
| 11 key journeys, custom domain, in Chromium, Firefox, WebKit and iPhone size | All pass once the blocked Cloudflare scripts are ignored |

## Results for 0.2.0, 26 December 2026, on a Mac
| Check | Result |
|---|---|
| Unit (U01 to U22) and Worker (W01 to W07) | 29 of 29 |
| Browser (E01 to E20 × 5 profiles) | 98 passed, 2 skipped: Chromium, Firefox, WebKit, Pixel 7 and iPhone 14 sizes |
| Same suite on Cloudflare's local runtime (`wrangler dev`), Chromium | 20 of 20 |
| Smoke script on that runtime | 25 of 25 |
| Rate limiter on that runtime | 429 after the limit |
| Worker bundle | Builds: 41 KB, 13 KB compressed |
| Accessibility (axe 4.14.1) | No issues on 9 screens and at 320 px |
| Lighthouse desktop and mobile | 100 for performance, accessibility, best practices and SEO |
| Page weight | 108 KB uncompressed (limit 160), scripts 71 KB (limit 80) |

The 2 skips are E19 on the WebKit profiles, because Playwright doesn't report beacon contents there. Checked by hand through a proxy in WebKit instead: events arrive, hold no customer text, and stop with Global Privacy Control.

The first full run failed 53 tests: the local test server stopped when a browser cancelled a request. The server was fixed and the full suite rerun. After a last change to the plan-price font, unit and browser tests were rerun in all five profiles and passed. `lhci` itself was not run, because it doesn’t work with this Mac’s borrowed Node; Lighthouse was run directly against the same budgets.

## Results for 0.1.0, 24 December 2026
18 of 18 unit and 70 of 70 browser tests. Lighthouse 100 desktop, 99 mobile.

## Not tested
- Real phones, real Safari, screen readers
- Grouping quality on real customer feedback. Only the sample, made-up comments and random text were used, so the 95% traceability target is met by design but **accuracy is unmeasured**
- Whether anyone wants it: no user interviews yet

## Catalogue
| ID | Covers |
|---|---|
| U01–U04 | Counting, sample result, results follow input, whole quotes |
| U05–U07 | Input limits, clean-up, masking |
| U08 | Checker drops invented, altered and repeated evidence |
| U09–U12 | Praise, ties, no pattern, shared words, moving comments |
| U13–U16 | Safe CSV, full brief, config clamping, dictionary |
| U17–U18 | 3,000 random inputs, speed at the largest size |
| U19–U22 | Malformed drafts, dismissing, preview and removal, plans match v2 |
| W01–W03 | Headers, trace IDs, health |
| W04–W07 | Event filter, refusals, rate limit and kill switch, private logs |
| E01–E05 | Sample to decision, own feedback, errors, reject reason, rename and move |
| E06–E09 | Paywall, plans, saving, search, encryption, monthly limit, exports |
| E10–E12 | Events, deletion, back button and Escape |
| E13–E14 | Accessibility, no sideways scroll, security headers |
| E15–E17 | Preview and removal, dismiss and restore, PDF brief |
| E18–E20 | Saved limit, event sending and opt-out, health and 404 |
| U23–U26 | Masking with odd characters, hidden characters, negation, repeats |
| U27–U29 | Moves, merges and second themes; carrying decisions over; checker limits on hand placement |
| U30–U32 | Brief injection, random input with random moves, matching light themes |
| W09–W10 | HEAD and Allow, event number and ID limits |
| R01–R06 | Back button, double click, save races, two tabs, dialog text, back closes dialogs |
| R07–R10 | Separate themes, unsaved work, delete confirmation, no printing support |
| A01–A04 | Join lines, two themes, merge, decisions kept after an edit |
| T01–T05 | Default and remembered theme, system, keyboard, open tabs, contrast in dark and light |
