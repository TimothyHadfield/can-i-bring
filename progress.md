# Can I Bring?: progress

## START HERE
**Live now: build 15 (2027-01-01), the current shared kits** (online e980ca45, profile 2.5.2, fx 1.0.4). Back calls off a join that is still waiting for the host (`NET.joining`), and leaving it says nothing. Checks: `manager-data/briefs/kit-rollout-2026-12-31.md`.
**Build 7 (2026-12-30), fixes from a new-user test.** Older build notes follow.
- **Back button** (`js/back.mjs`, the same file in all 8 mini games): the phone's Back closes what is open one layer at a time (rules, My stats, Settings, the Online screen) and asks "Quit this game?" / "Leave the room?" instead of leaving the site. `wireBack()` in app.mjs lists the layers: a new panel needs a line there.
- **Guess the rule can be taken back:** "Back" beside Check, also in the friend's-rule mode on one phone (`unguess` in game.mjs). The same 6 words return until the next ask, so it can't be used to look for easier ones.
- **Give up asks first** ("Give up?" Keep playing / Give up). **The same mistake twice** shows its message again (typing cleared it without telling the redraw check, `_h`).
- Letter tails (g, p, y) on the small button lines are no longer cut.
- Checks: `npm test` 22, mutation 29/29, new `tests/back-ui.mjs` 60 (fails on build 6). Not run: the two real-Firestore tests; Back in a live room on two real phones.
- **Tim's calls (plainest built):** the three questions' wording, "Back" beside Check.

Built 2026-12-16 by one builder from `Code Projects/manager-data/briefs/can-i-bring-brief-2026-12-16.md` (+ the 12-15 wave brief). Polished the same night from `manager-data/briefs/minigames-polish-brief-2026-12-16.md` (review: `docs/review-2026-12-16.md`). **Live, build 6** (Settings shows "Build 6"; build 4 = the polish, build 5 = "a cactus" not "cactus", build 6 = in person + remote pass, commit `bfeec26`, brief `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md`).
- **Build 6:** (1) **"A friend sets the rule" works online** (was one-phone only, and its guesses were spoken): the host picks "Game sets the rule / A friend sets it" in the lobby (friend needs 3+ people; the host makes the first rule). The maker types the rule on their own phone (no cover online; the others see "X makes up a secret rule"), sees "Your rule: ..." all round, taps Yes / No per ask, and reads each **typed guess** ("Ben: the rule is green stuff") to tap Right / Wrong. Guess online = a "The rule is..." box + Guess / Back (`guessing` in app.mjs); an empty guess is refused online, one phone still says it out loud. A wrong typed guess shows to all ("Ben's guess was wrong: green stuff"). `game.mjs`: `guess` takes optional `g` (kept on `pending.g` and `last.g`); an away maker's seat (kit computer) passes the rule-making to the next player (`pass` in phase rule; the one after them asks first) or, mid-round, gives the round up (no point). (2) Home wording shared by all 8 mini games: **"Online: your own phones"** (note "apart or in the same room") and **"Together: one phone"**; Online is now full width, so **Solo** moved to the links row as "Solo practice".

- Live: https://timothyhadfield.github.io/can-i-bring/ (repo TimothyHadfield/can-i-bring, Pages from main / root)
- Tim's words: `direction.md`. File map and rules for working here: `CLAUDE.md`.
- The game: a secret rule about the word (ends in R, has a double letter...). Players take turns asking "Can I bring a ___?" and get Yes / No at once; every ask goes on a shared Yes / No list. On your turn you may guess instead: a 6-word test, all 6 right wins the round. First to the points target wins.

