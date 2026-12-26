# Architecture

## Two parts
**Browser:** all customer text, grouping, decisions and storage. **Worker:** serves the files, adds security headers and a trace ID, reports health and logs anonymous events. It never receives a comment.
```
src/index.mjs   routes, health canary, event filter
src/http.mjs    security headers, body limits, errors
src/trace.mjs   W3C trace IDs, one JSON log line per event
src/config.mjs  server settings, clamped
```

## In the browser
```
app.js (screens, decisions, events)
  -> engine.js  analyse()            orchestrator, pure functions
       parse    split, clean, mask, validate, give each comment an ID (C1, C2...)
       make     maker: propose themes
       check    checker: verify against the source text
       recommend  most frequent recurring theme, a tie, or nothing
  -> store.js   settings (localStorage), saved analyses (IndexedDB, encrypted)
theme.js        theme picker, runs before the page is drawn, no dependencies
config.js       every price, limit, flag, sample and dictionary term
```

**Maker.** Scores each comment against the theme dictionary and puts it in its single best theme. Leftovers that share a word become "Mentions of ..." groups. Praise without a need is set aside. Nothing is padded to reach three themes.

**Checker.** Doesn't trust the maker. It confirms each comment exists, each highlighted phrase appears at that exact position and no comment is counted twice, unless a person asked for it. It drops what fails, rejects themes left empty, counts mentions itself and accounts for every comment. It runs again after every move, merge or dismissal. Only a person's change may place a comment without matching words. A malformed draft loses its bad parts; the page keeps working.

**Editing and running again.** `carry()` matches comments by their text. A theme that still holds at least one of the same comments keeps its decision, name, moves and dismissal. The app asks first if a decision would be lost.

**Changing provider.** `parse()` prepares comments and `finish(comments, draft)` checks any draft. A model can replace `make()` between them without touching the screens.

## Evidence levels, set in code
| Shown as | Rule |
|---|---|
| Recurring | 2 or more verified comments |
| One comment, not a pattern | Exactly 1 |
| Possible outcome, still a guess | Always. It is template text, never evidence |

## Result contract
`analyse(text, config)` returns `{ ok: false, error: { code } }` or:
```
{ ok, duplicates, masked, comments: [{ id, text }],
  themes: [{ id, label, outcome, questions, basis, mentions, level, dismissed?, evidence: [{ id, hits: [{ start, end, text }], moved?, also? }] }],
  aside: [{ id, why }], next: { kind, ids }, thin, checks: { claims, dropped, rejected } }
```

## Decisions
| Choice | Why | Cost |
|---|---|---|
| Word rules, not an AI model | No running cost, no customer text sent anywhere, same answer every time | Misses synonyms, sarcasm and other languages |
| No customer text on the server | Nothing to breach, no accounts needed | Plan limits are easy to reset; no share links or teams |
| A thin Worker in front of the files | Request logs, trace IDs, health and usage counts | Uses the free plan's 100,000 daily requests |
| No multi-agent system | v2 rules it out for this sprint. The maker and checker split keeps the useful part | |
| No share link | The document says to defer it without secure access control | Copy or download the brief instead |
| Sample doesn't use up the free limit | Reviewers can replay it freely | None |

## Next: live model (proposed, not built)
Same contract behind `POST /api/analyse` on a Worker. A model becomes the maker. `check()` stays in code and rejects any theme it can't trace. Rule-based grouping remains the fallback when the daily budget is spent.
