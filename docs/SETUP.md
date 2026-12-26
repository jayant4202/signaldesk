# Setup

Needs Node 22.5 or later. The app itself has no dependencies. `npm start` runs the real Worker on Node; `npm run dev` runs it on Cloudflare's own runtime.

```bash
npm start
```
```bash
npm run test:unit
```
Browser tests need the development packages first:
```bash
npm ci && npx playwright install
```
```bash
npm run test:e2e
```
Turn on the commit check once per clone:
```bash
git config core.hooksPath .githooks
```

## Configuration: `public/config.js`
Numbers outside the allowed range are clamped, and invalid ones use the default.

| Key | Default | Allowed | Meaning |
|---|---|---|---|
| `version` | 0.3.0 | text | Release. Must match `package.json` (tested) |
| `brand` | signal, desk, Demo workspace | text | Header |
| `pricing.currency`, `locale`, `note` | INR, en-IN, text | ISO codes | How prices are shown |
| `plans[].price` | 0, 799, 1999, 5999, 25000 | 0 to 10,000,000 | Price a month, excluding GST |
| `plans[].analyses` | 3, 10, 50, null, null | 1 to 1000, or null | Monthly limit. null means fair use |
| `plans[].history`, `maxSaved` | 7 to 365 days, 3 to 200 | 1 to 365, 1 to 200 | Saved work |
| `plans[].unlocks`, `includes`, `planned` | | | Features added by the plan; text shown; text shown as not built |
| `decisions` | validate, accept, defer, reject | | Outcomes and which need a reason |
| `events` | | | The only names, fields and codes that may be sent |
| `limits.minComments`, `maxComments` | 5, 100 | 1 to 20, up to 500 | Accepted comments |
| `limits.commentChars`, `totalChars` | 600, 30000 | 50 to 2000, 1000 to 200000 | Size caps |
| `limits.nameChars`, `reasonChars` | 60, 280 | 10 to 120, 50 to 1000 | Typed text |
| `synthesis.minScore` | 2 | 1 to 10 | Match strength needed to join a theme |
| `synthesis.minThemes`, `maxThemes` | 3, 5 | 1 to 5, 3 to 10 | Thin-sample warning below, cap above |
| `synthesis.recurringAt` | 2 | 2 to 10 | Comments needed to call it recurring |
| `synthesis.quotesShown` | 2 | 1 to 5 | Quotes before opening a theme |
| `negators`, `negationGaps` | never, not, no and others | | Words that cancel a complaint in themes marked `negatable` |
| `flags.save`, `brief`, `csv`, `eventLog`, `sendEvents` | true | true or false | Hide a feature, or stop sending events |
| `sample`, `checks`, `praise`, `needs`, `themes`, `fallbackTheme` | content | | Sample text and dictionary |

**Default theme:** `data-default-theme` on `<html>` in `index.html` and `404.html`: `dark` (default), `light` or `system`. It is read before the page is drawn, so it can't live in `config.js`. Colours are at the top of `styles.css`.

## Server variables: `wrangler.jsonc`
| Variable | Default and production | Allowed | Meaning |
|---|---|---|---|
| `COLLECT_EVENTS` | true | true or false | Kill switch for usage events |
| `MAX_BODY_BYTES` | 16384 | 1024 to 65536 | Largest event request |
| `MAX_EVENTS_PER_REQUEST` | 25 | 1 to 100 | Keep above `events.batch` (20) |
| `EVENTS_LIMIT` binding | 30 a minute per visitor | | Without it, events are refused |

**There are no secrets.** GitHub repository variables: `SMOKE_BASE_URL` (required for the smoke test) and `SITE_HOST` (optional).
