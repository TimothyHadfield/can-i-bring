// Can I Bring?: the game in the shape the shared online kit wants (js/online.js = _online/online.js).
// Solo practice, one phone and the "a friend sets the rule" mode drive the same functions directly.
//
// kind "auto": the game picks a secret rule (rules.mjs) and answers every ask at once.
// kind "friend": one player (the maker) types a rule in words and taps Yes / No for each ask and each guess.
// On your turn you either ask "Can I bring a ___?" or guess. A guess ("auto") is a test of 6 new words:
// mark each one; all right = you win the round (a point) and the rule is shown; otherwise you are told how
// many were right and the turn passes. First to `target` points wins the game (target 0 = solo, no end).
// Phases: "rule" (the maker is typing) · "play" · "over" (round over, the rule shown) · "won" (game over).
import { wordKey, cleanWord, wordProblem, answer, pickRule, pickTest, pickYes, ideas, ruleById, LEVELS } from "./rules.mjs";

const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
export const MIN_PLAYERS = 2, MAX_PLAYERS = 8, RULE_LEN = 80;

const askers = (s) => s.people.filter((i) => i !== s.maker);
function nextAsker(s, seat) {
  const a = askers(s), k = a.indexOf(seat);
  return a[(k + 1) % a.length];
}

function newRound(s, rng) {
  s.round++; s.asks = []; s.test = null; s.held = null; s.pending = null; s.last = null; s.reveal = null; s.tries = 0; s.skip = [];
  const a = askers(s);
  s.cur = s.starter = s.round === 1 || !a.includes(s.starter) ? a[0] : nextAsker(s, s.starter);
  if (s.kind === "auto") {
    const r = pickRule(s.level, s.people.map((i) => s.names[i]), s.used, rng);
    s.rule = r.id; s.used.push(r.id); if (s.used.length > 40) s.used.shift();
    s.phase = "play";
    const ex = s.example ? pickYes(r, rng) : "";   // the free first Yes, like a picnic leader's own example
    if (ex) s.asks.push({ seat: -1, w: ex, key: wordKey(ex), yes: true });
  } else { s.rule = ""; s.phase = "rule"; }
}

function endRound(s, by) {
  const r = s.kind === "auto" ? ruleById(s.rule) : null;
  s.reveal = { text: r ? r.text : s.rule, level: r ? r.level : 0, by, asks: s.asks.filter((a) => a.seat >= 0).length, tries: s.tries };
  s.test = null; s.pending = null; s.skip = [];
  if (by >= 0) {
    s.scores[by]++;
    if (s.target > 0 && s.scores[by] >= s.target) { s.phase = "won"; s.winner = by; return; }
  }
  s.phase = "over";
}

