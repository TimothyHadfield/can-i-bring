// Can I Bring?: the page. Home (one phone, solo, online), the lobby, the table (every mode), settings.
// The rules live in rules.mjs and game.mjs; the online room is the shared kit js/online.js,
// loaded only when someone opens the Online screen or comes back to a room.
import { game, MIN_PLAYERS, MAX_PLAYERS, RULE_LEN } from "./game.mjs";
import { wordKey, wordProblem, ideas, LEVELS, MAX_LEN } from "./rules.mjs";
import { backButton, panels, askHTML } from "./back.mjs";

const FX = window.FX, Profile = window.Profile;
const ONLINE_URL = "./online.js?v=8cf0e991";   // node _online/tools/stamp.mjs
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const BUILD = (document.querySelector("script[data-version]") || { dataset: {} }).dataset.version || "0";
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
const LV = [[1, "Easy"], [2, "Medium"], [3, "Hard"], [0, "Mixed"]];
const art = (w) => (/[^su]s$/i.test(w) ? "" : /^[aeiou]/i.test(w) ? "an " : "a ");   // "a horse", "an apple", "socks", "a cactus"
const lvName = (l) => (LV.find((x) => x[0] === l) || [0, "Mixed"])[1];

// ------------------------------------------------------------------ storage (always try/catch)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const SET_DEF = { players: 3, names: [], level: 1, target: 3, who: "game", netName: "", soloName: "", example: true };
const settings = Object.assign({}, SET_DEF, store.get("canibring:settings", {}));
settings.players = clamp(settings.players, MIN_PLAYERS, MAX_PLAYERS, 3);
settings.target = clamp(settings.target, 1, 10, 3);
if (![0, 1, 2, 3].includes(settings.level)) settings.level = 1;
if (!Array.isArray(settings.names)) settings.names = [];
const saveSettings = () => store.set("canibring:settings", settings);

// ------------------------------------------------------------------ state
// L = the game on this phone { s, gid, solo }; NET = the online room (kit) and its last snapshot.
let L = null, tab = "play", home = "home", uncovered = false, guessing = false, err = "", marks = null, marksFor = "", idea = null, seenAsks = -1, seenKey = "";
const NET = { room: null, loading: null, snap: null, busy: false, joining: false, msg: "", finder: false };
const saveLocal = () => { if (L) store.set("canibring:game", L); };
const netOn = () => !!(NET.snap && ["lobby", "joining", "playing", "finished"].includes(NET.snap.status));
const netPlaying = () => !!(NET.snap && (NET.snap.status === "playing" || NET.snap.status === "finished") && NET.snap.pub);

// The table as every mode sees it. me = the seat this phone plays (-1 = one phone, everyone).
function view() {
  if (netPlaying()) {
    const s = NET.snap, p = s.pub;
    return { mode: "online", p, me: s.mySeat, toAct: s.toAct || [], code: s.code, key: "n:" + s.code };
  }
  if (L) return { mode: L.solo ? "solo" : "local", p: game.publicView(L.s), me: -1, toAct: game.toAct(L.s), code: "", key: "l:" + L.gid };
  return null;
}
// May this phone act for seat i now?
const mine = (v, i) => v.toAct.includes(i) && (v.mode !== "online" || i === v.me);

// ------------------------------------------------------------------ one phone / solo
function startLocal(solo) {
  const seats = [];
  if (solo) seats.push({ kind: "human", name: (settings.soloName || (Profile && Profile.name) || "You").trim().slice(0, 12) || "You" });
  else for (let i = 0; i < settings.players; i++) seats.push({ kind: "human", name: (settings.names[i] || "").trim().slice(0, 12) || "Player " + (i + 1) });
  const friend = !solo && settings.who === "friend";
  if (friend && seats.length < 3) { toast("A friend's rule needs at least 3 players."); return; }
  L = { s: game.setup(seats.length, { kind: friend ? "friend" : "auto", level: settings.level, target: settings.target, maker: 0, example: settings.example !== false }, Math.random, seats), gid: Date.now().toString(36), solo: !!solo };
  uncovered = false; err = ""; idea = null; saveLocal(); renderPlay();
}
async function quitLocal() {
  if (Profile && L && L.s.phase === "play" && Profile.confirmQuit) {
    let go = true; try { go = await Profile.confirmQuit("g", { title: "Quit this game?" }); } catch (e) { /* ignore */ }
    if (!go) return;
  }
  if (Profile && L) { try { Profile.abandon("g"); } catch (e) { /* ignore */ } }
  L = null; uncovered = false; store.del("canibring:game"); closeSheet(); setTab("play");
}
function act(a) {
  const v = view(); if (!v) return false;
  if (v.mode === "online") { netAct(a); return true; }
  const seat = a.t === "next" || a.t === "again" ? v.toAct[0] : v.toAct[0];
  try { L.s = game.apply(L.s, seat, a, Math.random); }
  catch (e) { err = e.message; FX && FX.play("error"); renderGame(true); return false; }
  saveLocal(); afterMove(a); renderGame(); return true;
}

