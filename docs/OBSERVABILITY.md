# Observability

- **Requests:** the Worker writes one JSON line for every request and samples 100% of logs and traces. Cloudflare's free plan keeps them 7 days, within 0.5 GB a day shared by every app on the account.
- **Trace ID:** every response carries `x-trace-id` and `traceparent`. A valid incoming `traceparent` is continued. Error messages from the server include it.
- **Usage events:** sent when the page is hidden, or every 20 events. The browser and the Worker both check them against the lists in `public/config.js`, so free text can't get in. Visitors can read theirs under **Event log**.
- **Never logged:** comments, IP addresses, cookies, query strings, full user agents. Cloudflare's own invocation logs are off because they can include visitor headers.
- **Opt-out:** nothing is sent if the browser signals Global Privacy Control or Do Not Track, so counts are lower than real use.

| Event | Used for |
|---|---|
| `landing_view`, `sample_loaded`, `feedback_pasted`, `comment_removed`, `comment_joined` | Start rate |
| `analysis_started`, `analysis_completed`, `analysis_failed` | Completion, latency, cost, time to first insight |
| `theme_opened`, `evidence_opened`, `evidence_moved`, `theme_renamed`, `theme_merged`, `theme_dismissed`, `theme_restored` | Trust in the evidence |
| `decision_saved` | North star: weekly evidence-backed decisions |
| `paywall_viewed`, `plan_selected`, `checkout_started`, `subscription_started` (always `simulated`) | Interest in plans. **Not revenue** |
| `analysis_saved`, `brief_exported`, `csv_exported` | Activation |
| `workspace_returned` | 7-day return |
| `error_shown` | Reliability |

`invite_sent` from the product document isn't sent, because there are no invitations.

**Reading the numbers:** Cloudflare → Workers & Pages → signaldesk → Observability. Filter `event = product_event` and group by `name`. Logs last 7 days, so note the weekly figures if you want a longer trend.

**Daily check:** the smoke workflow runs at 04:17 UTC and GitHub emails you if it fails.
