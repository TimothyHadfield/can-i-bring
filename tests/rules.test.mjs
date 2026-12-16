// The rule library, checked against words picked by hand (not by the rule code).
import test from "node:test"; import assert from "node:assert/strict";
import { RULES, answer, wordKey, cleanWord, wordProblem, pickTest, pickRule, ruleFits, ideas, ruleById } from "../js/rules.mjs";
import { WORDS } from "../js/words.mjs";

// id: [yes words, no words]  (asker's name for these: "Tim")
const F = {
  "start-s": [["sock", "salad", "swan"], ["apple", "mask", "bus"]],
  "start-b": [["ball", "bread", "banjo"], ["tub", "cab", "apple"]],
  "start-c": [["cat", "cheese", "cup"], ["rice", "dog", "ice"]],
  "start-p": [["pen", "pizza", "pear"], ["apple", "ship", "lamp"]],
  "start-m": [["map", "mug", "moose"], ["ham", "drum", "atom"]],
  "start-t": [["tent", "toast", "tuba"], ["cat", "boot", "apple"]],
  "end-e": [["cake", "rose", "apple"], ["egg", "eel", "bread"]],
  "end-t": [["hat", "tent", "boat"], ["table", "tea", "tiger"]],
  "end-r": [["chair", "tiger", "star"], ["horse", "rope", "radio"]],
  "end-n": [["pen", "lemon", "spoon"], ["nest", "net", "knife"]],
  "end-y": [["candy", "key", "toy"], ["yak", "yarn", "cherries"]],
  "end-l": [["ball", "bowl", "shell"], ["lamp", "lemon", "eagle"]],
  "end-d": [["bread", "sled", "bed"], ["dog", "desk", "doll"]],
  "end-s": [["socks", "glass", "bus"], ["sock", "snake", "sun"]],
  "has-o": [["dog", "boat", "robot"], ["cat", "bike", "ring"]],
  "has-i": [["kite", "pig", "ring"], ["cat", "dog", "bus"]],
  "has-u": [["bus", "cup", "tuba"], ["cat", "dog", "rope"]],
  "start-vowel": [["apple", "egg", "owl", "umbrella", "ice"], ["yak", "cat", "horse"]],
  "len-3": [["cat", "dog", "egg"], ["ox", "bear", "apple"]],
  "short": [["cat", "ox", "lamp"], ["apple", "horse", "chair"]],
  "long": [["umbrella", "elephant", "backpack"], ["blanket", "apple", "toaster"]],
  "end-a": [["pizza", "banana", "tuba", "tea"], ["apple", "ant", "cat"]],
  "end-k": [["book", "desk", "sock", "kayak"], ["kite", "key", "cake"]],
  "end-h": [["fish", "brush", "peach"], ["hat", "hen", "hose"]],
  "has-z": [["pizza", "zebra", "lizard"], ["pasta", "cat", "box"]],
  "has-x": [["box", "fox", "taxi"], ["socks", "cake", "kite"]],
  "has-q": [["queen", "squid", "quilt"], ["cue", "cake", "king"]],
  "has-k": [["kite", "book", "snake"], ["cat", "cup", "coat"]],
  "has-p": [["pen", "apple", "cup"], ["bat", "ball", "tub"]],
  "has-w": [["swan", "owl", "wagon"], ["van", "boat", "vase"]],
  "has-g": [["dog", "egg", "gum"], ["cat", "jar", "joke"]],
  "has-b": [["bat", "tuba", "cab"], ["cat", "pen", "dog"]],
  "has-v": [["van", "oven", "glove"], ["fan", "oar", "glow"]],
  "has-r": [["rope", "car", "bread"], ["cat", "dog", "lamp"]],
  "no-e": [["cat", "dog", "banana"], ["egg", "apple", "bee"]],
  "no-a": [["dog", "egg", "sock"], ["cat", "apple", "banana"]],
  "no-o": [["cat", "egg", "apple"], ["dog", "boat", "robot"]],
  "len-4": [["lamp", "boat", "kite"], ["cat", "apple", "ox"]],
  "len-5": [["apple", "chair", "horse"], ["lamp", "banana", "cat"]],
  "len-6": [["banana", "candle", "guitar"], ["apple", "lamp", "blanket"]],
  "len-7": [["blanket", "toaster", "giraffe"], ["banana", "apple", "umbrella"]],
  "double": [["apple", "coffee", "ball"], ["cat", "banana", "tiger"]],
  "end-vowel": [["pizza", "cake", "radio", "emu"], ["cat", "key", "dog"]],
  "first-half": [["apple", "cat", "mug"], ["nut", "zebra", "sock"]],
  "one-vowel": [["cat", "sock", "lamp"], ["apple", "boat", "banana"]],
  "vowel-pair": [["boat", "rain", "coffee"], ["cat", "banana", "apple"]],
  "has-y": [["yak", "candy", "yoyo"], ["cat", "dog", "apple"]],
  "ch-sh": [["chair", "fish", "peach"], ["cat", "cake", "hose"]],
  "same-ends": [["tent", "kayak", "eagle"], ["cat", "dog", "apple"]],
  "abc-order": [["box", "bell", "chips"], ["cat", "dog", "apple"]],
  "name": [["tent", "toast", "tuba"], ["cat", "apple", "rope"]],
  "three-vowels": [["banana", "umbrella", "avocado"], ["cat", "apple", "boat"]],
  "two-vowels": [["apple", "boat", "lemon"], ["cat", "banana", "sock"]],
  "two-consonants": [["bread", "chair", "sled"], ["cat", "apple", "yarn"]],
  "all-a-m": [["cake", "egg", "badge"], ["cat", "apple", "lamp"]],
  "even": [["lamp", "banana", "ox"], ["cat", "apple", "blanket"]],
  "repeat": [["banana", "apple", "tent"], ["cat", "lamp", "dog"]],
  "no-repeat": [["cat", "lamp", "dog"], ["banana", "apple", "tent"]],
  "last-later": [["cat", "apple", "box"], ["tuba", "sock", "rope"]],
  "end-double": [["ball", "egg", "dress", "coffee"], ["apple", "cat", "butter"]],
  "first-again": [["tent", "eagle", "kayak"], ["banana", "cat", "apple"]],
  "vowel-cons": [["ant", "owl", "egg"], ["apple", "cat", "igloo"]],
  "end-nd-ng-nt": [["ring", "tent", "hand"], ["pen", "can", "nut"]],
  "alt": [["banana", "tomato", "cat"], ["apple", "bread", "boat"]],
  "start-end-cons": [["cat", "lamp", "sock"], ["apple", "boat", "tuba"]],
  "more-vowels": [["banana", "tea", "radio"], ["cat", "lamp", "bread"]],
  "no-a-e": [["dog", "sock", "ring"], ["cat", "egg", "bread"]],
};

