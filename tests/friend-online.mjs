// "A friend sets the rule" online, three phones on the REAL shared Firestore (a throwaway room, left at the end).
// node tests/friend-online.mjs <url> [outDir]
// Everything a remote game needs is on screen: the host picks "A friend sets it", types the rule; asks get
// Yes / No taps from the host's phone; a guess is TYPED and shows on the host's phone for Right / Wrong.
// The rule never reaches the other phones until the round ends.
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8131/", out = process.argv[3] || null;
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };
const b = await pw.webkit.launch();
const dev = { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } };
const mk = async (tag) => { const ctx = await b.newContext(dev), page = await ctx.newPage(); page.setDefaultTimeout(30000); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); await page.goto(url); await page.waitForFunction(() => window.CanIBring); return { page, errs, tag }; };
const shot = (p, n) => (out ? p.page.screenshot({ path: path.join(out, `fr-${p.tag}-${n}.png`) }) : null);
const RULE = "Things that are green";
const H = await mk("host"), A = await mk("ana"), B = await mk("ben");
const HN = "Ho" + Math.floor(1000 + Math.random() * 9000);
const noRule = async (p, when) => ok(!(await p.page.evaluate(() => document.body.innerText + JSON.stringify(window.CanIBring.snap))).includes("green"), `${p.tag}: no rule on screen or in its data ${when}`);
try {
  await H.page.click("[data-act=online]"); await H.page.fill("#netName", HN); await H.page.click("[data-act=netcreate]");
  await H.page.waitForSelector("#netCodeShow"); const code = (await H.page.textContent("#netCodeShow")).trim();
  for (const [p, n] of [[A, "Ana"], [B, "Ben"]]) { await p.page.click("[data-act=online]"); await p.page.fill("#netName", n); await p.page.fill("#netCode", code); await p.page.click("[data-act=netjoin]"); await p.page.waitForSelector(".net-people"); }
  await H.page.waitForFunction(() => /Ana/.test(document.querySelector(".net-people").textContent) && /Ben/.test(document.querySelector(".net-people").textContent));
  await H.page.click("[data-netwho=friend]");
  await A.page.waitForFunction(() => /A friend sets the rule/.test(document.querySelector(".setup").textContent));
  ok(true, "the lobby shows 'A friend sets the rule' on the others' phones");
  await shot(H, "1-lobby");
  await H.page.click("[data-act=netstart]");
  await H.page.waitForSelector("#rule");
  ok(true, "the host types the rule straight away (no pass-the-phone cover online)");
  await A.page.waitForSelector(".game");
  ok(/makes up a secret rule/.test(await A.page.textContent(".stage")) && !(await A.page.$("[data-act=uncover]")), "the others wait, with no cover button");
  await H.page.fill("#rule", RULE); await H.page.click("[data-act=setrule]");
  await H.page.waitForFunction((r) => document.querySelector(".stage").textContent.includes(r), RULE);
  ok(true, "the host's phone shows 'Your rule'");
  await A.page.waitForSelector("#word");
  await noRule(A, "while playing"); await noRule(B, "while playing");
  await A.page.fill("#word", "frog"); await A.page.click("[data-act=ask]");
  await H.page.waitForSelector("[data-act=judge][data-v='1']");
  ok(/Can I bring a\s*frog/.test(await H.page.textContent(".stage")), "the host sees Ana's ask with Yes / No");
  await shot(H, "2-judge");
  await H.page.click("[data-act=judge][data-v='1']");
  await B.page.waitForSelector("#word");
  ok(/frog/.test(await B.page.textContent(".col.y")), "Ben sees frog on the Yes list");
  await B.page.click("[data-act=guess]");
  await B.page.waitForSelector("#guess");
  await shot(B, "3-guess");
  await B.page.fill("#guess", "green stuff"); await B.page.click("[data-act=sendguess]");
  await H.page.waitForSelector("[data-act=verdict][data-v='1']");
  ok(/green stuff/.test(await H.page.textContent(".stage")), "the host reads Ben's typed guess");
  await A.page.waitForFunction(() => /green stuff/.test(document.querySelector(".stage").textContent));
  ok(true, "Ana sees Ben's guess too");
  await shot(H, "4-verdict"); await shot(A, "4-watch");
  await H.page.click("[data-act=verdict][data-v='1']");
  for (const p of [H, A, B]) await p.page.waitForSelector(".rule-box");
  ok((await B.page.textContent(".rule-box")).trim() === RULE && /Ben got it/.test(await A.page.textContent(".stage")), "everyone sees the rule and that Ben got it");
  await shot(B, "5-over");
  await A.page.click("[data-act=next]");
  await B.page.waitForSelector("#rule");
  ok(true, "Ben guessed it, so Ben types the next rule");
  for (const p of [H, A, B]) ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), p.tag + ": no sideways scroll");
} catch (e) { ok(false, String(e.message).split("\n")[0]); if (out) for (const p of [H, A, B]) await shot(p, "x"); }
try { await H.page.click("#tabs [data-tab=settings]"); await H.page.click("[data-act=netleave]"); await H.page.waitForTimeout(1500); } catch (e) { /* ignore */ }
for (const p of [H, A, B]) ok(!p.errs.length, p.tag + ": no page errors " + p.errs.slice(0, 2).join(" | "));
await b.close();
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