// ------------------------------------------------------------------ online (the shared kit)
function loadNet() {
  if (NET.room) return Promise.resolve(NET.room);
  if (!NET.loading) NET.loading = import(ONLINE_URL).then((m) => {
    const r = m.createOnline({ game, gameId: "can-i-bring", botDelayMs: 900 });
    r.on("change", onSnap);
    r.on("error", (m2) => toast(typeof m2 === "string" ? m2 : (m2 && m2.message) || "Online error"));
    NET.room = r;
    if (!NET.finder && m.findPlayers) { NET.finder = true; m.findPlayers({ online: () => loadNet(), code: "#netCode", join: "#netJoin", create: "#netCreate" }); }
    return r;
  }).catch((e) => { NET.loading = null; throw e; });
  return NET.loading;
}
function onSnap(s) {
  const was = NET.snap; NET.snap = s;
  if (["none", "closed", "left"].includes(s.status)) {
    if (s.status === "closed" && Profile) { try { Profile.cancel("online"); } catch (e) { /* ignore */ } }
    if (was && was.status !== s.status && (was.status === "playing" || was.status === "lobby")) toast(s.status === "closed" ? "The room was closed." : "You left the room.");
    NET.snap = null; home = "home";
  }
  if (netPlaying()) afterMove(null);
  if (tab === "play") renderPlay(); else if (tab === "settings") renderSettings();
}
async function netGo(kind) {
  if (NET.busy) return;
  const name = (($("#netName") || {}).value || "").trim().slice(0, 12) || (Profile && Profile.name) || "Player";
  settings.netName = name; saveSettings();
  const code = (($("#netCode") || {}).value || "").replace(/[\s-]/g, "").toUpperCase();
  if (kind === "join" && !/^([1-9][0-9]|[A-Z0-9]{4,8})$/.test(code)) { NET.msg = "Type the room's code (2 digits)."; renderPlay(); return; }
  NET.busy = true; NET.joining = kind === "join"; NET.msg = ""; renderPlay();
  let r;
  try {
    const o = await loadNet();
    r = kind === "create"
      ? await o.createRoom({ name, seats: ["human"].concat(Array(MAX_PLAYERS - 1).fill("empty")), options: { kind: "auto", level: settings.level, target: settings.target, example: settings.example !== false } })
      : !NET.joining ? { ok: false, left: true } : await o.joinRoom(code, name);   // called off while the kit was loading
  } catch (e) { r = { ok: false, message: "Online play couldn't load. Check your internet and try again." }; }
  NET.busy = NET.joining = false;
  if (!r.ok && !r.left) NET.msg = r.message || "That didn't work. Try again.";   // left = went away before the host answered
  renderPlay();
}
async function netAct(a) {
  if (!NET.room) return;
  const r = await NET.room.act(a);
  if (!r.ok && r.message) { err = r.message; renderGame(true); }
}
const goHome = () => { if (NET.joining) netLeave(); else { home = "home"; renderPlay(); } };   // Back also calls off a join in progress
function netLeave() {
  if (NET.joining) NET.busy = NET.joining = false;   // the form can be used again at once
  if (Profile && netPlaying() && NET.snap.pub.phase !== "won") { try { Profile.abandon("online"); } catch (e) { /* ignore */ } }
  const r = NET.room; NET.snap = null; home = "home";
  if (r) r.leave();
  closeSheet(); setTab("play");
}

// ------------------------------------------------------------------ game log (profile kit)
const LOG = { scoreName: "Asks", low: true, roundsName: "Rounds", note: "Solo practice only. Giving up is a loss." };
const recorded = () => store.get("canibring:rec", []);
function recKey(v) { const p = v.p; return v.mode === "solo" ? `${v.key}:r${p.round}` : `${v.key}:g${p.gameNo}`; }
function logSync(v) {
  if (!Profile) return;
  try {
    if (!v) { Profile.settle(false); return; }
    const p = v.p, slot = v.mode === "online" ? "online" : "g";
    if (p.phase === "over" && v.mode === "solo") return;
    if (p.phase === "won" || p.phase === "over" && v.mode === "solo") return;
    Profile.begin({ key: recKey(v), slot, mode: v.mode === "online" ? "online" : v.mode === "solo" ? "solo" : "friends", players: p.people.length,
      seat: null, variant: p.kind === "friend" ? "A friend's rule" : lvName(p.level), challenge: v.mode === "solo" ? undefined : false });
  } catch (e) { /* stats never break the game */ }
}
function recordEnd(v) {
  const p = v.p, key = recKey(v);
  const done = recorded(); if (done.includes(key)) return;
  store.set("canibring:rec", done.concat([key]).slice(-60));
  if (!Profile) return;
  const slot = v.mode === "online" ? "online" : "g", mode = v.mode === "online" ? "online" : v.mode === "solo" ? "solo" : "friends";
  try {
    Profile.begin({ key, slot, mode, players: p.people.length, seat: null, variant: p.kind === "friend" ? "A friend's rule" : lvName(p.level), challenge: v.mode === "solo" ? undefined : false });
    if (v.mode === "solo") {
      const r = p.reveal, won = r.by >= 0;
      Profile.recordResult({ mode, won, score: r.asks, extra: { asks: r.asks, tries: r.tries, level: p.level },
        log: { slot, players: 1, rounds: 1, score: r.asks, variant: lvName(p.level), x: { tries: r.tries } } });
    } else {
      const won = v.mode === "online" ? p.winner === v.me : null;
      Profile.recordResult({ mode, won, extra: { players: p.people.length, rounds: p.round, level: p.level },
        log: { slot, players: p.people.length, rounds: p.round, variant: p.kind === "friend" ? "A friend's rule" : lvName(p.level) } });
    }
  } catch (e) { /* ignore */ }
}

// The test result is revealed one dot at a time (right answers first, so it never shows WHICH were wrong),
// then the verdict. Each result animates once; later redraws show it at rest.
const REVEAL = new Map();   // reveal key -> time first shown
const motionOn = () => !FX || FX.settings.animations !== false;
const stepMs = () => (FX && FX.settings.animSpeed === "fast" ? 80 : 140);
const revealMs = (of) => (motionOn() ? of * stepMs() + 250 : 0);
function testKey(v) { const p = v.p; return v.key + ":" + p.gameNo + ":" + p.round + ":" + p.tries; }
function revealFresh(k, right, of) {
  if (!REVEAL.has(k)) {
    REVEAL.set(k, Date.now());
    if (motionOn()) for (let i = 0; i < of; i++) setTimeout(() => FX && FX.play(i < right ? "tick" : "pop"), i * stepMs());
    if (right < of) setTimeout(() => FX && FX.play("error"), revealMs(of));
  }
  return motionOn() && Date.now() - REVEAL.get(k) < revealMs(of) + 400;
}
function dotsHTML(right, of, anim) {
  return `<div class="dots${anim ? " anim" : ""}" style="--step:${stepMs()}ms" aria-label="${right} of ${of} right">${Array.from({ length: of }, (_, i) => `<i class="${i < right ? "hit" : ""}" style="--k:${i}"></i>`).join("")}</div>`;
}
// Solo bests, per rule level: { level: { asks, key } } (key = the record that set it).
const bests = () => store.get("canibring:best", {}) || {};
function saveBest(v) {
  const p = v.p, r = p.reveal; if (!r || r.by < 0) return;
  const b = bests(), cur = b[p.level];
  if (!cur || r.asks < cur.asks) { b[p.level] = { asks: r.asks, key: recKey(v) }; store.set("canibring:best", b); }
}

