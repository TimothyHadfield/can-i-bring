# Can I Bring?: chat log

## 2026-12-16 — built from scratch (builder)
- Brief: `manager-data/briefs/can-i-bring-brief-2026-12-16.md` (+ the 12-15 wave brief). Reference: Yacht (look, PWA, tests), Same Word (one-phone cover, online wiring).
- Build 1 (74fd07e): rules, words, game, all four modes. Build 2 (62e39a4): Challenge mark, ideas row on laptop, tests. Build 3 (53776ff): redraw only on change (an online tap was lost).
- Verified: unit 19/19, mutation 28/28, local UI both widths, challenge check, two phones on the live site, PWA 18/18.
- Left for Tim: name, defaults, friend-mode next maker, Give up, achievements, icon (progress.md).

## 2026-12-16 — polish pass (builder)
- Brief: `manager-data/briefs/minigames-polish-brief-2026-12-16.md` (Tim: "think about what makes the game interesting and fun and try to improve them"). Played it at 393 px first; review in `docs/review-2026-12-16.md`.
- Build 4: free first Yes (Settings switch, default on), dot-by-dot test reveal before the verdict, solo best per level. New unit test seen failing before the code; local UI test extended (free Yes, dots, new best, switch off).

## 2026-12-16 — in person + remote pass, build 6 (builder)
- Brief: `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md` (Tim: "make each one supported so that you can play in person well and easily, but also a remot option").
- Gap found: "a friend sets the rule" was one phone only and its guesses were spoken. Now online too: lobby switch, maker types the rule on their own phone, judges asks and typed guesses on screen. Home wording shared with the other mini games; Solo moved to the links row.
- Verified: unit 21 (new test seen failing first), mutation 28/28, local UI + challenge UI, new three-phone `tests/friend-online.mjs` locally and on live.

## 2026-12-30 — new-user fixes, build 7 (builder, manager's brief)
- Asked: Guess the rule had no cancel, Give up was one tap, the same mistake twice showed nothing, Back left the site. All fixed; `js/back.mjs` and `tests/back-ui.mjs` are the same files in all 8 mini games.
- Caught on the way: "Back" on its own row made the 6-word test scroll, so it sits beside Check. A script that presses Back within a few ms of a tap beats the history entry (the test now waits 150 ms).

## 2027-01-01 — shared kits, build 15 (builder rollout-C)
- online e980ca45, profile 2.5.2, fx 1.0.4; Back calls off a join in progress, no message after leaving one.
