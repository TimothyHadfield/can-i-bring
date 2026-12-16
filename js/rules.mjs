// Can I Bring?: the secret rules, word cleaning and the 6-word guess test. Pure functions, no DOM.
// Every rule is about the word itself (its letters), so a computer can always answer it right.
// A rule's test gets the word's key (lower-case letters only) and the asker's name key.
import { WORDS } from "./words.mjs";

export const MAX_LEN = 24;
const V = "aeiou";
const isV = (c) => V.includes(c);
const vowels = (k) => [...k].filter(isV).length;
const counts = (k) => { const m = {}; for (const c of k) m[c] = (m[c] || 0) + 1; return m; };

// The word's key: lower case, letters only, "a / an / the / some / my" in front dropped.
// "A Horse!" -> "horse", "ice cream" -> "icecream", "Crème brûlée" -> "cremebrulee".
export function wordKey(w) {
  let s = String(w == null ? "" : w).normalize("NFD").toLowerCase().trim();
  s = s.replace(/^(a|an|the|some|my)\s+/, "");
  return s.replace(/[^a-z]/g, "");
}
// What is shown on the list: trimmed, inner spaces squeezed, the leading article dropped.
export function cleanWord(w) {
  return String(w == null ? "" : w).replace(/\s+/g, " ").trim().replace(/^(a|an|the|some|my)\s+/i, "").slice(0, MAX_LEN);
}
// Why a word can't be asked ("" = fine). asked = list of earlier { key, yes }.
export function wordProblem(w, asked) {
  const c = cleanWord(w), k = wordKey(w);
  if (!c) return "Type something to bring.";
  if (k.length < 2) return "Use a real word (letters).";
  const prev = (asked || []).find((a) => a.key === k);
  if (prev) return `Already asked: ${prev.w || k} was a ${prev.yes ? "Yes" : "No"}.`;
  return "";
}

// ------------------------------------------------------------------ the rules
// level 1 easy, 2 medium, 3 hard.
const R = [];
const add = (id, level, text, test, extra) => R.push(Object.assign({ id, level, text, test }, extra || {}));

// easy: starts / ends / has a letter
for (const L of "sbcpmt") add("start-" + L, 1, `Starts with the letter ${L.toUpperCase()}`, (k) => k[0] === L);
for (const L of "etrnylds") add("end-" + L, 1, `Ends in the letter ${L.toUpperCase()}`, (k) => k.at(-1) === L);
for (const L of "oiu") add("has-" + L, 1, `Has the letter ${L.toUpperCase()} in it`, (k) => k.includes(L));
add("start-vowel", 1, "Starts with a vowel (A, E, I, O, U)", (k) => isV(k[0]));
add("len-3", 1, "Exactly 3 letters", (k) => k.length === 3);
add("short", 1, "Fewer than 5 letters", (k) => k.length < 5);
add("long", 1, "More than 7 letters", (k) => k.length > 7);

// medium
add("end-a", 2, "Ends in the letter A", (k) => k.at(-1) === "a");
add("end-k", 2, "Ends in the letter K", (k) => k.at(-1) === "k");
add("end-h", 2, "Ends in the letter H", (k) => k.at(-1) === "h");
for (const L of "zxq") add("has-" + L, 2, `Has the letter ${L.toUpperCase()} in it`, (k) => k.includes(L));
for (const L of "kpwgbvr") add("has-" + L, 2, `Has the letter ${L.toUpperCase()} in it`, (k) => k.includes(L));
add("no-e", 2, "Has no letter E", (k) => !k.includes("e"));
add("no-a", 2, "Has no letter A", (k) => !k.includes("a"));
add("no-o", 2, "Has no letter O", (k) => !k.includes("o"));
add("len-4", 2, "Exactly 4 letters", (k) => k.length === 4);
add("len-5", 2, "Exactly 5 letters", (k) => k.length === 5);
add("len-6", 2, "Exactly 6 letters", (k) => k.length === 6);
add("len-7", 2, "Exactly 7 letters", (k) => k.length === 7);
add("double", 2, "Has a double letter (like the PP in apple)", (k) => /(.)\1/.test(k));
add("end-vowel", 2, "Ends in a vowel (A, E, I, O, U)", (k) => isV(k.at(-1)));
add("first-half", 2, "Starts with a letter from A to M", (k) => k[0] <= "m");
add("one-vowel", 2, "Has exactly one vowel (A, E, I, O, U), counting repeats", (k) => vowels(k) === 1);
add("vowel-pair", 2, "Has two vowels side by side (like OA in boat)", (k) => /[aeiou]{2}/.test(k));
add("has-y", 2, "Has the letter Y in it", (k) => k.includes("y"));
add("ch-sh", 2, "Has CH or SH in it", (k) => /ch|sh/.test(k));