// sounds + records after any change (local move or a new online snapshot)
function afterMove(a) {
  const v = view(); if (!v) return;
  const p = v.p, n = p.asks.length, k = v.key + ":" + p.gameNo + ":" + p.round;
  if (k !== seenKey) { seenKey = k; seenAsks = n; }
  else if (n > seenAsks) { seenAsks = n; const yes = p.asks.at(-1).yes; FX && FX.play(yes ? "place" : "error"); }
  if (p.phase === "over" || p.phase === "won") {
    const rk = recKey(v), wait = p.kind === "auto" && p.reveal && p.reveal.by >= 0 ? revealMs(6) : 0;   // let the dots land first
    if (v.mode === "solo" || p.phase === "won") {
      if (!recorded().includes(rk)) {
        recordEnd(v); if (v.mode === "solo") saveBest(v);
        if (p.reveal && p.reveal.by >= 0) setTimeout(() => { FX && FX.play("ding"); if (p.phase === "won" || v.mode === "solo") setTimeout(() => FX && FX.celebrate({ kind: "win" }), 150); }, wait);
      }
    } else if (a && p.reveal && p.reveal.by >= 0) setTimeout(() => FX && FX.play("ding"), wait);
  }
}

// Redraw #v-play only when it changed: an identical redraw would swap the buttons under a finger
// mid-tap (online snapshots arrive often) and lose the tap.
function paint(html) { const el = $("#v-play"); if (el._h === html && el.firstChild) return false; el._h = html; el.innerHTML = html; return true; }

// ------------------------------------------------------------------ home
function seg(name, cur, items) { return `<div class="seg">${items.map(([id, t]) => `<button data-${name}="${id}" aria-pressed="${cur === id}">${t}</button>`).join("")}</div>`; }
function renderHome() {
  const n = settings.players, friend = settings.who === "friend";
  const names = `<div class="names">${Array.from({ length: n }, (_, i) => `<input class="txt" data-name="${i}" maxlength="12" placeholder="Player ${i + 1}" value="${esc(settings.names[i] || "")}" aria-label="Name of player ${i + 1}">`).join("")}</div>`;
  paint(`<div class="setup">
    <div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Can I Bring?</h1></div>
    <button class="btn big warm" data-act="online">Online: your own phones<span class="sub">apart or in the same room</span></button>
    <div class="lbl-row"><span class="label">Together: one phone</span><button class="q" data-act="rules" aria-label="How to play">?</button></div>
    ${seg("who", settings.who, [["game", "Game sets the rule"], ["friend", "A friend sets it"]])}
    ${friend ? "" : seg("level", settings.level, LV)}
    <div class="set-grid">
      <div class="stepper"><span>Players</span><div class="row"><button class="btn small" data-step="players" data-d="-1" aria-label="Fewer players" ${n <= MIN_PLAYERS ? "disabled" : ""}>−</button><b class="num">${n}</b><button class="btn small" data-step="players" data-d="1" aria-label="More players" ${n >= MAX_PLAYERS ? "disabled" : ""}>+</button></div></div>
      <div class="stepper"><span>Points to win</span><div class="row"><button class="btn small" data-step="target" data-d="-1" aria-label="Fewer points" ${settings.target <= 1 ? "disabled" : ""}>−</button><b class="num">${settings.target}</b><button class="btn small" data-step="target" data-d="1" aria-label="More points" ${settings.target >= 10 ? "disabled" : ""}>+</button></div></div>
    </div>
    ${names}
    ${friend ? `<div class="muted small" style="text-align:center">${esc(settings.names[0] || "Player 1")} sets the first rule. Whoever guesses it sets the next.</div>` : ""}
    <button class="btn big primary" data-act="local" ${friend && n < 3 ? "disabled" : ""}>Start<span class="sub">${friend && n < 3 ? "a friend's rule needs 3 players" : "pass the phone around"}</span></button>
    <div class="links"><button class="btn small ghost" data-act="solo">Solo practice</button><button class="btn small ghost" data-act="rules">How to play</button><button class="btn small ghost pf-open" data-act="stats">${Profile ? Profile.avatarSVG(Profile.avatar, 22) : ""}My stats</button></div>
  </div>`);
}
function renderSoloHome() {
  const nm = settings.soloName || (Profile && Profile.name) || "";
  paint(`<div class="setup">
    <div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Can I Bring?</h1></div>
    <p class="muted small" style="text-align:center;margin:0">Just you and a hidden rule. Find it in as few asks as you can.</p>
    <span class="label">Rules</span>
    ${seg("level", settings.level, LV)}
    <input type="text" class="txt" id="soloName" maxlength="12" placeholder="Your name (some rules use it)" autocomplete="nickname" value="${esc(nm)}">
    <div data-pf-challenge></div>
    <button class="btn big primary" data-act="solostart">Start</button>
    <button class="btn small ghost" data-act="home">Back</button>
  </div>`);
  if (Profile && Profile.refreshChallenge) Profile.refreshChallenge();
}
function renderOnlineHome() {
  const s = NET.snap, nm = settings.netName || (Profile && Profile.name) || "";
  let body;
  if (s && s.status === "joining") {
    body = `<p class="muted" style="text-align:center">${s.askingHost ? "Waiting for the host to let you in…" : "Joining " + esc(s.code) + "…"}</p>
      <button class="btn" data-act="netleave">Cancel</button>`;
  } else if (s && s.status === "lobby") {
    const ppl = s.seats.map((q, i) => ({ q, i })).filter((x) => x.q.kind === "human"), n = ppl.length, o = s.options || {};
    const lv = [0, 1, 2, 3].includes(o.level) ? o.level : 1, tg = clamp(o.target, 1, 10, 3), fr = o.kind === "friend", need = fr ? 3 : 2;
    body = `<div class="label" style="text-align:center">Room code</div><div class="net-code" id="netCodeShow">${esc(s.code)}</div>
      <p class="muted small" style="text-align:center;margin:0">Friends open this page, tap Online and type the code.</p>
      <div class="lbl-row"><span class="label">In the room · ${n}</span></div>
      <div class="net-people">${ppl.map((x) => `<span class="pchip${x.i === s.mySeat ? " me" : ""}"><span>${esc(x.q.name)}${x.q.isHost ? " · host" : ""}</span></span>`).join("")}</div>
      ${s.isHost ? `<span class="label">Rules</span>${seg("netwho", fr ? "friend" : "game", [["game", "Game sets the rule"], ["friend", "A friend sets it"]])}${fr ? `<p class="muted small" style="text-align:center;margin:0">You set the first rule. Whoever guesses it sets the next.</p>` : seg("netlevel", lv, LV)}
        <div class="stepper"><span>Points to win</span><div class="row"><button class="btn small" data-act="nettarget" data-d="-1" aria-label="Fewer points" ${tg <= 1 ? "disabled" : ""}>−</button><b class="num">${tg}</b><button class="btn small" data-act="nettarget" data-d="1" aria-label="More points" ${tg >= 10 ? "disabled" : ""}>+</button></div></div>`
        : `<p class="muted small" style="text-align:center;margin:0">${fr ? "A friend sets the rule" : lvName(lv) + " rules"} · first to ${plural(tg, "point")}</p>`}
      ${s.isHost ? `<button class="btn big warm" data-act="netstart" ${n >= need ? "" : "disabled"}>Start<span class="sub">${n >= need ? plural(n, "player") : `waiting for ${need - n} more`}</span></button>` : `<p class="muted" style="text-align:center">Waiting for the host to start.</p>`}
      <button class="btn small ghost" data-act="netleave">Leave</button>`;
  } else {
    body = `<p class="muted small" style="text-align:center;margin:0">Everyone plays on their own phone, 2 to 8 players. The game sets the rule, or a friend does (3+ players).</p>
      <input type="text" class="txt" id="netName" maxlength="12" placeholder="Your name" autocomplete="nickname" value="${esc(nm)}">
      <div class="row wrap"><button class="btn big warm grow" id="netCreate" data-act="netcreate" ${NET.busy ? "disabled" : ""}>Make a room</button></div>
      <div class="row"><input type="text" class="txt grow" id="netCode" maxlength="8" placeholder="Room code" autocapitalize="characters" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:.12em">
      <button class="btn primary" id="netJoin" data-act="netjoin" ${NET.busy ? "disabled" : ""}>Join</button></div>
      ${NET.busy ? `<p class="muted small" style="text-align:center">Connecting…</p>` : ""}
      ${NET.msg ? `<p class="bad small" style="text-align:center">${esc(NET.msg)}</p>` : ""}
      <button class="btn small ghost" data-act="home">Back</button>`;
  }
  paint(`<div class="setup"><div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Can I Bring?</h1></div>${body}</div>`);
  if (!s && !NET.finder) loadNet().catch(() => {});   // brings the "Find players" button
}

