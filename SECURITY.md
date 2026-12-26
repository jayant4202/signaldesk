# Security

## How SignalDesk protects people
- Customer text never leaves the browser. The page can contact only its own server, and only to send usage events.
- Events are checked twice, in the browser and in the Worker, against fixed lists of names, fields and codes. Free text is dropped. Tested by sending text on purpose (W04, E19).
- The Worker logs no IP address, cookie, query string or full user agent (W07). Browsers that signal Global Privacy Control or Do Not Track send nothing.
- Text is only ever inserted as text. The policy also requires Trusted Types, so HTML injection fails in browsers that support it.
- Emails, UPI IDs, PANs, GSTINs, card, phone and Aadhaar numbers are masked before analysis, including when written with odd spaces, invisible characters or another script's digits (U23). **Names are not detected**, and the page says so.
- Saved analyses are encrypted (AES-GCM 256, key marked non-exportable) and deleted when the plan's history ends (7 days on Free).
- CSV cells that could run as spreadsheet formulas are made plain text.
- No secrets, cookies, database or third-party scripts.

## Threat model
| Threat | Control | What remains |
|---|---|---|
| Pasted text containing code | Text nodes only, strict policy, tested with markup (E05) | None known |
| Someone reads the disk or a backup | Encryption at rest | The key sits in the same browser profile. Anyone using that profile can open saved work |
| Personal data in comments | Masking, warning, timed deletion, Delete my data | Names and unusual formats |
| Free limit bypassed by clearing storage | Accepted. The demo has no paid cost to protect | Must move to a server before real billing |
| Flood of fake events | Same-origin check, 30 requests a minute per visitor, 16 KB and 25 events a request, closed if the limiter is missing | A distributed flood could use up the free daily requests or skew the counts |
| Another site posting events | Refused with 403 | Tools that send no Origin are only rate limited |
| Malicious CSV cell | Formula neutralising (U13) | None known |
| A comment that adds HTML or a link to the brief | Escaped (U30) | A plain web address may still become a link in some viewers |
| A changed CI action or download | Actions pinned to commits, secret scanner checked by SHA-256 | The Semgrep image is not pinned |

## Before adding a live AI model
Move synthesis behind a server and add: Turnstile on the first run, per-visitor and site-wide daily caps that fail closed, input and output token caps, a hard spend limit at the provider, no training on customer text, and treating pasted text as data rather than instructions. The checker must stay in code.

Report a problem privately through GitHub security advisories.
