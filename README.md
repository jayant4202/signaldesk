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
Then open http://localhost:8814. To deploy, follow [OPERATIONS](docs/engineering/OPERATIONS.md).

## Documentation

Start at [docs/](docs/README.md).

| You want | Read |
|---|---|
| The product: plans, priorities and reasons | [Product](docs/product/README.md) |
| To build, run or review it | [Engineering](docs/engineering/README.md) |
| What changed | [CHANGELOG](CHANGELOG.md) |
| How it is protected | [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md) |
| Where the pictures, icons and fonts come from | [SOURCES](SOURCES.md) |

All rights reserved. See [LICENSE](LICENSE).