// ------------------------------------------------------------------ the table
function listHTML(p, solo) {
  const col = (yes) => {
    const items = p.asks.map((a, i) => ({ a, i })).filter((x) => x.a.yes === yes).reverse();
    return `<div class="col ${yes ? "y" : "n"}"><h4><span>${yes ? "Yes" : "No"}</span><span class="num">${items.length || ""}</span></h4>${items.length
      ? items.map((x) => `<div class="it${x.i === p.asks.length - 1 ? " new" : ""}"><span class="w">${esc(x.a.w)}</span>${x.a.seat < 0 ? `<span class="by">free</span>` : solo ? "" : `<span class="by">${esc(p.names[x.a.seat])}</span>`}</div>`).join("")
      : `<div class="empty">${yes ? "Things you can bring" : "Things you can't"}</div>`}</div>`;
  };
  return `<div class="cols">${col(true)}${col(false)}</div>`;
}
function testHTML(v, live) {
  const t = v.p.test, n = t.words.length;
  if (marksFor !== v.key + ":" + v.p.round + ":" + t.words.join()) { marksFor = v.key + ":" + v.p.round + ":" + t.words.join(); marks = Array(n).fill(null); }
  return `<div class="test${live ? "" : " watch"}">${t.words.map((w, i) => `<span class="tw">${esc(w)}</span>${live
    ? `<div class="seg"><button class="y" data-mark="${i}" data-v="1" aria-pressed="${marks[i] === true}">Yes</button><button class="n" data-mark="${i}" data-v="0" aria-pressed="${marks[i] === false}">No</button></div>`
    : `<span></span>`}`).join("")}</div>`;
}
const BACK = `<button class="btn ghost" data-act="unguess">Back</button>`;   // undoes a stray tap on "Guess the rule"
function renderGame(keepInput) {
  const v = view(); if (!v) return renderPlay();
  const p = v.p, names = p.names, solo = v.mode === "solo", friend = p.kind === "friend";
  logSync(v);
  const nm = (i) => esc(names[i]);
  const myTurn = mine(v, p.cur) && p.phase === "play" && !p.pending && !p.test;
  if (!myTurn) guessing = false;
  let stage = "", say = "", tools = "", phase = "", stageCls = "", stageVar = "";
  const lastAsk = p.asks.at(-1);
  if (p.phase === "rule") {
    const mk = p.maker, canMk = v.mode !== "online" || v.me === mk;
    phase = nm(mk) + " sets the rule";
    if (v.mode === "online" && !canMk) {   // online: no cover, the others just wait
      stage = `<div class="hint"><b>${nm(mk)} makes up a secret rule.</b><br>You'll ask what you can bring; ${nm(mk)} answers Yes or No.</div>`;
      say = `<div class="say"><div class="wait">Waiting for ${nm(mk)}</div></div>`;
    } else if ((uncovered || v.mode === "online") && canMk) {
      stage = `<div class="hint"><b>${nm(mk)}, make up a secret rule.</b><br>Say what can come. Example: things that are green, or words with two O's.</div>`;
      say = `<div class="say"><input class="txt grow" id="rule" type="text" maxlength="${RULE_LEN}" placeholder="Your secret rule" autocomplete="off" enterkeyhint="done" aria-label="Your secret rule"><button class="btn big warm" data-act="setrule">Lock in</button></div>`;
    } else {
      stage = `<div class="hint"><b>${nm(mk)} makes up a secret rule.</b><br>Everyone else: look away.</div>`;
      say = `<div class="cover"><button class="btn big primary" data-act="uncover">Pass to ${nm(mk)}<span class="sub">tap when only ${nm(mk)} can see</span></button></div>`;
    }
  } else if (p.phase === "play" && p.pending) {
    const q = p.pending, mk = p.maker, canMk = mine(v, mk);
    if (q.kind === "ask") {
      phase = nm(mk) + " answers";
      stage = `<div class="q-line">${nm(q.seat)}: Can I bring ${art(q.w)}<span class="w">${esc(q.w)}</span>?</div><div class="muted small">${nm(mk)}, does it fit your rule?</div>
        ${canMk ? `<div class="judge"><button class="btn big yes" data-act="judge" data-v="1">Yes</button><button class="btn big no" data-act="judge" data-v="0">No</button></div>` : ""}`;
    } else {
      phase = nm(q.seat) + " guesses";
      stage = `<div class="q-line">${q.g ? `${nm(q.seat)}: the rule is <span class="w">${esc(q.g)}</span>` : `${nm(q.seat)}, say your guess out loud.`}</div><div class="muted small">${nm(mk)}: was ${nm(q.seat)} right?</div>
        ${canMk ? `<div class="judge"><button class="btn big yes" data-act="verdict" data-v="1">Right</button><button class="btn big no" data-act="verdict" data-v="0">Wrong</button></div>` : ""}`;
    }
    say = `<div class="say"><div class="wait">Waiting for ${nm(mk)}</div></div>`;
    if (q.kind === "guess" && v.mode !== "online") tools = `<div class="tools">${BACK}</div>`;
  } else if (p.phase === "play" && p.test) {
    const t = p.test, live = mine(v, t.seat);
    phase = solo ? "Your test" : nm(t.seat) + "'s test";
    stage = `<div class="hint">${live ? `<b>Prove you know the rule:</b> is each one a Yes or a No? All ${t.words.length} right wins${solo ? "" : " the round"}.` : `<b>${nm(t.seat)}</b> is marking these ${t.words.length} words.`}</div>${testHTML(v, live)}`;
    const done = live && marks && marks.every((x) => x !== null);
    say = live ? `<div class="cover"><button class="btn big warm" data-act="check" ${done ? "" : "disabled"}>Check<span class="sub">${marks ? marks.filter((x) => x !== null).length : 0} of ${t.words.length} marked</span></button>${BACK}</div>` : `<div class="say"><div class="wait">Waiting for ${nm(t.seat)}</div></div>`;
  } else if (p.phase === "play") {
    const real = p.asks.filter((x) => x.seat >= 0).length;
    phase = solo ? (real ? plural(real, "ask") : "Find the rule") : (myTurn && v.mode === "online" ? "Your turn" : nm(p.cur) + "'s turn");
    if (p.last && p.last.said) stage = `<div class="q-line">${nm(p.last.seat)}'s guess was wrong${p.last.g ? `: <span class="w">${esc(p.last.g)}</span>` : ""}.</div><div class="hint">Keep asking.</div>`;
    else if (p.last) {
      const anim = revealFresh(testKey(v), p.last.right, p.last.of);
      stageCls = anim ? " anim" : ""; stageVar = `--late:${revealMs(p.last.of)}ms`;
      stage = `${dotsHTML(p.last.right, p.last.of, anim)}<div class="q-line late">${solo ? "Your" : nm(p.last.seat) + "'s"} test: <span class="w">${p.last.right} of ${p.last.of}</span> right.</div><div class="hint late">Not quite. ${solo ? "Ask some more." : "The turn passes."}</div>`;
    } else if (lastAsk && lastAsk.seat < 0) stage = `<div class="hint">${`<b>The game picked a secret rule</b> (${lvName(p.level)}).`}<br>A free clue to start:</div><div class="q-line">You can bring ${art(lastAsk.w)}<span class="w">${esc(lastAsk.w)}</span>.</div><div class="ans yes">Yes</div>`;
    else if (lastAsk) stage = `<div class="q-line">${solo ? "" : nm(lastAsk.seat) + ": "}Can I bring ${art(lastAsk.w)}<span class="w">${esc(lastAsk.w)}</span>?</div><div class="ans ${lastAsk.yes ? "yes" : "no"}">${lastAsk.yes ? "Yes" : "No"}</div>`;
    else stage = `<div class="hint">${friend ? `<b>${nm(p.maker)} has a secret rule.</b>` : `<b>The game picked a secret rule</b> (${lvName(p.level)}).`}<br>Ask what you can bring. Every answer goes on the list.</div>`;
    if (myTurn && guessing && friend && v.mode === "online") {   // online, a friend's rule: type the guess for the maker to read
      say = `<div class="say"><input class="txt grow" id="guess" type="text" maxlength="${RULE_LEN}" placeholder="The rule is…" autocomplete="off" enterkeyhint="send" aria-label="Your guess at the rule"><button class="btn big warm" data-act="sendguess">Guess</button></div>`;
      tools = `<div class="tools"><span class="muted small">${nm(p.maker)} reads it and taps Right or Wrong.</span><button class="btn small ghost" data-act="noguess">Back</button></div>`;
    } else if (myTurn) {
      say = `<div class="say"><span class="pre">Can I bring</span><input class="txt grow" id="word" type="text" maxlength="${MAX_LEN}" placeholder="a…" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="send" aria-label="What can I bring?"><button class="btn big warm" data-act="ask">Ask</button></div>`;
      tools = `<div class="tools"><button class="btn small" data-act="ideas">Need ideas?</button><button class="btn small primary" data-act="guess">Guess the rule</button><button class="btn small ghost" data-act="giveup">Give up</button>`
        + (idea ? `<div class="ideas"><span class="muted small">Try:</span>${idea.map((w) => `<button class="btn small" data-idea="${esc(w)}">${esc(w)}</button>`).join("")}</div>` : "") + `</div>`;
    } else say = `<div class="say"><div class="wait">Waiting for ${nm(p.cur)}</div></div>`;
  } else {   // over / won
    const r = p.reveal || { text: "", by: -1, asks: 0, tries: 0 };
    const won = p.phase === "won";
    phase = won ? "Game over" : "Round over";
    const who = r.by >= 0 ? (solo ? `Found in ${plural(r.asks, "ask")}${r.tries > 1 ? ` and ${r.tries} tests` : ""}!` : `${nm(r.by)} got it${won ? "" : " (+1)"}!`) : solo ? "You gave up." : "Nobody got it.";
    let dots = "", best = "";
    if (p.kind === "auto" && r.by >= 0) {   // won by a 6-word test: all 6 dots land, then the rule
      const anim = revealFresh(testKey(v) + ":w", 6, 6);
      stageCls = anim ? " anim" : ""; stageVar = `--late:${revealMs(6)}ms`; dots = dotsHTML(6, 6, anim);
    }
    if (solo && r.by >= 0) { const b = bests()[p.level]; if (b) best = `<div class="muted small late">${b.key === recKey(v) ? `New best for ${lvName(p.level)}!` : `Your best for ${lvName(p.level)}: ${plural(b.asks, "ask")}`}</div>`; }
    stage = dots + `<div class="label late">The rule was</div><div class="rule-box late">${esc(r.text)}</div><div class="result late${r.by >= 0 ? " win" : ""}">${who}</div>` + best
      + (won ? `<div class="result win late">${nm(p.winner)} wins ${p.scores[p.winner]}–${Math.max(...p.people.filter((i) => i !== p.winner).map((i) => p.scores[i]))}!</div>` : "")
      + (!solo && !won ? `<div class="muted small late">${plural(r.asks, "ask")} · first to ${plural(p.target, "point")}</div>` : "");
    const nextSub = friend ? `${nm(r.by >= 0 ? r.by : p.people[(p.people.indexOf(p.maker) + 1) % p.people.length])} sets the rule` : solo ? "a new rule" : "a new secret rule";
    const canGo = v.mode !== "online" || v.toAct.includes(v.me);
    say = won ? `<div class="cover"><button class="btn big warm" data-act="again">Play again<span class="sub">same players</span></button><button class="btn big" data-act="${v.mode === "online" ? "netleave" : "quit"}">Done</button></div>`
      : `<div class="cover"><button class="btn big warm" data-act="next" ${canGo ? "" : "disabled"}>Next round<span class="sub">${nextSub}</span></button>${solo ? `<button class="btn big" data-act="quit">Done</button>` : ""}</div>`;
  }
  const myRule = v.mode === "online" && friend && v.me === p.maker && p.phase === "play" && NET.snap && NET.snap.mine && NET.snap.mine.rule;
  if (myRule) stage = `<div class="muted small">Your rule: <b>${esc(myRule)}</b></div>` + stage;
  const chips = solo ? "" : `<div class="who-row${p.people.length > 4 ? " many" : ""}">${p.people.map((i) => `<span class="pchip${i === p.cur && p.phase === "play" && !p.pending ? " cur" : ""}${i === p.maker ? " maker" : ""}${i === v.me ? " me" : ""}"><span>${nm(i)}${i === p.maker ? " ✎" : ""}</span><b>${p.scores[i]}</b></span>`).join("")}</div>`;
  const chip = solo ? `<span class="need">${lvName(p.level)}</span>` : `<span class="need" title="Points to win">First to ${p.target}</span>`;
  const old = $("#word") || $("#guess"), keep = old ? { id: old.id, v: old.value, f: document.activeElement === old } : null;
  paint(`<div class="game">
    <div class="topbar"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><span class="rnd">${solo ? "Rule" : "Round"}<b>${p.round}</b></span><span class="phase">${phase}</span>${v.code ? `<span class="code-tag">${esc(v.code)}</span>` : ""}${chip}<span data-pf-mark="${v.mode === "online" ? "online" : "g"}">${Profile && Profile.markHTML ? Profile.markHTML(v.mode === "online" ? "online" : "g") : ""}</span><button class="q" data-act="rules" aria-label="How to play">?</button></div>
    ${chips}
    <div class="stage${stageCls}" style="${stageVar}" aria-live="polite">${stage}</div>
    ${say}
    <div class="say-err" role="alert">${esc(err)}</div>
    ${tools}
    <div class="list-wrap">${listHTML(p, solo)}</div>
  </div>`);
  const inp = $("#word") || $("#guess");
  if (inp && keep && keep.id === inp.id && (keepInput || keep.v)) { inp.value = keep.v; if (keep.f) inp.focus(); }
}
function renderPlay() {
  if (netPlaying() || L) { if (netPlaying()) home = "home"; return renderGame(); }
  logSync(null);
  if (home === "online" || netOn()) renderOnlineHome(); else if (home === "solo") renderSoloHome(); else renderHome();
}

