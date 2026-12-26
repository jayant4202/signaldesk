# Data dictionary

Customer data lives only in the visitor's browser. There is no server database. The Worker writes logs, listed at the end.

## localStorage: `signaldesk.prefs` (no customer text)
| Field | Type | Meaning |
|---|---|---|
| `workspace` | 16 hex characters | Random anonymous ID |
| `seen` | time in ms | Last visit |
| `month`, `used` | `YYYY-MM`, number | Analyses used this month |
| `plan` | plan ID | Simulated plan. Missing or unknown means `free` |

## localStorage: `theme`
`dark`, `light` or `system`. Anything else means the default. *Delete my data* keeps it, because it says nothing about a person.

## IndexedDB: `signaldesk`, version 1
| Store | Field | Type | Meaning |
|---|---|---|---|
| `keys` | `main` | CryptoKey | AES-GCM 256, not exportable |
| `analyses` | `id` | 16 hex characters | Primary key |
| | `at` | time in ms | Last saved. Drives deletion |
| | `keep` | days | History promised when saved. The longer of this and today's plan applies |
| | `iv` | 12 bytes | New for every save |
| | `data` | encrypted bytes | Title, result, decisions and masked source text. `id` and `at` are bound to it, so records can't be swapped. Since 0.3.0 a piece of evidence may have `also` (counted in a second theme) and a theme may have `renamed` |

**Changing it:** add fields inside the encrypted record freely. For new stores or indexes, raise the version in `store.js` and add an upgrade step. Never rename a field in place.

## Server logs (Cloudflare, kept 7 days)
| Line | Fields |
|---|---|
| All | `ts`, `level`, `event`, `trace_id`, `span_id`, `parent_span_id` |
| `request` | `method`, `path` (unusual paths become `other`), `status`, `duration_ms`, `error_code`, `client`, `colo`, `country`, `cf_ray`, `version` |
| `product_event` | `name`, `workspace`, `analysis_trace`, and the fields listed under `events` in `public/config.js` |
| `unhandled` | `reason` |