// hard
add("same-ends", 3, "Starts and ends with the same letter", (k) => k[0] === k.at(-1));
add("abc-order", 3, "Its letters are in alphabetical order (repeats allowed)", (k) => [...k].every((c, i) => i === 0 || c >= k[i - 1]));
add("name", 3, "Starts with the same letter as the asker's name", (k, nm) => !!nm && k[0] === nm[0], { name: true });
add("three-vowels", 3, "Has 3 or more vowels (A, E, I, O, U), counting repeats", (k) => vowels(k) >= 3);
add("two-vowels", 3, "Has exactly 2 vowels (A, E, I, O, U), counting repeats", (k) => vowels(k) === 2);
add("two-consonants", 3, "Starts with two consonants (Y counts as a consonant)", (k) => k.length > 1 && !isV(k[0]) && !isV(k[1]));
add("all-a-m", 3, "Every letter is from A to M", (k) => [...k].every((c) => c <= "m"));
add("even", 3, "Has an even number of letters", (k) => k.length % 2 === 0);
add("repeat", 3, "Some letter appears twice or more", (k) => Object.values(counts(k)).some((n) => n > 1));
add("no-repeat", 3, "No letter appears twice", (k) => Object.values(counts(k)).every((n) => n === 1));
add("last-later", 3, "Its last letter comes later in the alphabet than its first", (k) => k.at(-1) > k[0]);
add("end-double", 3, "Ends in a double letter (like LL in ball)", (k) => k.length > 1 && k.at(-1) === k.at(-2));
add("first-again", 3, "Its first letter shows up again later in the word", (k) => k.slice(1).includes(k[0]));
add("vowel-cons", 3, "Starts with a vowel and ends with a consonant", (k) => isV(k[0]) && !isV(k.at(-1)));
add("end-nd-ng-nt", 3, "Ends in NG, NT or ND", (k) => /n[gtd]$/.test(k));
add("alt", 3, "Vowels and consonants take turns (like ba-na-na)", (k) => [...k].every((c, i) => i === 0 || isV(c) !== isV(k[i - 1])));
add("start-end-cons", 3, "Starts and ends with a consonant, and has only one vowel", (k) => !isV(k[0]) && !isV(k.at(-1)) && vowels(k) === 1);
add("more-vowels", 3, "Has at least as many vowels as consonants", (k) => vowels(k) * 2 >= k.length);
add("no-a-e", 3, "Has no A and no E", (k) => !/[ae]/.test(k));

export const RULES = R;
export const LEVELS = { 1: "Easy", 2: "Medium", 3: "Hard" };
export const ruleById = (id) => R.find((r) => r.id === id) || null;

// The answer for one word: rule + asker's name.
export function answer(rule, w, name) {
  const r = typeof rule === "string" ? ruleById(rule) : rule;
  return !!(r && r.test(wordKey(w), wordKey(name)));
}

// Can this rule be used with these players? (the name rule needs initials the word list covers)
export function ruleFits(rule, names) {
  if (!rule.name) return true;
  return (names || []).every((nm) => { const k = wordKey(nm); return k && WORDS.filter((w) => w[0] === k[0]).length >= 4; });
}

// Pick a rule for a round. level: 0 = any, 1..3; avoid = ids already played. rng = Math.random-like.
export function pickRule(level, names, avoid, rng) {
  let pool = R.filter((r) => (!level || r.level === level) && ruleFits(r, names));
  const fresh = pool.filter((r) => !(avoid || []).includes(r.id));
  if (fresh.length) pool = fresh;
  return pool[Math.floor(rng() * pool.length)];
}

// The guess test: 6 words not asked yet, with both Yes and No among them (2 to 4 Yes when the list allows).
export function pickTest(rule, name, askedKeys, rng, n = 6) {
  const r = typeof rule === "string" ? ruleById(rule) : rule;
  const skip = new Set(askedKeys || []);
  const pool = shuffle(WORDS.filter((w) => !skip.has(w)), rng);
  const yes = pool.filter((w) => answer(r, w, name)), no = pool.filter((w) => !answer(r, w, name));
  let ny = 2 + Math.floor(rng() * 3);                 // 2, 3 or 4 Yes
  ny = Math.max(1, Math.min(ny, yes.length, n - 1));
  if (n - ny > no.length) ny = n - Math.max(1, no.length);
  return shuffle(yes.slice(0, ny).concat(no.slice(0, n - ny)), rng);
}

// One word from the list that fits the rule (the round's free first Yes). "" for the asker's-name rule.
export function pickYes(rule, rng) {
  const r = typeof rule === "string" ? ruleById(rule) : rule;
  if (!r || r.name) return "";
  return shuffle(WORDS.filter((w) => answer(r, w, "")), rng)[0] || "";
}

// Three words to ask about ("Need ideas?"), none asked yet.
export function ideas(askedKeys, rng, n = 3) {
  const skip = new Set(askedKeys || []);
  return shuffle(WORDS.filter((w) => !skip.has(w)), rng).slice(0, n);
}

export function shuffle(a, rng) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