// ------------------------------------------------------------------ moves
function ask(wIn) {
  const v = view(); if (!v) return;
  const inp = $("#word"), w = wIn != null ? wIn : inp ? inp.value : "";
  const why = wordProblem(w, v.p.asks);
  if (why) { err = why; FX && FX.play("error"); renderGame(true); return; }
  err = ""; idea = null;
  if (inp) inp.value = "";
  act({ t: "ask", w });
}
function sendGuess() {
  const g = ($("#guess") || {}).value || "";
  if (g.trim().length < 2) { err = "Type your guess at the rule."; FX && FX.play("error"); renderGame(true); return; }
  err = ""; guessing = false; act({ t: "guess", g });
}
function check() {
  const v = view(); if (!v || !v.p.test || !marks || marks.some((x) => x === null)) return;
  const m = marks.slice(); marks = null; marksFor = "";
  act({ t: "mark", marks: m });
}

// ------------------------------------------------------------------ settings
function renderSettings() {
  const inGame = netOn() || L;
  $("#v-settings").innerHTML = `<div class="page settings">
    <span class="label">Game</span>
    <div class="fx-set"><div class="set-row fx-row"><span class="fx-lab"><label for="opt-example">Free first Yes</label><button type="button" class="q" data-act="exwhy" aria-label="Why a free Yes?" aria-expanded="false">?</button></span><label class="switch"><input type="checkbox" id="opt-example" data-opt="example" ${settings.example !== false ? "checked" : ""}><span></span></label></div>
    <div class="fx-why" id="exwhy" hidden>The game shows one word that fits, so the first asks aren't blind. New games only.</div></div>
    <span class="label">Sound and motion</span><div id="fxset"></div>
    <span class="label">More</span>
    <div class="row wrap"><button class="btn small" data-act="rules">How to play</button><button class="btn small pf-open" data-act="stats">${Profile ? Profile.avatarSVG(Profile.avatar, 22) : ""}My stats</button><a class="btn small" href="../">All games</a></div>
    ${netOn() ? `<button class="btn danger" data-act="netleave">Leave the room</button>` : inGame ? `<button class="btn danger" data-act="quit">Quit this game</button>` : ""}
    <span class="muted small">Build ${esc(BUILD)}</span>
  </div>`;
  if (FX && FX.renderSettings) FX.renderSettings($("#fxset"));
}

