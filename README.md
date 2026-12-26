# SignalDesk

Paste customer comments, see the recurring problems with the comments behind each one, and record what you decide to do.

Built from *SignalDesk Product Assignment v2* (24 December 2026) and its first HTML mock-up. Live at [signaldesk.apps.jayantgoswami.com](https://signaldesk.apps.jayantgoswami.com/).

![Results screen](docs/screens/results.png)

## What is real and what is simulated
| Real | Simulated or missing |
|---|---|
| Grouping of any English feedback you paste, 5 to 100 comments | An AI model. Grouping uses word rules, and the page says so |
| Checking, joining, removing and moving comments; renaming, merging and dismissing themes; dark, light and system themes | Checkout. Choosing a plan never takes a payment |
| Decisions: validate, accept, defer or reject, with reasons | Accounts, shared workspaces, invitations and share links |
| Encrypted saving, search, PDF brief and CSV export, all in your browser | Integrations, roles, SSO: shown in the plans as "Not built yet" |
| Trace IDs, health check and anonymous usage events | |

## Run it
Needs Node 22.5 or later. No packages to install.
```bash
npm start
```
Then open http://localhost:8814. To deploy, follow [OPERATIONS](docs/OPERATIONS.md).

## Docs
[Architecture](docs/ARCHITECTURE.md) · [Data dictionary](docs/DATA-DICTIONARY.md) · [Setup](docs/SETUP.md) · [Operations](docs/OPERATIONS.md) · [Observability](docs/OBSERVABILITY.md) · [Testing](docs/TESTING.md) · [Issues](docs/ISSUES.md) · [Roadmap](docs/ROADMAP.md) · [Version history](docs/VERSION-HISTORY.md) · [Rollback](docs/ROLLBACK.md) · [Audit of the source files](docs/AUDIT.md) · [Sources](docs/SOURCES.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Licence](LICENSE)
