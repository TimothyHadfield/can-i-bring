// Challenge games + game log (solo practice), headless: node tests/challenge-ui.mjs <url> [shotDir]
import { check } from '../tools/challenge-check.mjs';
const solveIt = (p) => p.evaluate(async () => {
  const R = await import('./js/rules.mjs'), q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
  q('#word').value = 'pizza'; q('[data-act=ask]').click(); await w(150);
  q('[data-act=guess]').click(); await w(150);
  const s = window.CanIBring.L.s;
  s.test.words.forEach((x, i) => q(`[data-mark="${i}"][data-v="${R.answer(s.rule, x, s.names[0]) ? 1 : 0}"]`).click());
  q('[data-act=check]').click();
});
await check({
  game: 'can-i-bring', url: process.argv[2], out: process.argv[3],
  setup: async (p) => { await p.click('#tabs [data-tab="play"]'); const b = p.locator('#v-play [data-act="solo"]'); if (await b.isVisible().catch(() => false)) await b.click(); await p.waitForTimeout(200); },
  start: async (p) => { await p.click('[data-act="solostart"]'); await p.waitForTimeout(300); },
  move: async (p) => { await p.fill('#word', 'kite'); await p.click('[data-act=ask]'); },
  resume: async () => {},
  leave: async (p) => { await p.click('#tabs [data-tab="settings"]'); await p.click('#v-settings [data-act="quit"]'); },
  home: async (p) => { await p.click('#tabs [data-tab="play"]'); await p.waitForTimeout(300); },
  lost: () => localStorage.removeItem('canibring:game'),
  finish: async (p) => { await solveIt(p); },
  finishMs: 8000, need: ['sc', 'v'], x: ['tries'],
  verify: (g) => (g.sc === 1 && g.r === 'w' && g.m === 'solo' ? true : JSON.stringify(g)),
});