// ------------------------------------------------------------------ sheets, toast
function openSheet(html) {
  closeSheet();
  const b = document.createElement("div"); b.className = "sheet-back"; b.innerHTML = `<div class="bsheet" role="dialog" aria-modal="true">${html}</div>`;
  b.addEventListener("click", (e) => { if (e.target === b) closeSheet(); });
  document.body.appendChild(b);
}
function closeSheet() { const b = $(".sheet-back"); if (b) b.remove(); }
let toastT = null;
function toast(msg) { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }

function openRules() {
  openSheet(`<div class="row"><h3 class="grow">How to play</h3><button class="btn small" data-act="close">Close</button></div>
    <p>There is a secret rule about which things you can bring. It's about the <b>word</b>, not the thing: "ends in the letter R" means a guitar can come but a horse can't.</p>
    <p>Take turns asking <b>"Can I bring a ___?"</b>. The answer goes on the Yes / No list everyone sees. A word can only be asked once. The game starts each round with one free Yes (you can turn it off in Settings).</p>
    <h4>Guess the rule</h4><p>On your turn, instead of asking, tap <b>Guess the rule</b>. You get 6 new words: mark each one Yes or No. All 6 right wins the round and shows the rule. Otherwise you hear how many were right and the turn passes.</p>
    <h4>Winning</h4><p>Each round won is a point. First to the points target wins (3 unless you change it).</p>
    <h4>Rules the game can pick</h4><ul><li><b>Easy:</b> starts or ends with a letter, has a letter, word length.</li><li><b>Medium:</b> no letter E, double letters, rare letters, exact lengths, vowels.</li><li><b>Hard:</b> same first and last letter, letters in ABC order, starts like the asker's name, and more.</li></ul>
    <p class="muted">Capitals, spaces and "a / an / the" don't count: "an Ice Cream" is the word icecream.</p>
    <h4>A friend sets the rule</h4><p>One player types a rule of their own (anything, like "green things"), then taps Yes or No for each ask and Right or Wrong for each guess (said out loud, or typed when online). Whoever guesses it sets the next rule.</p>
    <h4>Ways to play</h4><p><b>Online: your own phones.</b> One player makes a room, friends join with Find players or its code. Everything is on screen, so it works apart too. <b>Together: one phone.</b> Pass it round. <b>Solo practice:</b> just you, in as few asks as you can.</p>`);
}

