// 弹弹擂台 · 大屏端
// 大屏房间在本页浏览器里运行模拟（arena-core.js），手机只上报摇杆与按键状态，经房间中继转发到这里。
// 画面与反馈由 arena-render.js 负责，手机房间的服务器端用的是同一份核心。
"use strict";

const { createArena, MAX_PLAYERS } = window.ArenaCore;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
function sstore(key, value) { try { if (value === undefined) return sessionStorage.getItem(key); sessionStorage.setItem(key, value); } catch { return null; } }

const settings = {
  bots: store("party.bots") !== "0",
  mode: store("party.mode") === "potato" ? "potato" : "sumo",
  calm: store("party.calm") === "1" || reducedMotion.matches,
  sound: store("party.sound") !== "0",
};
const A = createArena();
A.bots = settings.bots;
A.setMode(settings.mode);
const CFG = A.cfg;
const players = A.players;
const game = A;
const humans = () => A.humans();
const canStart = () => A.canStart();
const R = window.ArenaRender.create($("stage"), { topInset: 64, settings, R0: CFG.R0, PR: CFG.PR });
addEventListener("resize", () => R.resize());

/* ---------------- 键盘玩家 ---------------- */
const KEYMAPS = {
  k1: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", dash: "Space" },
  k2: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", dash: "Enter" },
};
const keys = new Set();
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, button, a") && ["Space", "Enter"].includes(e.code) && A.phase === "lobby") return;
  for (const [id, m] of Object.entries(KEYMAPS)) if (Object.values(m).includes(e.code) && players.has(id)) e.preventDefault();
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
function readKeyboard() {
  for (const [id, m] of Object.entries(KEYMAPS)) {
    if (!players.has(id)) continue;
    const x = (keys.has(m.right) ? 1 : 0) - (keys.has(m.left) ? 1 : 0);
    const y = (keys.has(m.down) ? 1 : 0) - (keys.has(m.up) ? 1 : 0);
    const l = Math.hypot(x, y) || 1;
    A.setInput(id, x / l, y / l, keys.has(m.dash));
  }
}

/* ---------------- 流程 ---------------- */
function startMatch() {
  A.bots = settings.bots;
  if (!A.startMatch()) return;
  R.unlockAudio();
  R.reset();
  $("lobby").hidden = true;
  $("championView").hidden = true;
  R.beep({ f: 520, f2: 880, d: 0.18, type: "triangle", vol: 0.2 });
  updateHud();
  syncPads();
}
function showChampion() {
  const champ = players.get(A.championId);
  const ranked = [...players.values()].sort((a, b) => b.score - a.score);
  $("championName").textContent = champ ? champ.name : "";
  $("championName").style.color = champ ? champ.color : "";
  $("finalBoard").replaceChildren(...ranked.map((p, i) => {
    const li = document.createElement("li");
    const rank = document.createElement("span"); rank.textContent = String(i + 1);
    const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = p.color;
    const nm = document.createElement("span"); nm.textContent = p.name + (p.kind === "bot" ? "（电脑）" : "");
    const sc = document.createElement("b"); sc.textContent = String(p.score);
    li.append(rank, dot, nm, sc);
    return li;
  }));
  $("championView").hidden = false;
  $("againBtn").focus();
}
function backToLobby() {
  A.backToLobby();
  R.reset();
  $("championView").hidden = true;
  $("lobby").hidden = false;
  renderRoster();
  updateHud();
  syncPads();
}

