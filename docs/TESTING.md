# Testing

**Strategy.** The engine is tested as pure functions, including random input. Every user journey runs in five browser profiles with the production security policy on. Any console error, page error or outside request fails a test. Each fault in the original has a regression test.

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
- Any deployed copy, CI, gitleaks, Semgrep and `npm audit` (they first run on GitHub)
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
