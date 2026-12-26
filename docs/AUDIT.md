# Audit of the source files

## Product document v2, reviewed 26 December 2026
v2 is the current brief. The PDF itself was not changed. **Fix V1 and V2 before you send it.**

| # | Severity | Problem | Suggested fix |
|---|---|---|---|
| V1 | High | Revenue doesn't add up. The sum shown, 6.3 × ₹799 + 2.6 × ₹1,999 + 1.6 × ₹5,999, is about **₹19,800**, not ₹21,000. At 100 workspaces the same mix gives **₹1.88 lakh**, not ₹2.1 lakh. Both also appear in the Loom script | Use about ₹20,000 and ₹1.9 lakh |
| V2 | High | Every rupee sign prints as a black square, because the PDF's font lacks ₹ | Embed a font with ₹, or write "Rs" |
| V3 | Medium | Mint boxes cover part of the line above them, twice on page 1 | Add space before the boxes |
| V4 | Medium | Sections 2 and 10 say results are fixed samples. That is true of the old HTML file, not of this app | Say: "groups your text with word rules; no AI model; checkout simulated" |
| V5 | Medium | The model converts 10% of activated workspaces, but the month-one target is 5–8% | Call the target a floor, or model both |
| V6 | Low | Editing themes is listed as a paid feature, but section 6 needs every beta user to do it | Built as free |

Not stated in v2, so chosen here: Team and Enterprise history of 365 days, and saved-analysis caps of 3, 50, 100 and 200. All are in `public/config.js`.

## v2 sprint scope against this build
| Item | Status |
|---|---|
| Paste, split, preview, remove, 5–100 check, sample, errors | Pass |
| Themes with source IDs, counts, questions, low-evidence flags, safe handling of malformed output | Pass, with rules instead of a model. No written summaries; quotes are shown |
| Evidence view, edit, dismiss, frequency caveat | Pass |
| Validate, accept, defer, reject with reason; revisit later | Pass |
| Workspace identity, isolation, deletion | Partial: isolated per browser. No accounts |
| Free limit, plan comparison, mock checkout | Pass |
| Events without customer text | Pass, except `invite_sent`: there are no invitations |
| Five usability sessions | Not done: needs people |

---

# Audit of the original files (v1)

Reviewed 24 December 2026: `signaldesk_prototype.html` and `SignalDesk_Product_Assignment.pdf`. Items marked *run* were reproduced in Chromium.

## Prototype
| # | Severity | Problem | Now |
|---|---|---|---|
| P1 | Critical | Results are fixed. Typing only "I like cats" still shows "3 opportunities surfaced from 8 comments" with quotes nobody wrote (*run*) | Results come from the pasted text |
| P2 | High | The comment counter splits on the letter "n", not on new lines. One keystroke turns 8 comments into 34 (*run*) | Counts lines |
| P3 | High | Bars overstate the evidence: 88%, 68% and 25% wide for 4, 3 and 1 of 8 (50%, 37.5%, 12.5%) | True proportion |
| P4 | High | "HIGH SIGNAL" is styled as impact but based on frequency. The document's own guardrail forbids this | "Recurring", plus a plain warning |
| P5 | High | Step 3, "Take action", lights up with step 2 and has no action. The north-star metric could never be recorded | Decisions, with reasons |
| P6 | High | Missing must-haves: 5 to 100 check, editable themes, caveats, thin-sample state, events | All built |
| P7 | Medium | "2 min, time to first insight" is an invented number | Removed. Real time is recorded as an event |
| P8 | Medium | "3 recurring themes", but one has a single comment | Labelled "One comment, not a pattern" |
| P9 | Medium | One quote is cut short without saying so | Whole comments only |
| P10 | Medium | A fake 0.85-second wait suggests work that isn't happening | Removed |
| P11 | Medium | The free limit of 3 analyses a month is missing. Pro lists "priority change history", which the document doesn't | Limit enforced, list corrected |
| P12 | Medium | Accessibility: no label on the text box, no dialog role, Escape doesn't close, and small text below 4.5:1 contrast (footer 3.28, step labels 3.63, teal 4.17) | axe finds no issues |
| P13 | Low | Overlapping toast timers hide a new message early. "Start new" leaves the "sample data" text behind | Fixed |
| P14 | Low | Inline code and styles rule out a strict security policy. The named font is never loaded | Separate files, bundled font |

## Product document
The original PDF is untouched. D2 to D10 are corrected in [the new copy](product/SignalDesk_Product_Assignment_Corrected.pdf). **D1 is still open:** the Loom link is the owner's to add.

| # | Severity | Problem | Fix |
|---|---|---|---|
| D1 | High | `[PASTE LOOM LINK]` is still a placeholder (page 5) | Add the link before submitting |
| D2 | High | Mint boxes cover the line above them: end of "Why now" (page 1) and the Walkthrough line (page 5) | Add space before the boxes |
| D3 | High | Headings in the navy tables are dark grey on navy, almost unreadable (pages 1 to 4) | White text |
| D4 | High | Saving is paid in section 3, but section 5 plans a free-standing "save one analysis". Activation also counts saves and shares, which free users can't do | State that activation counts the *attempt*. Built this way: decisions are free, keeping them is Pro |
| D5 | Medium | Section 2 says 5–20 comments, section 5 says 5–100 | "Works best with 5–20, accepts up to 100" |
| D6 | Medium | The revenue model and the targets disagree. At target rates, 2,000 visitors give about 5 to 6 customers ($106 MRR), half the modelled 10 to 11 | Call the targets a floor and show both |
| D7 | Medium | 30 customers from 250 cold contacts is a 12% close rate. The same page assumes 10% of *activated trials*, which would need 300 trials | Target kept at 30. 250 teams is now the first batch, extended until about 300 trials are activated |
| D8 | Medium | At 10 to 11 new customers a month, 100 takes 9 to 10 months before any churn. The document gives no date | Timeline added: 9–10 months at the model, about 18 at the targets |
| D9 | Low | The north star counts "tracked decisions", described only as a Pro feature | Say free users can decide too |
| D10 | Low | The limitation note says output is fixed sample content. That is no longer true of this build | "Rule-based grouping of your text, no AI model" |

The totals that do add up: channel targets sum to 100, 105 × 10% is 10 to 11, and $19 × 100 is $1,900. Both source links open. Whether the reports support the claims made was **not checked**.
