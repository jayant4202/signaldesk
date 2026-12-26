# Changelog

## [0.3.1] - 2026-12-26
Documentation release. The app is unchanged.
### Added
- `docs/README.md`, an index for each section, `PRIVACY.md` and a decisions page.
- `npm run check:docs`, also in CI: links, indexes, record order and rollback plans.
- Weekly Dependabot update requests for the development tools and CI actions.
### Changed
- Documents moved to `docs/product/` and `docs/engineering/`, the layout every project now shares. `SOURCES.md` is at the root. The superseded v1 product document is in `docs/product/v1/`.

## [0.3.0] - 2026-12-26
### Added
- Theme picker: Dark (default), Light or System, remembered in the browser, as on jayantgoswami.com.
- Decisions, names, moves and dismissals carry over when you edit the feedback and run it again.
- Merge two themes, count one comment in two themes, and join a wrapped comment to the one above it.
### Changed
- The app asks before it discards unsaved decisions, and before it deletes a saved analysis.
- "Never crashes" and "not slow" no longer count as complaints. More spellings are recognised.
- Repeats are found even when the end punctuation differs.
### Fixed
- The back button could never leave the site, and didn't close an open dialog.
- A double click saved the same analysis twice.
- Work saved after another tab deleted the data couldn't be opened again.
- Selecting text in a dialog and letting go outside closed it and lost the text.
- Two themes made from the same comment shared one ID.
- An opened panel could close again after a quick change.
- Dates and lists of years were masked as phone numbers.
### Security
- Phone numbers, cards and emails written with unusual spaces, invisible characters, full-width characters or other scripts' digits are now masked. GSTINs are masked too.
- Characters that hide text or reverse its direction are removed.
- A comment can't add HTML or links to the decision brief.
- Event numbers too large to be a count are dropped, so they can't carry a phone number.
- The local test server serves only files it listed at start. CI actions are pinned to exact commits and the secret scanner's download is verified.

## [0.2.1] - 2026-12-26
### Fixed
- Cloudflare no longer adds its bot-detection and Web Analytics scripts to the page on the custom domain. The security policy already blocked them, but each visit logged console errors.

## [0.2.0] - 2026-12-26
Brings the app in line with product document v2 and makes it ready to host.
### Added
- Five plans in rupees, excluding GST, with a simulated checkout. Features that don't exist are marked "Not built yet".
- Check comments before running, and remove any of them. Repeats and long lines are flagged.
- Dismiss and restore themes. Accept and defer as decisions; defer and reject need a reason.
- Decision brief as a PDF. Weekly count of evidence-backed decisions on the Saved page.
- Masking of UPI IDs and PANs. A Privacy panel.
- Gateway Worker: trace ID and security headers on every response, `/api/health` with the deployed commit, anonymous usage events with a rate limit and a kill switch, and a 404 page.
- Lockfile, licence, secret-scan config, and a smoke test that waits for the deployed commit.
### Changed
- Free users can save 3 analyses for 7 days. History length follows the plan.
- Event names follow v2 (`evidence_opened`, `brief_exported`, `plan_selected`, `checkout_started`).
- The page may now call its own server, for usage counts only. Comments still never leave the browser.
### Removed
- The $19 Pro plan and 7-day trial from v1. The static `_headers` file; the Worker sets headers.
### Fixed
- A malformed draft from the grouping step can no longer break the page.

## [0.1.0] - 2026-12-24, never deployed
### Added
- Synthesis that reads the pasted text: a maker groups comments, a separate checker verifies every quote.
- Move comments, rename themes, and record decisions (validate, track, or reject with a reason).
- Free limit of 3 analyses a month, simulated 7-day trial, encrypted history with search, brief and CSV export.
- Masking of emails, card numbers and phone numbers. One-click deletion of all stored data.
- Funnel events without customer text, viewable in the page.
- Corrected copy of the product document in `docs/product/`, rebuilt with `npm run pdf`.
- Unit, browser and accessibility tests, release gates and a deploy check.

### Fixed (compared with the original HTML file)
- See [docs/product/AUDIT.md](docs/product/AUDIT.md), P1 to P14.
