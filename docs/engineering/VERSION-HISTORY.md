# Version history

## 0.3.1 (26 December 2026)
- **Why:** every project kept its documents in a different place. They now share one layout.
- **What people get:** nothing changes in the app.
- **For the operator:** product and engineering documents have their own folders and indexes. `npm run check:docs` fails if a link breaks, a document is missing from its index, a record is out of order or a release has no rollback plan.
- **Optimised:** the reasons behind the design moved out of ARCHITECTURE, so each document has one job.
- **Quality:** see [TESTING](TESTING.md).
- **Rollback:** return to 0.3.0. Only the version number changes for visitors. No data is affected.

## 0.3.0 (26 December 2026)
- **Why:** a deliberate attempt to break 0.2.1 found faults that lost work or missed personal data. The planned fixes and the theme picker ship with it.
- **What people get:** dark, light or system theme. Decisions that survive editing the feedback. Merging themes, counting a comment twice, joining wrapped lines. A question before unsaved work is lost.
- **For the operator:** no new settings on the server, secrets or costs. The page now opens dark by default; change `data-default-theme` in `index.html` and `404.html`.
- **Quality:** 42 unit and 196 browser tests pass locally, up from 30 and 98. See [TESTING](TESTING.md).
- **Optimised:** the local server compresses like Cloudflare, so Lighthouse now measures real download size: 62 KB in total, 33 KB of it scripts. The layout shift that the larger page introduced was removed. Compressed scripts grew by about 5 KB for the new features.
- **Known issues:** [ISSUES](ISSUES.md), mainly 1, 4, 17 and 18.
- **Rollback:** return to 0.2.1. Work saved in 0.3.0 opens there, tested in Chromium. The page goes back to light only, and the faults listed in the changelog return.

## 0.2.1 (26 December 2026)
- **Why:** the first live check found Cloudflare adding two scripts to the page on the custom domain. The security policy blocked both, so nothing broke, but every visit logged errors.
- **What changed:** pages are sent with `no-transform`, Cloudflare's documented way to stop this.
- **For the operator:** Cloudflare Web Analytics and JavaScript bot detection don't run on this app. They never did, because the policy blocked them.
- **Quality:** see [TESTING](TESTING.md). Confirmed on the live domain after release: no added scripts.
- **Rollback:** return to 0.2.0. Side effect: the console errors come back. No data is affected.

## 0.2.0 (26 December 2026)
- **Why:** 0.1.0 followed the first product document. v2 changed the plans, currency, decisions and events, and hosting needed logs, health and trace IDs.
- **What people get:** a check of their comments before running, themes they can dismiss, four clear outcomes, free saving for 7 days, a PDF brief, and rupee prices that say they are untested.
- **For the operator:** a Worker replaces static hosting. No secrets, database or cost. See [OPERATIONS](OPERATIONS.md).
- **Quality:** 29 unit and 98 browser tests pass locally; the browser suite also passes on Cloudflare's local runtime. Lighthouse 100 in every category. CI and the live checks passed after release.
- **Optimised:** trial code, the separate headers file and the CI lockfile workaround removed. Page weight went from about 90 KB to 108 KB uncompressed, for the new features. Unit tests went from 18 to 29.
- **Known issues:** [ISSUES](ISSUES.md), mainly the limits of word rules.
- **Rollback:** nothing earlier was ever live. Remove the custom domain. Saved work stays in visitors' browsers. The portfolio is unaffected until its card is added.

## 0.1.0 (24 December 2026, never deployed)
- **Why:** the original page showed the same answer whatever you typed.
- **What people get:** real grouping of their own feedback, visible evidence they can correct, and decisions they can keep.
- **Optimised:** no dependencies and 90 KB in total. A fake wait and invented statistics were removed.
- **Quality:** 18 unit and 70 browser tests pass locally. Not yet run in CI or on a live address.
- **Known issues:** see [ISSUES](ISSUES.md), mainly the limits of word rules.
- **Rollback:** nothing earlier to return to. Remove the custom domain or the portfolio link. Work saved in visitors' browsers stays there until it expires or they delete it.
