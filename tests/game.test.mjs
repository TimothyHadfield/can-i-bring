// The game: turns, the shared list, guess tests, points target, friend mode, secrecy, random games.
import test from "node:test"; import assert from "node:assert/strict";
import { game } from "../js/game.mjs";
import { answer, ruleById, RULES } from "../js/rules.mjs";

const seats = (names) => names.map((name) => ({ kind: "human", name }));
const rng = () => 0.42;
const go = (s, seat, a) => game.apply(JSON.parse(JSON.stringify(s)), seat, a, Math.random);
function withRule(s, id) { s.rule = id; return s; }
// mark the open test right (or with k wrong)
const marks = (s, wrong = 0) => s.test.words.map((w, i) => answer(s.rule, w, s.names[s.test.seat]) !== (i < wrong));

test("Tim's example: rule ends in R, 'Can I bring a horse?' = No, then the next player's turn", () => {
  let s = withRule(game.setup(3, { level: 1 }, rng, seats(["Ana", "Ben", "Cy"])), "end-r");
  assert.deepEqual(game.toAct(s), [0]);
  s = go(s, 0, { t: "ask", w: "a horse" });
  assert.deepEqual(s.asks.at(-1), { seat: 0, w: "horse", key: "horse", yes: false });
  assert.deepEqual(game.toAct(s), [1]);
  s = go(s, 1, { t: "ask", w: "Guitar" });
  assert.equal(s.asks.at(-1).yes, true);
  assert.deepEqual(game.toAct(s), [2]);
  assert.throws(() => go(s, 0, { t: "ask", w: "star" }), /Not your turn/);
  assert.throws(() => go(s, 2, { t: "ask", w: "Horse" }), /Already asked: horse was a No/);
  s = go(s, 2, { t: "ask", w: "star" });
  assert.deepEqual(game.toAct(s), [0], "back to the first player");
});