export const game = {
  id: "can-i-bring", minSeats: 1, maxSeats: MAX_PLAYERS,

  // options: { kind: "auto" | "friend", level: 0 any | 1 | 2 | 3, target: points to win (0 = no end), maker: seat }
  setup(n, options, rng, seats) {
    const o = options || {}, people = [];
    for (let i = 0; i < n; i++) if (!seats || !seats[i] || (seats[i].kind !== "computer" && seats[i].kind !== "empty")) people.push(i);
    const kind = o.kind === "friend" ? "friend" : "auto";
    if (people.length < (kind === "friend" ? 3 : 1)) throw new Error(kind === "friend" ? "A friend's rule needs at least 3 players." : "Nobody to play.");
    const s = {
      v: 1, n, kind,
      names: Array.from({ length: n }, (_, i) => clean(seats && seats[i] && seats[i].name, 20) || "Player " + (i + 1)),
      people, level: [0, 1, 2, 3].includes(o.level) ? o.level : 1,
      target: people.length === 1 ? 0 : Math.max(1, Math.min(10, Math.round(o.target) || 3)),
      maker: kind === "friend" ? (people.includes(o.maker) ? o.maker : people[0]) : -1,
      scores: Array(n).fill(0), round: 0, starter: -1, cur: -1, rule: "", used: [], asks: [], test: null, pending: null,
      last: null, reveal: null, tries: 0, phase: "play", winner: -1, gameNo: 1, skip: [],
      example: o.example === true,   // a free first Yes each round (game-set rules only)
    };
    newRound(s, rng);
    return s;
  },

  toAct(s) {
    if (s.phase === "over" || s.phase === "won") return s.people.filter((i) => !s.skip.includes(i));
    if (s.phase === "rule" || s.pending) return [s.maker];
    return [s.cur];
  },

  apply(s, seat, a, rng) {
    if (!a || !game.toAct(s).includes(seat)) throw new Error("Not your turn.");
    const t = a.t;
    if (t === "pass") {                                    // a computer playing an away player's seat, between rounds
      if (s.phase === "over" || s.phase === "won") { s.skip.push(seat); return s; }
      if (s.phase === "rule") {   // an away maker: the next player makes the rule, the one after them asks first
        const k = s.people.indexOf(s.maker), m = s.people.length;
        s.maker = s.people[(k + 1) % m];
        if (s.cur === s.maker) s.cur = s.starter = s.people[(k + 2) % m];
        return s;
      }
      throw new Error("That move isn't allowed now.");
    }
    if (t === "next" && s.phase === "over") {
      if (a.r != null && a.r !== s.round) throw new Error("The next round already started.");
      if (s.kind === "friend" && s.reveal && s.reveal.by >= 0) s.maker = s.reveal.by;   // the winner sets the next rule
      else if (s.kind === "friend") s.maker = s.people[(s.people.indexOf(s.maker) + 1) % s.people.length];
      newRound(s, rng); return s;
    }
    if (t === "again" && s.phase === "won") {
      if (a.g != null && a.g !== s.gameNo) throw new Error("A new game already started.");
      s.gameNo++; s.scores = Array(s.n).fill(0); s.round = 0; s.winner = -1;
      if (s.kind === "friend") s.maker = s.people[(s.people.indexOf(s.maker) + 1) % s.people.length];
      newRound(s, rng); return s;
    }
    if (s.phase === "rule" && t === "rule") {
      const text = clean(a.text, RULE_LEN);
      if (text.length < 2) throw new Error("Type the rule first.");
      s.rule = text; s.phase = "play"; return s;
    }
    if (s.phase !== "play") throw new Error("That move isn't allowed now.");

    // ---- the maker answers (friend mode)
    if (s.pending) {
      const p = s.pending;
      if (t === "judge" && p.kind === "ask") {
        s.asks.push({ seat: p.seat, w: p.w, key: p.key, yes: !!a.yes }); s.pending = null; s.cur = nextAsker(s, p.seat); return s;
      }
      if (t === "verdict" && p.kind === "guess") {
        s.tries++; s.pending = null;
        if (a.right) { endRound(s, p.seat); return s; }
        s.last = { seat: p.seat, said: true, right: 0, of: 0 }; if (p.g) s.last.g = p.g; s.cur = nextAsker(s, p.seat); return s;
      }
      if (t === "unguess" && p.kind === "guess") { s.pending = null; return s; }
      if (t === "giveup") { endRound(s, -1); return s; }
      throw new Error("Waiting for " + s.names[s.maker] + " to answer.");
    }

    // ---- the asker's turn
    if (t === "giveup" && !s.test) { endRound(s, -1); return s; }
    if (t === "ask" && !s.test) {
      const why = wordProblem(a.w, s.asks);
      if (why) throw new Error(why);
      const w = cleanWord(a.w), key = wordKey(a.w);
      if (s.kind === "friend") { s.pending = { kind: "ask", seat, w, key }; return s; }
      s.asks.push({ seat, w, key, yes: answer(s.rule, w, s.names[seat]) });
      s.last = null; s.cur = nextAsker(s, seat); return s;
    }
    if (t === "guess" && !s.test) {
      if (s.kind === "friend") {   // online the guess is typed (g) for the maker to read; in the same room it can be said out loud
        s.pending = { kind: "guess", seat }; const g = clean(a.g, RULE_LEN); if (g) s.pending.g = g;
        return s;
      }
      const h = s.held && s.held.seat === seat && s.held.asks === s.asks.length ? s.held.words : null;
      s.test = { seat, words: h || pickTest(s.rule, s.names[seat], s.asks.map((x) => x.key), rng) };
      return s;
    }
    if (t === "unguess" && s.test) {   // back to asking; the same 6 words come back until the next ask, so it can't be used to fish for easy ones
      s.held = { seat, asks: s.asks.length, words: s.test.words }; s.test = null; return s;
    }
    if (t === "mark" && s.test) {
      const m = a.marks;
      if (!Array.isArray(m) || m.length !== s.test.words.length || m.some((x) => typeof x !== "boolean")) throw new Error("Mark every word Yes or No.");
      s.tries++;
      const right = s.test.words.filter((w, i) => answer(s.rule, w, s.names[seat]) === m[i]).length, of = s.test.words.length;
      s.test = null; s.held = null;
      if (right === of) { endRound(s, seat); return s; }
      s.last = { seat, right, of }; s.cur = nextAsker(s, seat); return s;
    }
    throw new Error("That move isn't allowed now.");
  },

  publicView(s) {
    return {
      n: s.n, kind: s.kind, names: s.names, people: s.people, level: s.level, target: s.target, maker: s.maker,
      scores: s.scores, round: s.round, cur: s.cur, phase: s.phase, winner: s.winner, gameNo: s.gameNo,
      asks: s.asks, test: s.test, pending: s.pending, last: s.last, reveal: s.reveal, tries: s.tries,
    };
  },

  // The rule is a secret from everyone, except the friend who wrote it.
  privateView(s, seat) { return s.kind === "friend" && seat === s.maker && s.rule ? { rule: s.rule } : {}; },

  // A computer playing an away player's seat: asks a random word, marks a test at random.
  bot(ctx, seat, rng) {
    const p = ctx.pub;
    if (p.phase === "over" || p.phase === "won") return { t: "pass" };
    if (p.kind === "friend" && seat === p.maker) return p.phase === "rule" ? { t: "pass" } : { t: "giveup" };   // can't make up or judge a rule
    if (p.test && p.test.seat === seat) return { t: "mark", marks: p.test.words.map(() => rng() < 0.5) };
    return { t: "ask", w: ideas(p.asks.map((x) => x.key), rng, 1)[0] };
  },

  isOver() { return false; },   // after a win the table stays open for "Play again"
};

export { LEVELS, ideas, wordKey };
