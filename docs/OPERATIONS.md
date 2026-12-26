# Operations

## First release
1. **GitHub Desktop:** File → Add local repository → choose this folder → create the repository. Rename the branch to `signaldesk-main`, commit, and publish as `signaldesk`.
2. Wait for CI to go green. This is the first time the secret scan, Semgrep and dependency audit run.
3. **Cloudflare:** Workers & Pages → Create → import `jayant4202/signaldesk`. Production branch `signaldesk-main`, deploy command `npx wrangler deploy`, no build command. The address `signaldesk.apps.jayantgoswami.com` is set up from `wrangler.jsonc`.
4. **GitHub → Settings → Variables:** set `SMOKE_BASE_URL` to the `workers.dev` address Cloudflare shows, then run the smoke workflow.
5. Add a ruleset on `signaldesk-main` that blocks force pushes and deletion. Don't require status checks: that would block direct pushes from GitHub Desktop. Tag `v0.2.0`.
6. Only then add the portfolio card, privacy line and register entry. The portfolio's live tests open every link, so adding it earlier would fail them.

## Later releases
Update the version in `package.json` and `public/config.js`, then CHANGELOG, VERSION-HISTORY (with Rollback), ROADMAP and TESTING. Commit and push. Cloudflare deploys without waiting for CI, so if a check goes red, fix it or roll back.

## Is it healthy?
`GET /api/health` returns `ok` or `down` (HTTP 503: the sample no longer gives 4, 3 and 1 mentions), with the version and commit.

| Sign | Likely cause | Do |
|---|---|---|
| `down` | A bad change to the grouping rules | Roll back |
| `limiter_missing` | `EVENTS_LIMIT` binding removed | Restore it in `wrangler.jsonc`. The app still works |
| Many `rate_limited` | A busy shared office, or a flood | Raise the limit, or add a Cloudflare rule |
| Error 1027 | The account's 100,000 free daily requests are used up | It recovers at 00:00 UTC. Find the noisy app first |

## Kill switches
- Usage events: set `COLLECT_EVENTS` to `false` in Cloudflare.
- One feature: `flags` in `public/config.js`.
- Whole site: remove the custom domain in Cloudflare.

**Cost:** ₹0. No paid calls exist, so the worst case is the free plan's daily limit. A first visit uses about 10 requests, so roughly 10,000 visits a day, shared with your other apps.

## Launch checklist (portfolio `docs/PROTOTYPES.md` section 5)
| Item | Status | Evidence or what's left |
|---|---|---|
| Security headers | Partial | Pass on Cloudflare's local runtime. Not yet checked live |
| No secrets in repo or front end | Partial | None exist. The scan first runs in CI |
| Spend ceiling and rate limits | Pass | No paid calls. Event limit hit on purpose: 429 |
| Turnstile on first paid action | Not applicable | No paid action |
| Personal data encrypted; privacy page updated | Partial | Encrypted in the browser and explained in the app. The portfolio's privacy page needs a line |
| Threat model | Pass | SECURITY.md |
| Portfolio card, tests and register | Not done | After the site is live |
| Changelog and roadmap | Pass | |
| Real phone, VPN and Bot Fight Mode | Not done | Phone sizes emulated only |
| Rollback plan | Partial | Done here. The portfolio needs its own with the card |