/* ---------------- 主循环 ---------------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // 顿帧：反馈层要求停顿时模拟不推进，画面特效继续按真实时间衰减
  const frozen = R.hitStop > 0;
  if (!frozen && A.phase !== "lobby" && A.phase !== "champion") {
    readKeyboard();
    const before = A.phase;
    const events = A.update(dt);
    if (events.length) {
      const view = A.view();
      R.handle(events, view);
      for (const e of events) vibrateFor(e);
      if (events.some((e) => e.e === "ko" || e.e === "roundEnd" || e.e === "round" || e.e === "star")) updateHud(true);
      if (events.some((e) => e.e === "champion")) showChampion();
    }
    if (before !== A.phase || events.length) syncPads();
  }
  R.frame(A.view(), dt, frozen);
  for (const p of players.values()) if (p.kind === "pad") sendState(p);
  requestAnimationFrame(frame);
}
// 手机振动：被撞、击落别人、自己出局、赢下一局
function vibrateFor(e) {
  const pad = (id, v) => { const p = players.get(id); if (p) toPad(p, { t: "fx", v }); };
  if (e.e === "hit" && e.tier !== "small") { const v = [e.tier === "large" ? 70 : 30]; pad(e.a, v); pad(e.b, v); }
  else if (e.e === "ko") { pad(e.id, [90, 50, 160]); if (e.by) pad(e.by, [30, 30, 30]); }
  else if (e.e === "star") pad(e.id, [20, 40, 20]);
  else if (e.e === "pass") { pad(e.to, [60, 40, 60]); pad(e.from, [15]); }
  else if (e.e === "bombArm") pad(e.id, [60, 40, 60]);
  else if (e.e === "boom") { pad(e.id, [200, 60, 200]); if (e.by) pad(e.by, [30, 30, 30]); }
  else if (e.e === "roundEnd" && e.winner) pad(e.winner, [40, 60, 40, 60, 120]);
}

/* ---------------- HUD 与大厅 ---------------- */
function updateHud(bump) {
  const inGame = game.phase !== "lobby";
  $("roundTag").hidden = !inGame;
  $("roundTag").textContent = `${A.mode === "potato" ? "烫手山芋" : "冰面相扑"} · 第 ${game.round} 局 · 先到 ${A.winPoints()} 分`;
  $("toLobby").hidden = !inGame;
  $("roomTag").hidden = !inGame || !net.code;
  $("roomTagCode").textContent = net.code || "";
  const board = $("scoreboard");
  if (!inGame) { board.replaceChildren(); return; }
  const ranked = [...players.values()].filter((p) => p.inRound).sort((a, b) => b.score - a.score);
  const prev = new Map([...board.children].map((li) => [li.dataset.id, li.dataset.score]));
  board.replaceChildren(...ranked.map((p) => {
    const li = document.createElement("li");
    li.dataset.id = p.id; li.dataset.score = String(p.score);
    if (!p.alive || p.falling) li.className = "out";
    const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = p.color;
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name;
    const sc = document.createElement("b"); sc.textContent = String(p.score);
    li.append(dot, nm, sc);
    if (bump && prev.has(p.id) && prev.get(p.id) !== String(p.score) && !settings.calm) {
      requestAnimationFrame(() => { li.classList.add("bump"); setTimeout(() => li.classList.remove("bump"), 220); });
    }
    return li;
  }));
}
function renderRoster() {
  const list = humans();
  $("count").textContent = String(list.length);
  const ul = $("roster");
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = net.code ? "还没有人加入。用手机扫码，或在下方添加键盘玩家。" : "可以先添加键盘玩家对战。";
    ul.replaceChildren(li);
  } else {
    ul.replaceChildren(...list.map((p) => {
      const li = document.createElement("li");
      const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = p.color;
      const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name;
      const kind = document.createElement("span"); kind.className = "kind";
      kind.textContent = p.kind === "key" ? (p.id === "k1" ? "键盘 WASD" : "键盘 方向键") : p.online ? `手机 · ${p.colorName}色` : "手机 · 重连中";
      li.append(dot, nm, kind);
      return li;
    }));
  }
  $("keyP1").textContent = players.has("k1") ? "移除键盘 1P" : "＋ 键盘 1P";
  $("keyP2").textContent = players.has("k2") ? "移除键盘 2P" : "＋ 键盘 2P";
  $("keyP1").disabled = !players.has("k1") && humans().length >= MAX_PLAYERS;
  $("keyP2").disabled = !players.has("k2") && humans().length >= MAX_PLAYERS;
  const ok = canStart();
  $("startBtn").disabled = !ok;
  $("startHint").textContent = !list.length ? "至少 1 名玩家加入后可以开始"
    : !ok ? "至少 2 人，或勾选「只有一个人时补电脑玩家陪练」"
    : A.botsWanted() ? `只有 1 人：会补 ${A.botsWanted()} 名电脑玩家陪练；手机上也能点开始` : `${list.length} 人对战；手机上也能点开始`;
}
function toggleKeyPlayer(id) {
  if (players.has(id)) A.removePlayer(id);
  else A.addPlayer(id, id === "k1" ? "键盘 1P" : "键盘 2P", "key");
  renderRoster();
}
$("keyP1").addEventListener("click", () => toggleKeyPlayer("k1"));
$("keyP2").addEventListener("click", () => toggleKeyPlayer("k2"));
$("startBtn").addEventListener("click", startMatch);
$("againBtn").addEventListener("click", startMatch);
$("lobbyBtn").addEventListener("click", backToLobby);
$("toLobby").addEventListener("click", backToLobby);
function renderMode() {
  for (const el of document.querySelectorAll(".mode-tile")) el.setAttribute("aria-checked", String(el.dataset.mode === A.mode));
  $("rulesSumo").hidden = A.mode !== "sumo";
  $("rulesPotato").hidden = A.mode !== "potato";
}
function setMode(m) {
  if (A.phase !== "lobby") return;
  A.setMode(m);
  settings.mode = A.mode;
  store("party.mode", A.mode);
  renderMode();
  syncPads(true);
}
for (const el of document.querySelectorAll(".mode-tile")) el.addEventListener("click", () => setMode(el.dataset.mode));
renderMode();
for (const key of ["bots", "calm", "sound"]) {
  const el = $(key);
  el.checked = settings[key];
  el.addEventListener("change", () => { settings[key] = el.checked; A.bots = settings.bots; store("party." + key, el.checked ? "1" : "0"); renderRoster(); });
}

