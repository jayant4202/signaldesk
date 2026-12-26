# Privacy

SignalDesk is a public prototype with no accounts. The app has the same points in its Privacy panel. Technical controls are in [SECURITY](SECURITY.md); every stored field is in the [data dictionary](docs/engineering/DATA-DICTIONARY.md).

| Data | Where it goes | Kept for |
|---|---|---|
| The comments you paste | They stay in your browser. Emails, phone, card and ID numbers are masked first; **names are not** | Until you leave, unless you save |
| Saved analyses | Encrypted in your browser | 7 days on Free, longer on other plans, or until you choose *Delete my data* |
| A random workspace ID, plan and monthly count | In your browser; the ID goes with usage events | Until you delete it |
| Usage events, such as "analysis completed", with counts | Cloudflare logs. Never any comment text. Off when your browser sends Global Privacy Control | 7 days |
| Each visit: time, page, result, country and browser type | Cloudflare logs | 7 days |

There are no cookies, advertising or outside scripts, and no IP address is logged.