// ------------------------------------------------------------------ tabs + events
function setTab(t) {
  tab = t;
  document.querySelectorAll("#tabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + t));
  if (t === "play") renderPlay(); else renderSettings();
}
document.addEventListener("click", (e) => {
  const tb = e.target.closest("#tabs [data-tab]"); if (tb) { setTab(tb.dataset.tab); return; }
  const st = e.target.closest("[data-step]");
  if (st) {
    const d = +st.dataset.d;
    if (st.dataset.step === "players") settings.players = clamp(settings.players + d, MIN_PLAYERS, MAX_PLAYERS, 3);
    else settings.target = clamp(settings.target + d, 1, 10, 3);
    saveSettings(); renderHome(); return;
  }
  const sg = e.target.closest("[data-who],[data-level],[data-netlevel],[data-netwho]");
  if (sg) {
    if (sg.dataset.netwho) {   // online: the host makes the first rule
      const s = NET.snap, o = Object.assign({}, s.options, { kind: sg.dataset.netwho === "friend" ? "friend" : "auto", maker: s.mySeat });
      NET.room.setOptions(o).then((r) => { if (!r.ok) toast(r.message); }); return;
    }
    if (sg.dataset.who) settings.who = sg.dataset.who;
    else if (sg.dataset.level != null) settings.level = +sg.dataset.level;
    else { const s = NET.snap; NET.room.setOptions(Object.assign({}, s.options, { level: +sg.dataset.netlevel })).then((r) => { if (!r.ok) toast(r.message); }); return; }
    saveSettings(); renderPlay(); return;
  }
  const mk = e.target.closest("[data-mark]");
  if (mk && marks) { marks[+mk.dataset.mark] = mk.dataset.v === "1"; FX && FX.play("tick"); renderGame(); return; }
  const id = e.target.closest("[data-idea]");
  if (id) { const inp = $("#word"); if (inp) { inp.value = id.dataset.idea; inp.focus(); } return; }
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === "rules") openRules();
  else if (a === "close") closeSheet();
  else if (a === "exwhy") { const w = $("#exwhy"); if (w) { w.hidden = !w.hidden; b.setAttribute("aria-expanded", String(!w.hidden)); } }
  else if (a === "stats") Profile && Profile.openPanel();
  else if (a === "online") { home = "online"; NET.msg = ""; renderPlay(); }
  else if (a === "solo") { home = "solo"; renderPlay(); }
  else if (a === "home") goHome();
  else if (a === "local") startLocal(false);
  else if (a === "solostart") { const n = $("#soloName"); settings.soloName = n ? n.value.trim().slice(0, 12) : ""; saveSettings(); startLocal(true); }
  else if (a === "netcreate") netGo("create");
  else if (a === "netjoin") netGo("join");
  else if (a === "netleave") netLeave();
  else if (a === "netstart") { NET.room.start().then((r) => { if (!r.ok) toast(r.message); }); }
  else if (a === "nettarget") { const s = NET.snap; NET.room.setOptions(Object.assign({}, s.options, { target: clamp(clamp((s.options || {}).target, 1, 10, 3) + +b.dataset.d, 1, 10, 3) })).then((r) => { if (!r.ok) toast(r.message); }); }
  else if (a === "uncover") { uncovered = true; err = ""; renderGame(); const r = $("#rule"); if (r) r.focus(); }
  else if (a === "setrule") { const r = $("#rule"); if (act({ t: "rule", text: r ? r.value : "" })) { uncovered = false; FX && FX.play("place"); } }
  else if (a === "ask") ask();
  else if (a === "ideas") { const v = view(); idea = ideas(v.p.asks.map((x) => x.key), Math.random); renderGame(true); }
  else if (a === "guess") {
    err = ""; idea = null; const v = view();
    if (v && v.mode === "online" && v.p.kind === "friend") { guessing = true; renderGame(); const g = $("#guess"); if (g) g.focus(); }
    else act({ t: "guess" });
  }
  else if (a === "sendguess") sendGuess();
  else if (a === "noguess") { guessing = false; err = ""; renderGame(); }
  else if (a === "unguess") { err = ""; act({ t: "unguess" }); }
  else if (a === "giveup") openSheet(askHTML("Give up?", "Give up", "giveup-yes"));
  else if (a === "giveup-yes") { closeSheet(); err = ""; idea = null; act({ t: "giveup" }); }
  else if (a === "check") check();
  else if (a === "judge") { err = ""; act({ t: "judge", yes: b.dataset.v === "1" }); }
  else if (a === "verdict") { err = ""; act({ t: "verdict", right: b.dataset.v === "1" }); }
  else if (a === "next") { err = ""; const v = view(); act({ t: "next", r: v.p.round }); }
  else if (a === "again") { err = ""; const v = view(); act({ t: "again", g: v.p.gameNo }); }
  else if (a === "quit") quitLocal();
});
document.addEventListener("change", (e) => {
  if (e.target.dataset && e.target.dataset.opt === "example") { settings.example = !!e.target.checked; saveSettings(); }
});
document.addEventListener("input", (e) => {
  const n = e.target.closest("[data-name]"); if (n) { settings.names[+n.dataset.name] = n.value.slice(0, 12); saveSettings(); return; }
  if (e.target.id === "word" && err) { err = ""; $("#v-play")._h = ""; const el = $(".say-err"); if (el) el.textContent = ""; }   // _h: paint() must draw the same message again
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSheet();
  if (e.key === "Enter" && e.target.id === "word") { e.preventDefault(); ask(); }
  if (e.key === "Enter" && e.target.id === "guess") { e.preventDefault(); sendGuess(); }
  if (e.key === "Enter" && e.target.id === "rule") { e.preventDefault(); $("[data-act=setrule]").click(); }
  if (e.key === "Enter" && e.target.id === "netCode") { e.preventDefault(); netGo("join"); }
});