test("a guess is a 6-word test: all right wins the round and shows the rule", () => {
  let s = withRule(game.setup(2, { level: 1 }, rng, seats(["Ana", "Ben"])), "end-r");
  s = go(s, 0, { t: "guess" });
  assert.equal(s.test.words.length, 6); assert.equal(s.test.seat, 0);
  assert.deepEqual(game.toAct(s), [0], "the guesser finishes the test");
  assert.throws(() => go(s, 0, { t: "ask", w: "cat" }), /isn't allowed/);
  assert.throws(() => go(s, 0, { t: "mark", marks: [true] }), /Mark every word/);
  s = go(s, 0, { t: "mark", marks: marks(s) });
  assert.equal(s.phase, "over"); assert.equal(s.scores[0], 1);
  assert.equal(s.reveal.text, "Ends in the letter R"); assert.equal(s.reveal.by, 0);
});

test("a wrong test says how many were right and passes the turn, no other penalty", () => {
  let s = withRule(game.setup(2, {}, rng, seats(["Ana", "Ben"])), "double");
  s = go(s, 0, { t: "guess" });
  s = go(s, 0, { t: "mark", marks: marks(s, 2) });
  assert.deepEqual(s.last, { seat: 0, right: 4, of: 6 });
  assert.equal(s.phase, "play"); assert.equal(s.scores[0], 0); assert.deepEqual(game.toAct(s), [1]);
});

test("a guess can be taken back: same player, nothing counted, the same 6 words until the next ask", () => {
  let s = withRule(game.setup(2, {}, rng, seats(["Ana", "Ben"])), "end-r");
  s = go(s, 0, { t: "guess" });
  const words = s.test.words;
  assert.throws(() => go(s, 1, { t: "unguess" }), /Not your turn/);
  s = go(s, 0, { t: "unguess" });
  assert.equal(s.test, null); assert.equal(s.tries, 0); assert.equal(s.last, null); assert.deepEqual(game.toAct(s), [0]);
  assert.throws(() => go(s, 0, { t: "unguess" }), /isn't allowed/);
  s = go(s, 0, { t: "guess" });
  assert.deepEqual(s.test.words, words, "no new words by going back and forth");
  s = go(s, 0, { t: "unguess" });
  assert.ok(!JSON.stringify(game.publicView(s)).includes('"held"'), "the held words stay with the host");
  s = go(s, 0, { t: "ask", w: "horse" }); s = go(s, 1, { t: "ask", w: "guitar" });
  let changed = false;                             // after an ask the words are drawn again
  for (let k = 0; k < 20 && !changed; k++) changed = go(s, 0, { t: "guess" }).test.words.join() !== words.join();
  assert.ok(changed);
});

test("first to the points target (default 3) wins; play again resets", () => {
  let s = game.setup(2, {}, rng, seats(["Ana", "Ben"]));
  assert.equal(s.target, 3);
  for (let r = 0; r < 3; r++) {
    if (s.cur !== 0) s = go(s, s.cur, { t: "ask", w: "x" + "abcdefg"[r] + "yz" });
    s = go(s, 0, { t: "guess" }); s = go(s, 0, { t: "mark", marks: marks(s) });
    if (r < 2) { assert.equal(s.phase, "over"); s = go(s, 1, { t: "next", r: s.round }); assert.equal(s.phase, "play"); assert.equal(s.asks.length, 0); }
  }
  assert.equal(s.phase, "won"); assert.equal(s.winner, 0); assert.deepEqual(s.scores, [3, 0]);
  assert.equal(new Set(s.used).size, 3, "a new rule each round");
  s = go(s, 1, { t: "again", g: s.gameNo });
  assert.deepEqual(s.scores, [0, 0]); assert.equal(s.phase, "play"); assert.equal(s.gameNo, 2);
  const t5 = game.setup(2, { target: 5 }, rng, seats(["A", "B"]));
  assert.equal(t5.target, 5);
});

test("the round starter moves round to round", () => {
  let s = game.setup(3, {}, rng, seats(["Ana", "Ben", "Cy"]));
  assert.equal(s.cur, 0);
  s = go(s, 0, { t: "giveup" });
  assert.equal(s.phase, "over"); assert.equal(s.reveal.by, -1); assert.deepEqual(s.scores, [0, 0, 0]);
  s = go(s, 2, { t: "next" });
  assert.equal(s.cur, 1);
});

test("solo practice: one player, no points target, counts asks and tries", () => {
  let s = withRule(game.setup(1, { level: 2 }, rng, seats(["Tim"])), "has-z");
  assert.equal(s.target, 0);
  s = go(s, 0, { t: "ask", w: "pizza" }); s = go(s, 0, { t: "ask", w: "cat" });
  assert.deepEqual(game.toAct(s), [0]);
  s = go(s, 0, { t: "guess" }); s = go(s, 0, { t: "mark", marks: marks(s, 1) });
  s = go(s, 0, { t: "guess" }); s = go(s, 0, { t: "mark", marks: marks(s) });
  assert.equal(s.phase, "over", "solo never reaches 'won'");
  assert.equal(s.reveal.asks, 2); assert.equal(s.reveal.tries, 2);
});

test("the secret rule never shows in what players see", () => {
  for (const r of RULES) {
    let s = withRule(game.setup(3, {}, rng, seats(["Ana", "Ben", "Cy"])), r.id);
    s = go(s, 0, { t: "ask", w: "apple" });
    const pv = game.publicView(s), pub = JSON.stringify(pv) + JSON.stringify(game.privateView(s, 1)) + JSON.stringify(game.privateView(s, 0));
    assert.ok(!pub.includes('"' + r.id + '"'), "rule id leaked: " + r.id);
    assert.ok(!("rule" in pv) && !("used" in pv), "no rule fields in the public view");
    assert.ok(!pub.includes(r.text), "rule text leaked: " + r.id);
  }
});

test("a friend sets the rule: types it, answers each ask, judges guesses; the winner sets the next rule", () => {
  assert.throws(() => game.setup(2, { kind: "friend" }, rng, seats(["A", "B"])), /at least 3/);
  let s = game.setup(3, { kind: "friend", maker: 0 }, rng, seats(["Ana", "Ben", "Cy"]));
  assert.equal(s.phase, "rule"); assert.deepEqual(game.toAct(s), [0]);
  assert.throws(() => go(s, 0, { t: "rule", text: " " }), /Type the rule/);
  s = go(s, 0, { t: "rule", text: "Things that are green" });
  assert.equal(s.cur, 1, "the maker never asks");
  assert.deepEqual(game.privateView(s, 0), { rule: "Things that are green" });
  assert.deepEqual(game.privateView(s, 1), {});
  assert.ok(!JSON.stringify(game.publicView(s)).includes("green"));
  s = go(s, 1, { t: "ask", w: "frog" });
  assert.deepEqual(game.toAct(s), [0], "the maker answers");
  s = go(s, 0, { t: "judge", yes: true });
  assert.deepEqual(s.asks.at(-1), { seat: 1, w: "frog", key: "frog", yes: true });
  assert.deepEqual(game.toAct(s), [2]);
  s = go(s, 2, { t: "guess" }); s = go(s, 0, { t: "verdict", right: false });
  assert.equal(s.last.said, true); assert.deepEqual(game.toAct(s), [1]);
  s = go(s, 1, { t: "ask", w: "fire truck" }); s = go(s, 0, { t: "judge", yes: false });
  assert.equal(s.asks.at(-1).yes, false); assert.deepEqual(game.toAct(s), [2]);
  s = go(s, 2, { t: "guess" }); s = go(s, 0, { t: "verdict", right: true });
  assert.equal(s.phase, "over"); assert.equal(s.scores[2], 1); assert.equal(s.reveal.text, "Things that are green");
  s = go(s, 1, { t: "next" });
  assert.equal(s.maker, 2, "Cy guessed it, so Cy sets the next rule"); assert.equal(s.phase, "rule"); assert.deepEqual(game.toAct(s), [2]);
  s = go(s, 2, { t: "rule", text: "Round things" });
  assert.deepEqual(game.toAct(s), [0], "Ana asks now");
});

test("a friend's rule online: a typed guess shows to the maker; an away maker never stalls the table", () => {
  let s = game.setup(3, { kind: "friend", maker: 0 }, rng, seats(["Ana", "Ben", "Cy"]));
  s = go(s, 0, { t: "rule", text: "Things that are green" });
  s = go(s, 1, { t: "guess", g: "  green   things " });
  assert.deepEqual(s.pending, { kind: "guess", seat: 1, g: "green things" }, "the maker reads the typed guess");
  assert.equal(game.publicView(s).pending.g, "green things");
  s = go(s, 0, { t: "verdict", right: false });
  assert.equal(s.last.g, "green things", "everyone sees what the wrong guess was");
  s = go(s, 2, { t: "guess" });
  assert.deepEqual(s.pending, { kind: "guess", seat: 2 }, "a spoken guess (same room) still works");
  // an away maker: the table's computer can't make up or judge a rule, so it passes the job on / ends the round
  let r = game.setup(3, { kind: "friend", maker: 0 }, rng, seats(["Ana", "Ben", "Cy"]));
  r = go(r, 0, game.bot({ pub: game.publicView(r) }, 0, rng));
  assert.equal(r.phase, "rule"); assert.equal(r.maker, 1, "the next player makes the rule instead"); assert.deepEqual(game.toAct(r), [1]);
  r = go(r, 1, { t: "rule", text: "Round things" });
  r = go(r, 2, { t: "ask", w: "ball" });
  r = go(r, 1, game.bot({ pub: game.publicView(r) }, 1, rng));
  assert.equal(r.phase, "over"); assert.equal(r.reveal.by, -1, "an away maker can't answer: the round ends, no point");
});

test("computer and empty seats sit out; an away player's seat is played fairly", () => {
  const st = [{ kind: "human", name: "Ana" }, { kind: "computer", name: "C" }, { kind: "human", name: "Ben" }, { kind: "empty", name: "" }];
  let s = game.setup(4, {}, rng, st);
  assert.deepEqual(s.people, [0, 2]);
  s = go(s, 0, { t: "ask", w: "cat" });
  assert.deepEqual(game.toAct(s), [2]);
  const a = game.bot({ pub: game.publicView(s), mine: {}, state: s }, 2, Math.random);
  assert.equal(a.t, "ask"); s = go(s, 2, a);
});

test("free first Yes (option): each game-set round opens with one word that fits, from the game", () => {
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let g = 0; g < 200; g++) {
    let s = game.setup(3, { level: g % 4, example: true }, r, seats(["Ana", "Ben", "Cy"]));
    const rule = ruleById(s.rule);
    if (rule.name) { assert.equal(s.asks.length, 0, "no example for the asker's-name rule"); continue; }
    assert.equal(s.asks.length, 1, "one example word");
    const ex = s.asks[0];
    assert.equal(ex.seat, -1, "made by the game, not a player"); assert.equal(ex.yes, true);
    assert.equal(answer(s.rule, ex.w, ""), true, "the example fits the rule " + s.rule);
    assert.equal(s.cur, 0, "the first player still asks first");
    assert.throws(() => go(s, 0, { t: "ask", w: ex.w }), /Already asked/);
  }
  // solo: the example is not counted as an ask
  let s = withRule(game.setup(1, { level: 1, example: true }, rng, seats(["Tim"])), "has-o");
  s.asks = [{ seat: -1, w: "boat", key: "boat", yes: true }];
  s = go(s, 0, { t: "ask", w: "cat" });
  s = go(s, 0, { t: "guess" }); s = go(s, 0, { t: "mark", marks: marks(s) });
  assert.equal(s.reveal.asks, 1, "1 real ask, the free example doesn't count");
  // the next round gets a fresh example; off by default; never with a friend's rule
  s = go(s, 0, { t: "next" });
  assert.ok(s.asks.length <= 1 && s.asks.every((a) => a.seat === -1));
  assert.equal(game.setup(2, { level: 1 }, rng, seats(["A", "B"])).asks.length, 0, "off unless asked for");
  let f = game.setup(3, { kind: "friend", example: true }, rng, seats(["Ana", "Ben", "Cy"]));
  f = go(f, 0, { t: "rule", text: "Green things" });
  assert.equal(f.asks.length, 0, "a friend's rule has no example");
});

test("300 random games: no stuck state, JSON-safe, rules always answered by the rule", () => {
  let seed = 1; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let g = 0; g < 300; g++) {
    const n = 1 + (g % 6);
    let s = game.setup(n, { level: g % 4, target: 1 + (g % 3), example: g % 2 === 0 }, r, seats(Array.from({ length: n }, (_, i) => "P" + "abcdefgh"[i])));
    for (let step = 0; step < 3000; step++) {
      const who = game.toAct(s); assert.ok(who.length, "stuck"); const seat = who[0];
      let a;
      if (s.phase === "over") a = { t: "next" };
      else if (s.phase === "won") break;
      else if (s.test) a = { t: "mark", marks: r() < 0.5 ? marks(s) : s.test.words.map(() => r() < 0.5) };
      else a = r() < 0.15 ? { t: "guess" } : game.bot({ pub: game.publicView(s) }, seat, r);
      const before = s.asks.length;
      s = game.apply(JSON.parse(JSON.stringify(s)), seat, a, r);
      if (a.t === "ask") assert.equal(s.asks.at(-1).yes, answer(s.rule, a.w, s.names[seat]));
      if (a.t === "ask") assert.equal(s.asks.length, before + 1);
      assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
      if (n === 1 && s.phase === "over") break;
    }
    if (n > 1) assert.equal(s.phase, "won", "game " + g + " ended");
  }
});