test("there are 60+ rules in three levels, each with a hand-made fixture", () => {
  assert.ok(RULES.length >= 60, "rules: " + RULES.length);
  for (const lv of [1, 2, 3]) assert.ok(RULES.filter((r) => r.level === lv).length >= 12, "level " + lv);
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length, "ids are unique");
  for (const r of RULES) assert.ok(F[r.id], "no fixture for " + r.id);
  for (const id of Object.keys(F)) assert.ok(ruleById(id), "fixture for a missing rule " + id);
});

test("every rule answers its hand-picked Yes and No words right", () => {
  for (const r of RULES) {
    const [yes, no] = F[r.id];
    for (const w of yes) assert.equal(answer(r, w, "Tim"), true, `${r.id}: ${w} should be Yes`);
    for (const w of no) assert.equal(answer(r, w, "Tim"), false, `${r.id}: ${w} should be No`);
  }
});

test("Tim's example: ends in R, a horse is a No", () => {
  assert.equal(answer("end-r", "horse", "Ana"), false);
  assert.equal(answer("end-r", "a guitar", "Ana"), true);
});

test("the name rule depends on who asks", () => {
  assert.equal(answer("name", "apple", "Ana"), true);
  assert.equal(answer("name", "apple", "Ben"), false);
  assert.equal(answer("name", "banjo", "ben"), true);
  assert.equal(ruleFits(ruleById("name"), ["Ana", "Ben"]), true);
  assert.equal(ruleFits(ruleById("name"), ["Ana", "Xena"]), false, "only 1 X word: the name rule is skipped");
  for (let i = 0; i < 200; i++) assert.notEqual(pickRule(3, ["Xena", "Ana"], [], Math.random).id, "name");
});

test("words are cleaned: case, articles, spaces, accents", () => {
  assert.equal(wordKey("A Horse!"), "horse");
  assert.equal(wordKey("an apple"), "apple");
  assert.equal(wordKey("the  Ice Cream"), "icecream");
  assert.equal(wordKey("Crème"), "creme");
  assert.equal(wordKey("Anchor"), "anchor", "a word that starts with 'a' keeps it");
  assert.equal(cleanWord("  a   big   horse "), "big horse");
});

test("same-word asks are blocked", () => {
  const asked = [{ w: "horse", key: "horse", yes: false }];
  assert.match(wordProblem("Horse", asked), /Already asked: horse was a No/);
  assert.match(wordProblem("a horse", asked), /Already asked/);
  assert.equal(wordProblem("horses", asked), "", "a different word is fine");
  assert.match(wordProblem("", asked), /Type something/);
  assert.match(wordProblem("7", asked), /real word/);
});

test("the word list is clean and gives every rule plenty of Yes and No words", () => {
  assert.ok(WORDS.length >= 300);
  assert.equal(new Set(WORDS).size, WORDS.length, "no repeats");
  for (const w of WORDS) assert.match(w, /^[a-z]+$/);
  for (const r of RULES) {
    const y = WORDS.filter((w) => answer(r, w, "Tim")).length;
    assert.ok(y >= 7 && WORDS.length - y >= 7, `${r.id}: ${y} Yes of ${WORDS.length}`);
  }
});

test("the guess test always has 6 new words with both Yes and No", () => {
  let seed = 7; const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const r of RULES) for (let k = 0; k < 40; k++) {
    const asked = WORDS.slice(k * 7, k * 7 + 25);   // 25 words already asked
    const t = pickTest(r, "Tim", asked, rng);
    assert.equal(t.length, 6, r.id);
    assert.equal(new Set(t).size, 6, r.id + " repeats");
    for (const w of t) assert.ok(!asked.includes(w), r.id + " gave an asked word " + w);
    const y = t.filter((w) => answer(r, w, "Tim")).length;
    assert.ok(y >= 1 && y <= 5, `${r.id}: ${y} Yes in ${t}`);
  }
});

test("rules don't repeat until the level runs out; ideas are fresh words", () => {
  const seen = [];
  for (let i = 0; i < 15; i++) { const r = pickRule(1, ["Tim"], seen, Math.random); assert.ok(!seen.includes(r.id)); assert.equal(r.level, 1); seen.push(r.id); }
  const asked = WORDS.slice(0, 400);
  for (let i = 0; i < 50; i++) { const w = ideas(asked, Math.random); assert.equal(w.length, 3); for (const x of w) assert.ok(!asked.includes(x)); }
});