// ------------------------------------------------------------------ the phone's Back button
function askLeave() {
  if (NET.joining) netLeave();                       // Back while joining: call it off
  else if (netOn()) openSheet(askHTML("Leave the room?", "Leave", "netleave"));
  else if (L.s.phase === "won" || (L.solo && L.s.phase === "over") || (Profile && Profile.isChallenge("g"))) quitLocal();   // a challenge game: quitLocal asks by itself
  else openSheet(askHTML("Quit this game?", "Quit", "quit"));
}
function wireBack() {
  backButton([
    ...panels({ Profile, closeSheet, tab: () => tab, setTab }),
    [() => L || netOn(), askLeave],
    [() => !L && !netOn() && home !== "home", goHome],
  ]);
}

// ------------------------------------------------------------------ boot
function boot() {
  if (FX) FX.init({ game: "can-i-bring", accent: "#f0b354" });
  if (Profile) {
    Profile.init({
      game: "can-i-bring", log: LOG, elo: false, draws: false,
      modes: { solo: { name: "Solo" }, friends: { name: "One phone" }, online: { name: "Online" } },
      achievements: [
        { id: "first", title: "Packed", desc: "Find a secret rule", test: (c) => !!c.last && (c.last.won === true || (c.last.mode === "friends")) },
        { id: "quick", title: "Mind reader", desc: "Find a solo rule in 6 asks or fewer", test: (c) => !!c.last && c.last.mode === "solo" && c.last.won === true && c.last.extra.asks <= 6 },
        { id: "hard", title: "Rule breaker", desc: "Find a Hard solo rule", test: (c) => !!c.last && c.last.mode === "solo" && c.last.won === true && c.last.extra.level === 3 },
      ],
    });
  }
  const saved = store.get("canibring:game", null);
  if (saved && saved.s && saved.s.v === 1 && Array.isArray(saved.s.people)) { L = saved; seenKey = "l:" + L.gid + ":" + L.s.gameNo + ":" + L.s.round; seenAsks = L.s.asks.length; } else store.del("canibring:game");
  if (Profile) { try { Profile.settle(!!L, "g"); } catch (e) { /* ignore */ } }
  setTab("play"); wireBack();
  try { if (localStorage.getItem("online.can-i-bring")) loadNet().then((o) => o.resume()).catch(() => {}); } catch (e) { /* no storage */ }
  if (window.PWA) PWA.safeToReload = () => !netOn() && !$(".sheet-back") && (!L || L.s.phase === "over" || L.s.phase === "won") && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input"));
  window.CanIBring = { get L() { return L; }, get snap() { return NET.snap; }, settings, game };
}
boot();
