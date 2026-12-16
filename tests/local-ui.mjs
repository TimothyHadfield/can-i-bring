// One phone, solo and "a friend sets the rule", headless, at iPhone size (WebKit) and laptop (Chromium).
// node tests/local-ui.mjs <url> [outDir]
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8131/", out = process.argv[3] || null;
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };

async function run(tag, engine, ctxOpt) {
  const b = await pw[engine].launch(), ctx = await b.newContext({ ...ctxOpt, serviceWorkers: "block" }), page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const shot = (n) => (out ? page.screenshot({ path: path.join(out, `${tag}-${n}.png`) }) : null);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1);
  const onScreen = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.width > 0; }, sel);
  const text = (s) => page.textContent(s);
  const ask = async (w) => { await page.fill("#word", w); await page.click("[data-act=ask]"); };
  // mark the open test: right = all right, else the first `wrong` wrong
  const mark = (wrong) => page.evaluate(async (wrong) => {
    const R = await import("./js/rules.mjs"), s = window.CanIBring.L.s;
    s.test.words.forEach((w, i) => { const y = R.answer(s.rule, w, s.names[s.test.seat]) !== (i < wrong); document.querySelector(`[data-mark="${i}"][data-v="${y ? 1 : 0}"]`).click(); });
  }, wrong);
  try {
    await page.goto(url); await page.waitForFunction(() => window.CanIBring);
    await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForFunction(() => window.CanIBring);
    await shot("0-home"); ok(await fits(), `${tag}: home fits, no scroll`);
    ok(await onScreen("[data-act=local]"), `${tag}: Start is on screen`);
    for (const [i, n] of ["Ana", "Ben", "Cy"].entries()) await page.fill(`[data-name="${i}"]`, n);
    await page.click("[data-act=local]");
    await page.evaluate(() => { const L = window.CanIBring.L; L.s.rule = "end-r"; });   // Tim's example rule
    ok(/Ana's turn/.test(await text(".phase")), `${tag}: Ana starts`);
    ok(await onScreen("#word") && await onScreen("[data-act=guess]"), `${tag}: ask box and Guess on screen`);
    await ask("a horse");
    ok(/Can I bring a horse\?\s*No/.test(await text(".stage")), `${tag}: "Can I bring a horse?" No`);
    ok(/horse/.test(await text(".col.n")), `${tag}: horse on the No list`);
    ok(/Ben's turn/.test(await text(".phase")), `${tag}: then Ben's turn`);
    await ask("Guitar");
    ok(/Yes/.test(await text(".stage .ans")) && /Guitar/.test(await text(".col.y")), `${tag}: guitar is a Yes`);
    await ask("HORSE");
    ok(/Already asked: horse was a No/.test(await text(".say-err")), `${tag}: same word blocked`);
    ok(/Cy's turn/.test(await text(".phase")), `${tag}: a blocked ask keeps the turn`);
    await page.click("[data-act=ideas]");
    ok((await page.locator("[data-idea]").count()) === 3, `${tag}: Need ideas? shows 3 words`);
    await page.click("[data-idea]");
    ok((await page.inputValue("#word")).length > 1, `${tag}: tapping an idea fills the box`);
    await shot("1-play"); ok(await fits(), `${tag}: table fits, no scroll`);
    await page.click("[data-act=ask]");
    // Ana guesses wrong (4 of 6)
    await page.click("[data-act=guess]");
    ok((await page.locator(".test .tw").count()) === 6, `${tag}: guess shows 6 words`);
    ok(await page.isDisabled("[data-act=check]"), `${tag}: Check waits until all 6 are marked`);
    await mark(2); await shot("2-test"); ok(await onScreen("[data-act=check]"), `${tag}: Check on screen`);
    await page.click("[data-act=check]");
    ok(/4 of 6/.test(await text(".stage")), `${tag}: wrong test says 4 of 6 right`);
    ok(/Ben's turn/.test(await text(".phase")), `${tag}: and the turn passes`);
    // Ben guesses right
    await page.click("[data-act=guess]"); await mark(0); await page.click("[data-act=check]");
    ok(/Ends in the letter R/.test(await text(".rule-box")), `${tag}: right test shows the rule`);
    ok(/Ben got it/.test(await text(".stage")), `${tag}: Ben gets the point`);
    await shot("3-over"); ok(await fits(), `${tag}: round over fits`);
    await page.reload(); await page.waitForFunction(() => window.CanIBring);
    ok(/Ends in the letter R/.test(await text(".rule-box")), `${tag}: a reload keeps the game`);
    // Ben wins 2 more rounds
    for (let r = 0; r < 2; r++) {
      await page.click("[data-act=next]");
      while (!/Ben's turn/.test(await text(".phase"))) await ask("q" + r + Math.random().toString(36).slice(2, 7));
      await page.click("[data-act=guess]"); await mark(0); await page.click("[data-act=check]");
    }
    ok(/Ben wins 3–0/.test(await text(".stage")), `${tag}: first to 3 wins`);
    await page.waitForTimeout(800); await shot("4-won"); ok(await fits(), `${tag}: game over fits`);
    const rec = await page.evaluate(() => Profile.log().at(-1));
    ok(rec && rec.m === "friends" && rec.n === 3, `${tag}: game log has the one-phone game ${JSON.stringify(rec)}`);
    await page.click("[data-act=again]");
    ok(/Round1/.test((await text(".rnd")).replace(/\s/g, "")) && !/[1-9]/.test(await text(".who-row")), `${tag}: play again resets the points`);
    await page.click("#tabs [data-tab=settings]"); await page.click("[data-act=quit]");

    // a friend sets the rule
    await page.click("[data-who=friend]");
    await page.click("[data-act=local]");
    ok(/Pass to Ana/.test(await text(".cover")) && !(await page.$("#rule")), `${tag}: friend mode: covered until Ana taps`);
    await page.click("[data-act=uncover]"); await page.fill("#rule", "Green things"); await page.click("[data-act=setrule]");
    ok(!/Green/.test(await text("#v-play")), `${tag}: the friend's rule stays hidden`);
    ok(/Ben's turn/.test(await text(".phase")), `${tag}: the rule maker doesn't ask`);
    await ask("frog");
    ok(await onScreen("[data-act=judge][data-v='1']"), `${tag}: Ana's Yes / No on screen`);
    await shot("5-judge");
    await page.click("[data-act=judge][data-v='1']");
    ok(/frog/.test(await text(".col.y")), `${tag}: Ana's Yes puts frog on the Yes list`);
    await page.click("[data-act=guess]"); await page.click("[data-act=verdict][data-v='1']");
    ok(/Green things/.test(await text(".rule-box")) && /Cy got it/.test(await text(".stage")), `${tag}: right guess shows the rule`);
    ok(/Cy sets the rule/.test(await text(".cover")), `${tag}: the winner sets the next rule`);
    await page.click("#tabs [data-tab=settings]"); await page.click("[data-act=quit]");
    await page.click("[data-who=game]");

    // solo
    await page.click("[data-act=solo]"); await shot("6-solo-home");
    await page.fill("#soloName", "Tim"); await page.click("[data-act=solostart]");
    await page.evaluate(() => { window.CanIBring.L.s.rule = "has-z"; });
    await ask("pizza"); await ask("cat");
    ok(/pizza/.test(await text(".col.y")) && /cat/.test(await text(".col.n")), `${tag}: solo answers`);
    await page.click("[data-act=guess]"); await mark(0); await page.click("[data-act=check]");
    ok(/Found in 2 asks/.test(await text(".stage")), `${tag}: solo found in 2 asks`);
    await page.waitForTimeout(600); await shot("7-solo-over");
    const r2 = await page.evaluate(() => Profile.log().at(-1));
    ok(r2 && r2.m === "solo" && r2.r === "w" && r2.sc === 2, `${tag}: solo win logged with 2 asks ${JSON.stringify(r2)}`);
    await page.click("[data-act=quit]");

    // 8 players with long names
    await page.click("[data-act=home]").catch(() => {});
    for (let k = 0; k < 5; k++) await page.click("[data-step=players][data-d='1']").catch(() => {});
    for (let i = 0; i < 8; i++) await page.fill(`[data-name="${i}"]`, "Longname" + i + "xyz");
    await shot("8-home8"); ok(await onScreen("[data-act=local]"), `${tag}: 8-player Start on screen`);
    await page.click("[data-act=local]");
    for (let i = 0; i < 16; i++) await ask("longword" + "abcdefghijklmnop"[i] + "thing");
    await shot("9-play8"); ok(await fits(), `${tag}: 8 players, 16 asks fit, no page scroll`);
    ok(await onScreen("#word") && await onScreen("[data-act=guess]"), `${tag}: ask box still on screen with 8 players`);
  } catch (e) { ok(false, `${tag}: ${String(e.message).split("\n")[0]}`); await shot("x-fail"); }
  ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
}
await run("393", "webkit", { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } });
await run("1280", "chromium", { viewport: { width: 1280, height: 800 } });
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
