// Two phones in one room, on the REAL shared Firestore project (like _online/test/two-browsers.mjs).
// node tests/two-browsers.mjs <url> [outDir] [--engine webkit|chromium]
// Host makes a room; the friend finds it with "Find players" and joins; host sets "first to 2" and starts.
// They take turns asking (both phones show the same Yes / No list), a repeat is refused, the friend takes a
// test with every word marked Yes, both phones see "k of 6 right"; the host gives up, both see the rule, and
// every answer given matches that rule. Next round on both. The host then leaves (the kit's expiry sweeps the room).
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8131/", out = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : null;
const engine = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "webkit";
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };
const b = await pw[engine].launch();
const dev = { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } };
if (engine !== "webkit") delete dev.isMobile;
const mk = async (tag) => { const ctx = await b.newContext(dev), page = await ctx.newPage(); page.setDefaultTimeout(30000); const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); await page.goto(url); await page.waitForFunction(() => window.CanIBring); return { page, errs, tag }; };
const shot = (p, n) => (out ? p.page.screenshot({ path: path.join(out, `${p.tag}-${n}.png`) }) : null);
const ask = async (p, w) => { await p.page.locator("#word").fill(w); await p.page.locator("[data-act=ask]").click(); };
const asks = (p) => p.page.evaluate(() => (window.CanIBring.snap && window.CanIBring.snap.pub ? window.CanIBring.snap.pub.asks.filter((a) => a.seat >= 0).length : -1));   // the free first Yes isn't a player's ask
const H = await mk("host"), F = await mk("friend");
let code = ""; const HN = "Ho" + Math.floor(1000 + Math.random() * 9000);
try {
  await H.page.click("[data-act=online]"); await H.page.fill("#netName", HN); await H.page.click("[data-act=netcreate]");
  await H.page.waitForSelector("#netCodeShow"); code = (await H.page.textContent("#netCodeShow")).trim();
  ok(/^\d{2}$|^[A-Z0-9]{5}$/.test(code), "room made, code " + code);
  await F.page.click("[data-act=online]"); await F.page.fill("#netName", "Frendo");
  await F.page.waitForSelector("[data-online-find]"); await F.page.click("[data-online-find]");
  const join = F.page.locator(`#online-find [data-room="${code}"]`);
  await join.waitFor({ state: "visible", timeout: 30000 }); await join.click();  ok(true, "Find players lists the host's room, and one tap joins it");
  await shot(F, "0-find");  await H.page.waitForFunction(() => /Frendo/.test(document.querySelector(".net-people").textContent));
  ok(true, "the friend joined from Find players and shows in the host's lobby");
  await H.page.click("[data-act=nettarget][data-d='-1']");
  await F.page.waitForFunction(() => /first to 2 points/.test(document.querySelector(".setup").textContent));
  ok(true, "the friend's lobby shows the host's points target (2)");
  await shot(H, "1-lobby"); await shot(F, "1-lobby");
  await H.page.click("[data-act=netstart]");
  await H.page.waitForSelector("#word"); await F.page.waitForSelector(".game");
  ok(new RegExp("Waiting for " + HN).test(await F.page.textContent(".say")), "host first; the friend waits");
  await ask(H, "a horse");
  await F.page.waitForSelector("#word");
  ok(/horse/.test(await F.page.textContent(".cols")), "the friend sees the host's ask on the list");
  await ask(F, "Guitar");
  await H.page.waitForSelector("#word");
  ok(/Guitar/.test(await H.page.textContent(".cols")), "the host sees the friend's ask");
  await ask(H, "HORSE");
  ok(/Already asked: horse/.test(await H.page.textContent(".say-err")), "same word refused online");
  await ask(H, "pizza");
  await F.page.waitForSelector("#word");
  await shot(F, "2-table");
  await F.page.click("[data-act=guess]");
  await F.page.waitForSelector(".test [data-mark]");
  ok((await F.page.locator(".test .tw").count()) === 6, "the friend gets 6 test words");
  await H.page.waitForFunction(() => document.querySelectorAll(".test .tw").length === 6);
  ok(!(await H.page.$(".test [data-mark]")), "the host watches the test (no buttons)");
  for (let i = 0; i < 6; i++) await F.page.click(`[data-mark="${i}"][data-v="1"]`);
  await shot(F, "3-test");
  await F.page.click("[data-act=check]");
  const res = await Promise.race([
    H.page.waitForFunction(() => /of 6/.test(document.querySelector(".stage").textContent)).then(() => "miss"),
    H.page.waitForSelector(".rule-box").then(() => "win"),
  ]);
  ok(res === "miss" || res === "win", "both phones get the test result: " + res);
  if (res === "miss") {
    const m = (await H.page.textContent(".stage")).match(/(\d) of 6/);
    const fm = await F.page.waitForFunction(() => (document.querySelector(".stage").textContent.match(/(\d) of 6/) || [])[1]).then((h) => h.jsonValue(), () => null);
    ok(m && fm === m[1], "both see how many were right: " + (m && m[1]) + " / " + fm);
    await H.page.click("[data-act=giveup]"); await H.page.click("[data-act=giveup-yes]");
  }
  for (const p of [H, F]) await p.page.waitForSelector(".rule-box");
  const ruleText = (await H.page.textContent(".rule-box")).trim();
  ok(ruleText && ruleText === (await F.page.textContent(".rule-box")).trim(), "both phones show the rule: " + ruleText);
  const agree = await H.page.evaluate(async (t) => {
    const R = await import("./js/rules.mjs"), p = window.CanIBring.snap.pub, r = R.RULES.find((x) => x.text === t);
    return !!r && p.asks.every((a) => R.answer(r, a.w, p.names[a.seat]) === a.yes);
  }, ruleText);
  ok(agree, "every Yes / No given matches the rule");
  await shot(H, "4-over"); await shot(F, "4-over");
  await F.page.click("[data-act=next]");
  for (const p of [H, F]) await p.page.waitForFunction(() => /Round\s*2/.test(document.querySelector(".rnd").textContent) && !document.querySelector(".rule-box"));
  ok((await asks(H)) === 0 && (await asks(F)) === 0, "next round on both phones, list cleared");
  for (const p of [H, F]) ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1), p.tag + ": no page scroll");
} catch (e) { ok(false, String(e.message).split("\n")[0]); if (out) { await shot(H, "x"); await shot(F, "x"); } }
try { await H.page.click("#tabs [data-tab=settings]"); await H.page.click("[data-act=netleave]"); await H.page.waitForTimeout(1500); } catch (e) { /* ignore */ }
for (const p of [H, F]) ok(!p.errs.length, p.tag + ": no page errors " + p.errs.slice(0, 2).join(" | "));
await b.close();
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
