// Breaks the rules one at a time (in a temp copy) and checks the tests catch every break.
// node tools/mutation-check.mjs
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const M = [
  ["js/rules.mjs", '(k) => k.at(-1) === L);', '(k) => k.includes(L));', "ends-in rules check anywhere"],
  ["js/rules.mjs", 'const V = "aeiou";', 'const V = "aeiouy";', "Y counted as a vowel"],
  ["js/rules.mjs", '(k) => /(.)\\1/.test(k)', '(k) => /(.).*\\1/.test(k)', "double letter = any repeat"],
  ["js/rules.mjs", "(k) => k[0] === k.at(-1)", "(k) => k[0] === k[1]", "same-ends checks the wrong letter"],
  ["js/rules.mjs", "c >= k[i - 1]", "c > k[i - 1]", "ABC order refuses repeats"],
  ["js/rules.mjs", "!!nm && k[0] === nm[0]", "!!nm && k[0] === 't'", "name rule ignores the asker"],
  ["js/rules.mjs", "(k) => k.length > 7)", "(k) => k.length >= 7)", "more than 7 letters includes 7"],
  ["js/rules.mjs", "(k) => k.length < 5)", "(k) => k.length <= 5)", "fewer than 5 includes 5"],
  ["js/rules.mjs", "(k) => vowels(k) === 1)", "(k) => new Set([...k].filter(isV)).size === 1)", "one vowel ignores repeats"],
  ["js/rules.mjs", "/n[gtd]$/", "/n[gt]$/", "ND not counted"],
  ["js/rules.mjs", 'isV(c) !== isV(k[i - 1])', 'true', "take-turns rule always yes"],
  ["js/rules.mjs", 's = s.replace(/^(a|an|the|some|my)\\s+/, "");', '', "articles not dropped"],
  ["js/rules.mjs", '.normalize("NFD")', '', "accents not folded"],
  ["js/rules.mjs", 'const prev = (asked || []).find((a) => a.key === k);', 'const prev = null;', "same-word asks allowed"],
  ["js/rules.mjs", "WORDS.filter((w) => w[0] === k[0]).length >= 4", "true", "name rule used with uncovered initials"],
  ["js/rules.mjs", "let ny = 2 + Math.floor(rng() * 3);                 // 2, 3 or 4 Yes\n  ny = Math.max(1, Math.min(ny, yes.length, n - 1));", "let ny = Math.floor(rng() * 7);", "test may be all Yes or all No"],
  ["js/rules.mjs", "const fresh = pool.filter((r) => !(avoid || []).includes(r.id));", "const fresh = [];", "rules repeat"],
  ["js/rules.mjs", "WORDS.filter((w) => !skip.has(w))", "WORDS.slice()", "tests reuse asked words"],
  ["js/game.mjs", "if (s.target > 0 && s.scores[by] >= s.target)", "if (s.target > 0 && s.scores[by] > s.target)", "points target off by one"],
  ["js/game.mjs", "Math.round(o.target) || 3", "Math.round(o.target) || 5", "default target not 3"],
  ["js/game.mjs", "s.scores[by]++;", "", "no point for a win"],
  ["js/game.mjs", "if (right === of) { endRound(s, seat); return s; }", "if (right >= of - 1) { endRound(s, seat); return s; }", "5 of 6 wins"],
  ["js/game.mjs", "s.last = null; s.cur = nextAsker(s, seat); return s;", "s.last = null; return s;", "turn doesn't pass after an ask"],
  ["js/game.mjs", "asks: s.asks, test: s.test,", "asks: s.asks, test: s.test, rule: s.rule,", "rule leaks to the public view"],
  ["js/game.mjs", "if (s.kind === \"friend\" && s.reveal && s.reveal.by >= 0) s.maker = s.reveal.by;", "", "winner doesn't set the next rule"],
  ["js/game.mjs", "const askers = (s) => s.people.filter((i) => i !== s.maker);", "const askers = (s) => s.people;", "the maker gets turns"],
  ["js/game.mjs", "seats[i].kind !== \"computer\" && ", "", "computer seats play"],
  ["js/game.mjs", "words: h || pickTest(", "words: pickTest(", "Back and forth deals new test words"],
  ["js/game.mjs", "people.length === 1 ? 0 :", "people.length === 0 ? 0 :", "solo has a points target"],
];
let caught = 0, total = 0;
for (const [file, from, to, what] of M) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cib-mut-"));
  for (const d of ["js", "tests"]) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true });
  fs.writeFileSync(path.join(tmp, "package.json"), '{"type":"module"}');
  const f = path.join(tmp, file), src = fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");   // Windows checkouts have CRLF
  if (!src.includes(from)) { if (!what.startsWith("(placeholder")) { total++; console.log("MISSING  " + what); } fs.rmSync(tmp, { recursive: true, force: true }); continue; }
  total++;
  fs.writeFileSync(f, src.replace(from, to));
  const r = spawnSync(process.execPath, ["--test", "tests/rules.test.mjs", "tests/game.test.mjs"], { cwd: tmp, encoding: "utf8" });
  const ok = r.status !== 0; if (ok) caught++;
  console.log((ok ? "caught   " : "MISSED   ") + what);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${caught} of ${total} breaks caught`); process.exitCode = caught === total ? 0 : 1;