## What is built
- **Rule library** (`js/rules.mjs`): 67 rules a computer can check, Easy 21 / Medium 27 / Hard 19 (letters, endings, lengths, vowels, double letters, ABC order, same first and last letter, starts like the asker's name, ...). No syllable rule (no reliable counter) and no "plural" rule (unreliable); "Ends in S" stands in. The name rule is skipped when a player's initial has fewer than 4 words in the list (X, for one).
- **Words** (`js/words.mjs`): 446 things to bring, one word each, letters only. Every rule has at least 7 Yes and 7 No words in it (tested). Used for "Need ideas?" (3 fresh words) and the guess test.
- **Guess test**: 6 words not asked yet, 2-4 of them Yes (always both answers). All right = point + the rule shown; otherwise "k of 6 right" and the turn passes. Word cleaning: capitals, spaces, punctuation, accents and a leading "a / an / the / some / my" don't count. Same word twice is refused with "Already asked: horse was a No."
- **Modes**: one phone (2-8 names, points target 1-10, default 3, Easy / Medium / Hard / Mixed); **a friend sets the rule** (one phone, 3+ players: cover screen, the maker types the rule, taps Yes / No per ask and Right / Wrong per spoken guess; the winner sets the next rule); **solo practice** (counts asks, Challenge switch: giving up or quitting = a loss); **online** with the shared `_online` kit (2-digit codes, **Find players** button wired, host picks level and target in the lobby, gameId `can-i-bring`, empty seats sit out, an away player's seat asks random words after the kit's 60 s timeout).
- **Build 4 polish**: (1) **free first Yes**: each game-set round opens with one word that fits (`pickYes` in rules.mjs, ask with `seat: -1`, shown "free", not counted in asks; option `example` in game.setup, off unless passed; the app passes Settings > Game > "Free first Yes", default on; none for the asker's-name rule or a friend's rule). (2) **test reveal**: dots land one by one (right ones first, never which word), then the verdict; a winning test shows 6 dots then the rule, and the win sound waits for the dots. (3) **solo best per level** (`canibring:best`): "New best for Easy!" / "Your best for Easy: N asks".
- **2026-12-30: profile kit 2.4.2 + shared `online.js` a77165e1** (build 10): the phone's Back closes My stats and Rules, and My stats no longer lists the same average twice. `js/profile.js` and `css/profile.css` copied unchanged; friend-match parts stay off here.
- **2026-12-30: game-pwa kit 1.5.0** (build 8): the "New version" check no longer fires on a deploy that didn't happen. A newer server date is only a hint now; the live files must really differ (`js/pwa.js`, `sw.js`, `tools/pwa-check.mjs` copied unchanged).
- Game log + challenge (`_profile` kit, game `can-i-bring`): solo = one record per rule (score = asks, low is good); one phone = one record per game (no winner of mine); online = win/loss for me. 3 achievements. PWA kit (offline, update pill), sound kit. House look from Same Word / Yacht.

## Checks run (2026-12-16, build 6)
- `npm test` 21/21 (new test "a friend's rule online", seen failing on build 5 first). `node tools/mutation-check.mjs` 28/28. `tests/local-ui.mjs` + `tests/challenge-ui.mjs` all ok locally (393 WebKit + 1280 Chromium).
- NEW `tests/friend-online.mjs <url>`: three WebKit phones on real Firestore (throwaway room, host leaves at the end): lobby switch shows on the others, host types the rule with no cover, others wait (no cover button), "Your rule" on the host, no rule on screen or in the others' data, Yes tap from the host, typed guess shows on the host and on Ana's phone, Right ends the round for all, Ben (who guessed) types the next rule, no sideways scroll, no page errors. All ok locally and on LIVE build 6 (a first live run under heavy laptop load failed once, the rerun passed). LIVE `tests/two-browsers.mjs` all ok (19).

## Checks run (2026-12-16, polish pass, build 4)
- `npm test` 20/20 (new: free first Yes, seen failing first; 300 random games now half with the free Yes). `node tools/mutation-check.mjs` 28/28.
- `node tests/local-ui.mjs` all ok at WebKit 393x659 + Chromium 1280x800 (free Yes shown and marked "free", 4 green dots of 6, solo "Found in 2 asks" + "New best for Easy", switch off = no free Yes, all screens no page scroll). `tests/challenge-ui.mjs` all ok.
- LIVE: `tests/two-browsers.mjs` all ok (two phones, real Firestore, free Yes not counted), `tools/pwa-check.mjs` 18/18, Settings shows the new build, no console errors, no overflow.
- Screenshots looked at: free Yes, dots mid-reveal and settled, round over, game over, solo over, Settings (393 and 1280).

## Checks run (2026-12-16, first build)
- `npm test`: 19 pass. Every rule checked against hand-picked Yes and No words (`tests/rules.test.mjs`, written by hand, ~400 words); test picker always gives both answers (67 rules x 40 draws); same-word block; points target; friend mode; secrecy of the rule; 300 random games.
- `node tools/mutation-check.mjs`: 28 of 28 breaks caught (each test seen failing against broken code).
- `node tests/local-ui.mjs http://127.0.0.1:8131/`: all ok, WebKit 393x659 and Chromium 1280x800: Tim's example (ends in R: horse = No, guitar = Yes), repeat refused, ideas, 4 of 6 test, win round, reload keeps game, first to 3, game log, friend mode, solo logged, 8 players with 16 asks fit with no page scroll.
- `node tests/challenge-ui.mjs http://127.0.0.1:8131/`: all ok (switch, mark, quit = loss, resume, regular game record).
- `node tests/two-browsers.mjs https://timothyhadfield.github.io/can-i-bring/`: all ok on the LIVE site, WebKit, two phones on real Firestore: Find players lists the room and one tap joins, lobby target, turns, both lists match, repeat refused, test watched by the host, "3 of 6" on both, give up shows the rule on both, every answer matches the rule, next round on both.
- `node tools/pwa-check.mjs`: 18/18 (WebKit, live).
- Screenshots looked at: home, online, lobby, table, test, round over, game over, solo, 8 players (393) and table with ideas (1280).

## NOT verified
- A real iPhone (only Safari's engine headless); the iOS keyboard over the ask box.
- An away maker online (the `pass` / give-up path is unit-tested only, not with a real dropped phone). Online with 4+ phones, an online win to the target (unit-tested and one-phone-tested only), a player leaving mid-game, host hand-over.
- Online free-quota cost per game not measured with the kit's cost tool (one move per ask; small).
- Find players: rooms from browsers closed in the lobby stay on the list up to 7 minutes (the kit's rule; seen during testing).

## Decisions waiting for Tim (defaults are in place)
1. Name "Can I Bring?" (repo `can-i-bring`).
2. Default rule level Easy; points target 3.
3. In "a friend sets the rule", whoever guesses it sets the next rule (if nobody does, the next player).
4. "Give up" button for everyone on their turn (shows the rule, no point, next round).
5. Achievements: "Packed", "Mind reader" (solo in 6 asks or fewer), "Rule breaker" (Hard solo).
6. Icon: amber picnic basket with a blue "?" on navy.
7. (build 4) Free first Yes on by default (Settings switch); it makes the "Mind reader" achievement (6 asks or fewer) a bit easier.
9. (build 6) Home wording "Online: your own phones" / "Together: one phone" (shared by all 8 mini games).
10. (build 6) Solo moved from a big button beside Online to a small "Solo practice" link under Start (Online needed the full width for the shared wording).
11. (build 6) Online friend's rule: the host makes the first rule; an away maker passes the job on (or ends the round with no point).
8. (build 4) Test reveal timing: about 1 s of dots before the verdict (faster with Settings > Effects speed > Fast, none with Animations off).

## Standing instructions
- No commercial version's name, wording or look.
- Kit files are unchanged copies (list in CLAUDE.md). online.js stamp 9e5f984d.
- Bump `data-version` and every `?v=` in index.html on each deploy.
- Rule fixtures are hand-written; never generate them from the rule code.

## Traps
- The parent folder is not a repo: run git only inside `Can_I_Bring` (or its worktree).
- The reveal animation runs once per result (`REVEAL` map, keyed by round + tries); a full redraw inside its ~1.5 s window replays it.
- `tools/mutation-check.mjs` now strips CRLF before matching (Windows checkouts); before that one break showed "MISSING".
- `#v-play` is redrawn through `paint()`, which skips identical HTML: online snapshots arrive often and a full redraw swapped the Ask button mid-tap (the friend's ask was lost in the first online run).
- The Find players rows are buttons with `data-room="<code>"` inside `#online-find` (tests click that).
- `tests/two-browsers.mjs` uses the real shared Firestore (a throwaway room). Don't loop it.

## Rejected
- (none yet)
