# Changelog

## [0.2.1] - Unreleased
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
- See [docs/AUDIT.md](docs/AUDIT.md), P1 to P14.
