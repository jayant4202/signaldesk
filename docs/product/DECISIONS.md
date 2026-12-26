# Decisions

| Choice | Why | Cost |
|---|---|---|
| Word rules, not an AI model | No running cost, no customer text sent anywhere, same answer every time | Misses synonyms, sarcasm and other languages |
| No customer text on the server | Nothing to breach, no accounts needed | Plan limits are easy to reset; no share links or teams |
| A thin Worker in front of the files | Request logs, trace IDs, health and usage counts | Uses the free plan's 100,000 daily requests |
| No multi-agent system | v2 rules it out for this sprint. The maker and checker split keeps the useful part | |
| No share link | The document says to defer it without secure access control | Copy or download the brief instead |
| Sample doesn't use up the free limit | Reviewers can replay it freely | None |