/* ---------------- 联网：房间中继 ---------------- */
const net = { ws: null, code: "", key: "", tries: 0, timer: 0, ok: false };
function wsUrl() { return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/party-ws`; }
function joinUrl() {
  const base = new URL("pad.html", location.href);
  base.search = "";
  base.hash = "";
  base.searchParams.set("room", net.code);
  return base.href;
}
function setNet(text, bad) {
  $("netStatus").textContent = text;
  $("netStatus").classList.toggle("bad", !!bad);
  $("retryNet").hidden = !bad;
}
function connect() {
  clearTimeout(net.timer);
  if (net.ws) { net.ws.onclose = null; net.ws.close(); }
  setNet(net.code ? "正在重新连接…" : "正在开房间…");
  let ws;
  try { ws = new WebSocket(wsUrl()); } catch { return scheduleReconnect(); }
  net.ws = ws;
  ws.onopen = () => {
    net.tries = 0;
    const saved = sstore("party.host");
    let code = net.code, key = net.key;
    if (!code && saved) try { ({ code, key } = JSON.parse(saved)); } catch { /* 忽略 */ }
    ws.send(JSON.stringify({ t: "host", code, key }));
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onNet(m); };
  ws.onclose = () => { net.ok = false; scheduleReconnect(); };
}
function scheduleReconnect() {
  net.tries++;
  const offline = net.tries >= 2;
  if (offline) {
    setNet(net.code ? "和联机服务断开了，正在重试；已加入的手机会自动回来。" : "联机服务暂时连不上，可以先用键盘对战。", true);
    if (!net.code) { $("qrEmpty").textContent = "暂时无法生成二维码"; }
  }
  net.timer = setTimeout(connect, Math.min(15000, 800 * 2 ** Math.min(net.tries, 5)));
}
$("retryNet").addEventListener("click", () => { net.tries = 0; connect(); });
function sendNet(m) { if (net.ws?.readyState === 1) net.ws.send(JSON.stringify(m)); }
function toPad(p, m) { if (p.kind === "pad") sendNet({ t: "to", id: p.id, m }); }

function onNet(m) {
  if (m.t === "room") {
    net.ok = true;
    net.code = m.code; net.key = m.key;
    sstore("party.host", JSON.stringify({ code: m.code, key: m.key }));
    $("roomCode").textContent = m.code;
    $("joinUrl").textContent = joinUrl().replace(/^https?:\/\//, "");
    drawQr(joinUrl());
    setNet(m.resumed ? "已恢复房间，手机不用重新扫码" : "手机扫码或打开上面的网址，输入房间码即可加入");
    // 大屏刷新后本地名单是空的，按中继保存的座位把手机玩家接回来
    if (m.resumed) for (const info of m.players) {
      let p = players.get(info.id);
      if (!p) p = A.addPlayer(info.id, info.name, "pad");
      if (p) p.online = info.online;
    }
    renderRoster();
    updateHud();
    syncPads(true);
  } else if (m.t === "join") {
    let p = players.get(m.id);
    if (!p) {
      p = A.addPlayer(m.id, m.name, "pad");
      if (!p) { sendNet({ t: "kick", id: m.id }); return; }
      R.beep({ f: 700, f2: 1100, d: 0.12, type: "triangle", vol: 0.12 });
    } else { p.name = m.name; p.left = false; }
    p.online = true;
    p.lastInputAt = A.clock;
    renderRoster();
    updateHud();
    sendState(p, true);
  } else if (m.t === "in") {
    const p = players.get(m.id);
    if (!p) return;
    A.setInput(m.id, m.x / 100, m.y / 100, m.b);
    if (!p.online) { p.online = true; renderRoster(); }
  } else if (m.t === "cmd") {
    if (m.c === "start" && (game.phase === "lobby" || game.phase === "champion")) startMatch();
  } else if (m.t === "offline") {
    const p = players.get(m.id);
    if (p) { p.online = false; renderRoster(); }
  } else if (m.t === "leave") {
    const p = players.get(m.id);
    if (!p) return;
    if (game.phase === "lobby") players.delete(m.id);
    else { p.left = true; p.online = false; }
    renderRoster();
    updateHud();
  } else if (m.t === "error") {
    setNet(m.reason === "busy" ? "房间已满额，请稍后再试；可以先用键盘对战。" : "联机出了点问题，正在重试。", true);
  }
}
function drawQr(text) {
  const c = $("qr");
  if (typeof qrcode !== "function") { $("qrEmpty").textContent = "二维码组件没有加载，请直接输入网址"; return; }
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cell = Math.floor(256 / n);
  const size = cell * n;
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, size, size);
  g.fillStyle = "#0b1026";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect(k * cell, r * cell, cell, cell);
  c.hidden = false;
  $("qrEmpty").hidden = true;
}

/* 给每部手机同步它需要显示的状态；只在内容变化时发送 */
function padState(p) {
  const ranked = [...players.values()].filter((o) => o.inRound).sort((a, b) => b.score - a.score);
  let status;
  if (game.phase === "lobby") status = "lobby";
  else if (game.phase === "champion") status = "champion";
  else if (!p.inRound) status = "next";
  else if (game.phase === "countdown") status = "countdown";
  else if (game.phase === "roundEnd") status = game.winnerId === p.id ? "won" : "roundEnd";
  else if (A.mode === "potato" && p.alive && p.falling) status = "fall";
  else status = p.alive && !p.falling ? "play" : "out";
  return {
    t: "st", status, round: game.round, name: p.name, color: p.color, colorName: p.colorName,
    score: p.score, rank: ranked.indexOf(p) + 1, total: ranked.length,
    cd: p.cd > 0 ? 1 : 0, starred: p.starred ? 1 : 0, mode: A.mode,
    bomb: A.bomb && A.bomb.holder === p.id ? 1 : 0,
    canStart: (game.phase === "lobby" || game.phase === "champion") && canStart() ? 1 : 0,
    count: humans().length, champion: game.phase === "champion" ? ([...players.values()].sort((a, b) => b.score - a.score)[0]?.name || "") : "",
  };
}
function sendState(p, force) {
  if (p.kind !== "pad") return;
  const st = padState(p);
  const key = JSON.stringify(st);
  if (!force && key === p.sentState) return;
  p.sentState = key;
  toPad(p, st);
}
function syncPads(force) { for (const p of players.values()) sendState(p, force); }

/* ---------------- 启动 ---------------- */
renderRoster();
updateHud();
// 手机打开大屏页面：先说明这台设备只能看，引导去手机房间；选了「当大屏」才开房
const onPhone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
if (onPhone && sstore("party.asScreen") !== "1") {
  $("phoneGate").hidden = false;
  $("gateScreen").addEventListener("click", () => { sstore("party.asScreen", "1"); $("phoneGate").hidden = true; connect(); }, { once: true });
} else connect();
requestAnimationFrame(frame);
// 中继丢消息时手机也能在 1 秒内回到正确画面
setInterval(() => syncPads(true), 1000);
// 方便自动化检查读取当前状态
window.__party = { game: A, players, CFG, render: R, get fx() { return R.fx; }, startMatch, toggleKeyPlayer };
