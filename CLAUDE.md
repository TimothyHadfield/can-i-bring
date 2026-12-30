# Can I Bring? (guess the secret rule by asking what you can bring)

Live: https://timothyhadfield.github.io/can-i-bring/ (repo TimothyHadfield/can-i-bring, Pages from main / root).
Read progress.md first, and direction.md for Tim's words. Tim's global rules and Code Projects/CLAUDE.md apply.

- Plain static site, no build step. `npm test` = node tests for the rules (`tests/*.test.mjs`, a few seconds). `node tools/mutation-check.mjs` breaks the code on purpose and checks the tests notice.
- `js/rules.mjs` the rule library (every rule a computer can check) + word cleaning + the 6-word test picker. `js/words.mjs` the shipped word list (things to bring). `js/game.mjs` the game in the shape the `_online` kit wants (also drives solo and one phone, and the "friend sets the rule" mode). `js/app.mjs` the page.
- Online: shared kit `_online`, Firestore `th-board-games`, gameId `can-i-bring`. Never write to live Firestore from unit tests.
- Kit copies, unchanged (`-text` in .gitattributes): js/online.js, js/fx.js, js/profile.js, js/pwa.js, sw.js, css/profile.css, tools/make-icons.mjs, tools/pwa-check.mjs. Update by re-copying from `Board and Card Games/_<kit>/`. online.js is loaded as `online.js?v=<stamp>` (`node _online/tools/stamp.mjs`).
- `js/back.mjs` = the phone's Back button, `tests/back-ui.mjs` its check (`node tests/back-ui.mjs`): the same two files in all 8 mini games, so change them everywhere together.
- Bump `data-version` on the pwa.js tag in index.html and every `?v=` together on each deploy that changes files.
- UI / online / offline checks: `tests/local-ui.mjs <url>`, `tests/challenge-ui.mjs <url>`, `tests/two-browsers.mjs <live url>` (real Firestore), `node tools/pwa-check.mjs`.
- Rule fixtures in `tests/rules.test.mjs` are written by hand: never generate them with the rule code.
- No commercial version's name, wording or look anywhere.
