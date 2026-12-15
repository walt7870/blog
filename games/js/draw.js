// 画图猜词 · 手机页面
// 玩法和词库都在服务器（games-server/draw-core.mjs）：只有画的人和已经猜中的人会收到答案，
// 猜中的那句话不会转发给别人。笔画坐标统一成 0–1000，每 50 ms 打包发一次。
"use strict";

const $ = (id) => document.getElementById(id);
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const COLORS = ["#ffd23f", "#3ec7ff", "#ff5d73", "#7cf29c", "#b78cff", "#ff9f43", "#5ef0e0", "#ff8ad8"];
// 画笔：8 色 + 橡皮（纸色）。粗细按 1000 宽的画板计
const PAPER = "#fbf8f1";
const INKS = [
  { c: "#1f2430", n: "黑" }, { c: "#e5484d", n: "红" }, { c: "#f76b15", n: "橙" }, { c: "#f2c418", n: "黄" },
  { c: "#30a46c", n: "绿" }, { c: "#0090ff", n: "蓝" }, { c: "#8e4ec6", n: "紫" }, { c: "#8d5b3f", n: "棕" },
  { c: PAPER, n: "橡皮" },
];
const WIDTHS = [7, 16, 40];
const MAX_POINTS = 12000;
const ERR = {
  few: "至少 2 人在线才能开始",
  owner: "只有房主能操作",
  turn: "这一步已经过去了",
  phase: "这一笔已经结束了",
  solved: "你已经猜中了",
  drawer: "画的人不能猜",
  out: "这一局你在观战",
  empty: "先输入你的答案",
};

const params = new URLSearchParams(location.search);
const state = {
  code: (params.get("room") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4),
  name: store("party.pad.name") || "",
  token: store("party.pad.token") || "",
  id: "", joined: false, joining: false, creating: false, connected: false,
  s: null, me: { word: "", options: [], note: "", noteN: 0 }, owner: "",
  deadline: 0, error: "", note: "", noteTimer: 0, noteN: 0,
  ink: 0, width: 1, total: 0, totalKey: "",
};
let ws = null, tries = 0, retryTimer = 0;

/* ---------- 首页 ---------- */
function setupForm() {
  $("nameInput").value = state.name;
  const invited = !!state.code;
  $("formTitle").textContent = invited ? `加入房间 ${state.code}` : "你画我猜";
  if (invited) $("formLead").textContent = "好友邀你玩画图猜词：起个昵称就能加入。轮流在手机上画，大家抢着猜。";
  $("createBlock").hidden = invited;
  $("codeInput").value = state.code;
  $("joinDivider").textContent = invited ? "房间码" : "已有房间码";
  $("joinBtn").classList.toggle("primary", invited);
  $("switchLink").hidden = !invited;
  RoomShare.focusFirst(state.name ? (invited ? $("joinBtn") : $("createBtn")) : $("nameInput"));
}
setupForm();
$("codeInput").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });
function readName() {
  const name = $("nameInput").value.trim();
  if (!name) { formError("先起个昵称，好友会看到它"); $("nameInput").focus(); return ""; }
  state.name = name;
  store("party.pad.name", name);
  return name;
}
$("createBtn").addEventListener("click", () => {
  if (!readName()) return;
  state.creating = true; state.joining = true; state.code = "";
  busy(true); connect();
});
$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!readName()) return;
  const code = $("codeInput").value.trim().toUpperCase();
  if (code.length !== 4) return formError("房间码是 4 个字母");
  state.code = code; state.creating = false; state.joining = true;
  busy(true); connect();
});
function busy(on) {
  $("createBtn").disabled = on; $("joinBtn").disabled = on;
  $("createBtn").textContent = on && state.creating ? "正在开房间…" : "开房间 · 邀请好友";
  $("joinBtn").textContent = on && !state.creating ? "加入中…" : "加入";
  if (on) formError("");
}
function formError(text) { $("formError").textContent = text; }

/* ---------- 连接 ---------- */
function connect() {
  clearTimeout(retryTimer);
  if (ws) { ws.onclose = null; ws.close(); }
  try { ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/party-ws`); }
  catch { return onDrop(); }
  ws.onopen = () => {
    tries = 0; state.connected = true;
    if (state.creating && !state.joined) ws.send(JSON.stringify({ t: "create", kind: "draw", name: state.name, token: state.token }));
    else ws.send(JSON.stringify({ t: "join", code: state.code, name: state.name, token: state.token }));
    render();
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  ws.onclose = onDrop;
}
function onDrop() {
  state.connected = false;
  endStroke();
  if (!state.joined && state.joining && ++tries >= 3) {
    state.joining = false; busy(false);
    return formError("连不上联机服务，请检查网络后再试");
  }
  if (!state.joined && !state.joining) return;
  tries++;
  render();
  retryTimer = setTimeout(connect, Math.min(8000, 500 * 2 ** Math.min(tries, 4)));
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.joined && !state.connected) { tries = 0; connect(); }
});
function send(m) { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }
function cmd(c, extra = {}) {
  state.error = "";
  if (!send({ t: "cmd", c, ...extra })) state.error = "连接中断，正在重连，稍后再试";
  render();
}

function onMsg(m) {
  if (m.t === "joined") {
    if (m.kind !== "draw") { store("party.pad.token", m.token); location.replace(`${{ spy: "spy", quiz: "quiz" }[m.kind] || "pad"}.html?room=${m.code}`); return; }
    state.joined = true; state.joining = false; state.creating = false;
    state.id = m.id; state.code = m.code;
    state.token = m.token; store("party.pad.token", m.token);
    RoomShare.set(state.code, inviteUrl(), "画图猜词");
    // 地址里只放房间码，不放座位令牌：微信右上角转发出去的就是这个地址
    const u = new URL(location.href);
    u.searchParams.set("room", m.code);
    history.replaceState(null, "", u);
    document.title = `画图猜词 · 房间 ${m.code}`;
    $("joinForm").hidden = true;
    busy(false);
    render();
  } else if (m.t === "draw") {
    const prev = state.s;
    state.s = m.s; state.me = m.me || state.me; state.owner = m.owner;
    state.deadline = m.s.left ? performance.now() + m.s.left : 0;
    // 进度条的总时长：每张图每个阶段开始时服务器给的剩余时间
    const key = `${m.s.turnNo}:${m.s.phase}`;
    if (key !== state.totalKey) { state.totalKey = key; state.total = m.s.left || 0; }
    if (m.s.turnNo !== board.n) resetBoard(m.s.turnNo);
    if (prev && prev.phase !== m.s.phase) {
      state.error = "";
      if (m.s.phase !== "draw") endStroke();
      if (m.s.phase === "choose" && m.s.drawer === state.id) vibrate([60, 40, 60]);
    }
    if (state.me.noteN !== state.noteN) {
      state.noteN = state.me.noteN;
      if (state.me.note === "close" && prev) flashNote("很接近了，再想想！");
    }
    const mine = m.s.players.find((p) => p.id === state.id);
    const was = prev?.players.find((p) => p.id === state.id);
    if (mine?.solved && !was?.solved && prev) vibrate([40, 30, 90]);
    render();
  } else if (m.t === "board") {
    resetBoard(m.n);
    board.strokes = m.strokes.map((s) => ({ c: s.c, w: s.w, p: [...s.p] }));
    board.points = board.strokes.reduce((a, s) => a + s.p.length / 2, 0);
    redraw();
  } else if (m.t === "ink") {
    if (m.n !== board.n) { if (m.n < board.n) return; resetBoard(m.n); }
    applyOp(m);
  } else if (m.t === "draw-err") {
    state.error = ERR[m.reason] || "操作没有成功，请再试一次";
    render();
  } else if (m.t === "error") {
    state.joining = false; state.creating = false; busy(false);
    const text = { "no-room": "没找到这个房间：可能已经关闭，或房间码有误", full: "房间已满 8 人", busy: "服务器上房间太多了，请稍后再试", "too-many": "开房太频繁了，请过几分钟再开，或加入好友的房间" }[m.reason] || "加入失败，请稍后再试";
    if (state.joined) { state.joined = false; showForm(); }
    formError(text);
    ws?.close();
  } else if (m.t === "closed") {
    state.joined = false;
    showForm();
    formError("房间已关闭，可以自己开一个新房间");
  }
}
function vibrate(v) { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(v); } catch { /* iOS 不支持 */ } }
function flashNote(text) {
  state.note = text;
  clearTimeout(state.noteTimer);
  state.noteTimer = setTimeout(() => { state.note = ""; render(); }, 3000);
}
function showForm() {
  $("joinForm").hidden = false;
  for (const id of ["roomView", "gameView", "wxGuide"]) $(id).hidden = true;
  document.title = "画图猜词 · 手机联机";
  busy(false);
}

/* ---------- 画板 ---------- */
const canvas = $("board");
const ctx = canvas.getContext("2d");
const board = { n: -1, strokes: [], points: 0, size: 0 };
function resetBoard(n) { board.n = n; board.strokes = []; board.points = 0; clearInterval(local.timer); local.stroke = null; local.buf = []; local.pointer = -1; redraw(); }
function fit() {
  const r = canvas.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const px = Math.round(r.width * dpr);
  if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
  board.size = px;
  redraw();
}
new ResizeObserver(fit).observe(canvas);
function redraw() {
  if (!board.size) return;
  ctx.clearRect(0, 0, board.size, board.size);
  for (const s of board.strokes) paint(s, 0);
}
// 画一条笔画从第 from 个点开始的部分（from 为 0 时从头画）
function paint(s, from) {
  const k = board.size / 1000, p = s.p, n = p.length / 2;
  if (!n) return;
  ctx.globalCompositeOperation = s.c === INKS.length - 1 ? "destination-out" : "source-over";
  ctx.strokeStyle = ctx.fillStyle = INKS[s.c]?.c || INKS[0].c;
  ctx.lineWidth = WIDTHS[s.w] * k;
  ctx.lineCap = ctx.lineJoin = "round";
  if (n === 1) {
    ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const i0 = Math.max(0, from - 1);
  ctx.beginPath();
  ctx.moveTo(p[i0 * 2] * k, p[i0 * 2 + 1] * k);
  for (let i = i0 + 1; i < n; i++) ctx.lineTo(p[i * 2] * k, p[i * 2 + 1] * k);
  ctx.stroke();
}
function applyOp(m) {
  if (m.o === "s") { const s = { c: m.c, w: m.w, p: [...m.p] }; board.strokes.push(s); board.points += m.p.length / 2; paint(s, 0); }
  else if (m.o === "a") {
    const s = board.strokes[board.strokes.length - 1];
    if (!s) return;
    const from = s.p.length / 2;
    s.p.push(...m.p); board.points += m.p.length / 2; paint(s, from);
  } else if (m.o === "u") { const s = board.strokes.pop(); if (s) board.points -= s.p.length / 2; redraw(); }
  else if (m.o === "x") { board.strokes = []; board.points = 0; redraw(); }
  renderTools();
}

// 本机作画：先画在本地，每 50 ms 把新点打包发出去
const local = { stroke: null, buf: [], started: false, pointer: -1, timer: 0 };
const canDraw = () => state.s?.phase === "draw" && state.s.drawer === state.id && state.connected;
function toBoard(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.round(((e.clientX - r.left) / r.width) * 1000), y = Math.round(((e.clientY - r.top) / r.height) * 1000);
  return [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y))];
}
canvas.addEventListener("pointerdown", (e) => {
  if (!canDraw() || local.stroke) return;
  if (board.points >= MAX_POINTS - 10) { flashNote("画面太满了，撤销或清空一些再画"); render(); return; }
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  local.pointer = e.pointerId;
  const [x, y] = toBoard(e);
  local.stroke = { c: state.ink, w: state.width, p: [x, y] };
  board.strokes.push(local.stroke); board.points++;
  paint(local.stroke, 0);
  local.buf = [x, y]; local.started = false;
  local.timer = setInterval(flush, 50);
  renderTools();
});
canvas.addEventListener("pointermove", (e) => {
  if (!local.stroke || e.pointerId !== local.pointer) return;
  const s = local.stroke;
  for (const ev of e.getCoalescedEvents?.() || [e]) {
    const [x, y] = toBoard(ev);
    const lx = s.p[s.p.length - 2], ly = s.p[s.p.length - 1];
    if (Math.abs(x - lx) + Math.abs(y - ly) < 4 || board.points >= MAX_POINTS - 10) continue;
    const from = s.p.length / 2;
    s.p.push(x, y); board.points++;
    local.buf.push(x, y);
    paint(s, from);
  }
});
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, (e) => { if (e.pointerId === local.pointer) endStroke(); });
function flush() {
  while (local.buf.length) {
    const p = local.buf.splice(0, 300);
    send(local.started ? { t: "ink", o: "a", p } : { t: "ink", o: "s", c: local.stroke?.c ?? state.ink, w: local.stroke?.w ?? state.width, p });
    local.started = true;
  }
}
function endStroke() {
  if (!local.stroke) return;
  flush();
  clearInterval(local.timer);
  local.stroke = null; local.pointer = -1;
}
$("undoBtn").addEventListener("click", () => {
  if (!canDraw() || !board.strokes.length) return;
  endStroke();
  send({ t: "ink", o: "u" });
  applyOp({ o: "u" });
});
$("clearBtn").addEventListener("click", () => {
  if (!canDraw() || !board.strokes.length) return;
  endStroke();
  send({ t: "ink", o: "x" });
  applyOp({ o: "x" });
});
function setupTools() {
  $("swatches").replaceChildren(...INKS.map((ink, i) => {
    const b = el("button", "swatch" + (i === INKS.length - 1 ? " eraser" : ""));
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", ink.n);
    b.title = ink.n;
    b.style.setProperty("--c", ink.c);
    if (i === INKS.length - 1) b.textContent = "擦";
    b.onclick = () => { state.ink = i; renderTools(); };
    return b;
  }));
  $("sizes").replaceChildren(...WIDTHS.map((w, i) => {
    const b = el("button", "size");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", ["细", "中", "粗"][i]);
    const dot = el("span"); dot.style.width = dot.style.height = `${[6, 12, 22][i]}px`;
    b.append(dot);
    b.onclick = () => { state.width = i; renderTools(); };
    return b;
  }));
  renderTools();
}
function renderTools() {
  [...$("swatches").children].forEach((b, i) => b.setAttribute("aria-checked", String(i === state.ink)));
  [...$("sizes").children].forEach((b, i) => b.setAttribute("aria-checked", String(i === state.width)));
  $("undoBtn").disabled = !board.strokes.length;
  $("clearBtn").disabled = !board.strokes.length;
}
setupTools();

/* ---------- 界面 ---------- */
function avatar(s, id, name) { const a = el("span", "dot avatar", [...(name || "?")][0]); a.style.background = colorOf(s, id); return a; }
const colorOf = (s, id) => COLORS[Math.max(0, s.players.findIndex((p) => p.id === id)) % COLORS.length];
const nameOf = (s, id) => s.players.find((p) => p.id === id)?.name || "已离开";
function setText(id, text) { const e = $(id); if (e.textContent !== text) e.textContent = text; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function render() {
  if (!state.joined || !state.s) return;
  const s = state.s;
  const lobby = s.phase === "lobby";
  $("roomView").hidden = !lobby;
  $("gameView").hidden = lobby;
  if (lobby) renderLobby(s); else renderGame(s);
}

function renderLobby(s) {
  const isOwner = state.owner === state.id;
  setText("roomCode", state.code);
  setText("roomHint", !state.connected ? "连接中断，正在重连…" : isOwner ? "把邀请发给好友，人齐了点开始" : `等房主 ${nameOf(s, state.owner)} 开始`);
  $("inviteText").value = inviteText();
  setText("roomCount", String(s.players.length));
  const list = $("roomRoster");
  list.replaceChildren(...s.players.map((p) => {
    const li = el("li");
    const dot = avatar(s, p.id, p.name);
    const tags = [p.id === state.id ? "你" : "", p.id === state.owner ? "房主" : "", p.online ? "" : "离线", p.score ? `${p.score} 分` : ""].filter(Boolean).join(" · ");
    li.append(dot, el("span", "nm", p.name), el("span", "kind", tags));
    return li;
  }));
  if (s.players.length < s.minPlayers) list.append(el("li", "empty", `还差 ${s.minPlayers - s.players.length} 人才能开始`));
  const radio = (label, on, onClick) => {
    const b = el("button", "cat", label);
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(on));
    b.disabled = !isOwner;
    b.onclick = onClick;
    return b;
  };
  $("catTiles").replaceChildren(...s.cats.map((c) => radio(c.name, s.cat === c.key, () => cmd("cat", { cat: c.key }))));
  $("lapTiles").replaceChildren(...[1, 2, 3].map((n) => radio(`${n} 次`, s.laps === n, () => cmd("laps", { n }))));
  $("roomStart").hidden = !isOwner;
  $("roomStart").disabled = !s.canStart || !state.connected;
  const n = s.players.filter((p) => p.online).length;
  setText("roomStartHint", state.error || (isOwner ? (s.canStart ? `${n} 人在线，一共画 ${n * s.laps} 张` : `至少 ${s.minPlayers} 人在线才能开始`) : "房主选好词库后开始"));
}

function renderGame(s) {
  const meP = s.players.find((p) => p.id === state.id);
  const playing = !!meP?.inGame;
  const isOwner = state.owner === state.id;
  const drawing = s.drawer === state.id;
  const over = s.phase === "over";
  setText("topRound", over ? `第 ${s.games} 局结束` : `第 ${s.turn}/${s.turns} 张 · ${drawing ? "你来画" : `${nameOf(s, s.drawer)} 画`}`);
  setText("topNet", state.connected ? `房间 ${state.code}` : "连接中断，正在重连…");
  $("topNet").classList.toggle("bad", !state.connected);
  tickClock();

  $("stage").hidden = over;
  $("wordBar").hidden = over;
  $("feed").hidden = over;
  $("overBox").hidden = !over;
  $("gameView").classList.toggle("is-over", over);
  $("gameView").classList.toggle("is-drawer", drawing && s.phase === "draw");

  // 题目栏
  let main = "", sub = "";
  if (s.phase === "choose") { main = drawing ? "轮到你画了" : `下一张：${nameOf(s, s.drawer)} 画`; sub = drawing ? "时间到还没选，会随机分配一个" : "马上开始，准备好猜"; }
  else if (s.phase === "draw") {
    if (drawing) { main = `你来画：${state.me.word}`; sub = `${s.wordCat} · 只能画，不能写字`; }
    else if (state.me.word) { main = `你猜中了：${state.me.word}`; sub = `+${meP?.gained || 0} 分，等其他人猜`; }
    else { main = ""; sub = `${s.hint.length} 个字 · ${s.wordCat}`; }
  } else if (s.phase === "reveal") { main = "这一张结束"; sub = s.turn < s.turns ? "马上换下一个人画" : "马上公布总分"; }
  else if (over) { main = "这一局画完了"; sub = ""; }
  const wm = $("wordMain");
  if (s.phase === "draw" && !drawing && !state.me.word) {
    // 提示格：未揭开的字显示空格
    wm.replaceChildren(...s.hint.map((ch) => el("span", "cell" + (ch ? " on" : ""), ch || "")));
    wm.setAttribute("aria-label", `答案 ${s.hint.length} 个字` + (s.hint.some(Boolean) ? `，已揭开：${s.hint.filter(Boolean).join("")}` : ""));
  } else { wm.removeAttribute("aria-label"); setText("wordMain", main); }
  setText("wordSub", sub);
  $("wordBar").classList.toggle("mine", drawing && s.phase === "draw");

  // 画板上的浮层：选词、公布答案
  const ov = $("overlay");
  ov.hidden = !(s.phase === "choose" || s.phase === "reveal");
  ov.classList.toggle("reveal", s.phase === "reveal");
  $("pickBox").hidden = true;
  if (s.phase === "choose") {
    setText("overTitle", drawing ? "选一个词" : "正在选词…");
    setText("overText", drawing ? "挑一个你画得出来的" : "");
    if (drawing) {
      $("pickBox").hidden = false;
      $("pickBox").replaceChildren(...state.me.options.map((o, i) => {
        const b = el("button", "pick");
        b.type = "button";
        b.append(el("b", "", o.w), el("span", "", o.cat));
        b.onclick = () => cmd("pick", { i });
        return b;
      }));
    }
  } else if (s.phase === "reveal") {
    const r = s.result || { solved: [] };
    setText("overTitle", `答案是「${r.word}」`);
    const why = { time: "时间到。", offline: `${nameOf(s, r.drawer)} 掉线了，跳过这一张。`, left: `${nameOf(s, r.drawer)} 离开了，跳过这一张。` }[r.reason] || "";
    const lines = r.solved.length
      ? `${why}${r.solved.length} 人猜中：` + r.solved.map((x) => `${nameOf(s, x.id)} +${x.pts}`).join("、") + `\n${nameOf(s, r.drawer)}（画）+${r.drawerPts}`
      : `${why}没人猜中`;
    setText("overText", lines);
  }

  // 工具与输入
  const guessing = s.phase === "draw" && playing && !drawing && !meP?.solved;
  $("tools").hidden = !(s.phase === "draw" && drawing);
  $("guessForm").hidden = !guessing;
  if (!guessing && voice.on) { voice.got = ""; stopVoice(); }
  $("guessInput").disabled = !state.connected;
  renderTools();
  let note = state.note;
  if (!note && !playing && !over) note = "你中途加入，这一局可以看，下一局一起玩";
  if (!note && s.phase === "draw" && meP?.solved && !drawing) note = "猜中了！你的猜测不会显示给别人。";
  setText("sideNote", note);
  $("sideNote").classList.toggle("hot", note === state.note && !!note);
  setText("panelError", state.error);

  if (over) renderOver(s, isOwner);
  renderFeed(s);
  renderSeats(s);
}

function renderOver(s, isOwner) {
  const box = $("overBox");
  const rows = [...s.players].filter((p) => p.inGame || p.score).sort((a, b) => b.score - a.score);
  const top = rows[0]?.score || 0;
  const ol = el("ol", "score-list");
  for (const p of rows) {
    const li = el("li", p.score === top && top > 0 ? "spy win" : "");
    const dot = avatar(s, p.id, p.name);
    li.append(dot, el("span", "nm", p.name), el("span", "role", p.score === top && top > 0 ? "第一" : p.left ? "离开" : ""), el("b", "", String(p.score)));
    ol.append(li);
  }
  const acts = el("div", "over-acts");
  if (isOwner) {
    const again = el("button", "btn primary", "再来一局"); again.type = "button"; again.onclick = () => cmd("start");
    const back = el("button", "btn", "回大厅换词库"); back.type = "button"; back.onclick = () => cmd("lobby");
    acts.append(again, back);
  } else acts.append(el("p", "faint", `等房主 ${nameOf(s, state.owner)} 开下一局`));
  box.replaceChildren(el("h2", "panel-title", top > 0 ? `${rows.filter((p) => p.score === top).map((p) => p.name).join("、")} 拿了第一` : "这一局没人得分"),
    ol, el("p", "faint", "分数在这个房间里累计。"), acts);
}

function renderFeed(s) {
  const items = [];
  const list = [...s.chat].reverse();
  let lastTn = null;
  for (const m of list) {
    if (m.k === "sys") continue;
    if (lastTn !== null && m.tn !== lastTn) items.push(el("li", "sep", "上一张"));
    lastTn = m.tn;
    const li = el("li", m.k === "ok" ? "ok" : "");
    const dot = avatar(s, m.id, nameOf(s, m.id));
    li.append(dot, el("b", "", nameOf(s, m.id)), el("span", "txt", m.k === "ok" ? "猜中了！" : m.text));
    items.push(li);
    if (items.length >= 30) break;
  }
  if (!items.length) items.push(el("li", "empty", s.phase === "draw" ? "还没人猜，大家的猜测会出现在这里" : "大家的猜测会出现在这里"));
  $("feed").replaceChildren(...items);
}

function renderSeats(s) {
  $("seatList").replaceChildren(...s.players.filter((p) => p.inGame).map((p) => {
    const li = el("li", "seat");
    li.classList.toggle("now", p.id === s.drawer && s.phase !== "over");
    li.classList.toggle("me", p.id === state.id);
    li.classList.toggle("out", p.left);
    const dot = avatar(s, p.id, p.name);
    li.append(dot, el("span", "nm", p.name), el("span", "pts", String(p.score)));
    let tag = "";
    if (p.left) tag = "离开";
    else if (!p.online) tag = "离线";
    else if (p.id === s.drawer && s.phase !== "over") tag = "画";
    else if (p.solved) tag = `✓ +${p.gained}`;
    if (tag) li.append(el("span", "tag" + (p.solved ? " ok" : ""), tag));
    return li;
  }));
}

function tickClock() {
  const s = state.s, fill = $("timeFill");
  if (!s || !state.deadline || !["choose", "draw"].includes(s.phase)) { fill.style.transform = "scaleX(0)"; return setText("topClock", ""); }
  const left = Math.max(0, state.deadline - performance.now());
  const sec = Math.ceil(left / 1000);
  setText("topClock", `${sec} 秒`);
  $("topClock").classList.toggle("low", sec <= 10);
  fill.style.transform = `scaleX(${state.total ? Math.min(1, left / state.total) : 0})`;
  fill.classList.toggle("low", sec <= 10);
}
setInterval(tickClock, 250);

/* ---------- 语音回答 ---------- */
// 用浏览器自带的语音识别（Chrome、Safari 等）：点麦克风说出答案，说完自动提交。
// 手机微信里的内置浏览器大多不支持，这时不显示麦克风，用输入法自带的语音输入即可。
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const voice = { rec: null, on: false, got: "" };
function setMic(on) {
  voice.on = on;
  $("micBtn").setAttribute("aria-pressed", String(on));
  $("guessForm").classList.toggle("listening", on);
  $("guessInput").placeholder = on ? "正在听，请说出答案…" : "输入你的答案";
}
function stopVoice() { try { voice.rec?.stop(); } catch { /* 已经停了 */ } }
function startVoice() {
  if (!SpeechRec || voice.on) return;
  const rec = new SpeechRec();
  rec.lang = "zh-CN"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  voice.rec = rec; voice.got = "";
  rec.onresult = (e) => {
    let text = "", final = false;
    for (const r of e.results) { text += r[0].transcript; if (r.isFinal) final = true; }
    text = text.replace(/[，。！？、,.!?\s]+/g, "").slice(0, 16);
    $("guessInput").value = text; voice.got = final ? text : "";
  };
  rec.onerror = (e) => {
    const why = { "not-allowed": "没有麦克风权限，可以直接打字", "service-not-allowed": "没有麦克风权限，可以直接打字", "no-speech": "没听清，再点一下麦克风说一次", "audio-capture": "找不到麦克风，可以直接打字", network: "语音识别连不上，可以直接打字" }[e.error];
    if (why) { flashNote(why); render(); }
  };
  rec.onend = () => {
    setMic(false);
    const text = voice.got; voice.got = "";
    if (text && canGuess()) { cmd("guess", { text }); $("guessInput").value = ""; }
  };
  try { rec.start(); setMic(true); $("guessInput").value = ""; }
  catch { setMic(false); flashNote("语音暂时用不了，可以直接打字"); render(); }
}
const canGuess = () => !$("guessForm").hidden && state.connected;
if (SpeechRec && window.isSecureContext) {
  $("micBtn").hidden = false;
  $("micBtn").addEventListener("click", () => (voice.on ? stopVoice() : startVoice()));
}

/* ---------- 操作 ---------- */
$("guessForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("guessInput").value.trim();
  if (!text) { state.error = ERR.empty; return render(); }
  cmd("guess", { text });
  $("guessInput").value = "";
});
$("roomStart").addEventListener("click", () => cmd("start"));
function leave() {
  endStroke();
  send({ t: "leave" });
  state.joined = false;
  if (ws) { ws.onclose = null; ws.close(); }
  const u = new URL(location.href); u.searchParams.delete("room"); history.replaceState(null, "", u);
  state.code = ""; setupForm(); showForm();
}
$("roomLeave").addEventListener("click", leave);
$("gameLeave").addEventListener("click", () => { if (confirm("退出后这一局就不能再回来了，确定退出？")) leave(); });

/* ---------- 邀请 ---------- */
function inviteUrl() {
  const u = new URL("draw.html", location.href);
  u.search = `?room=${state.code}`;
  return u.href;
}
function inviteText() { return `来玩「画图猜词」，我画你猜！房间 ${state.code}，点开就能加入：${inviteUrl()}`; }
async function copyInvite() {
  const text = inviteText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const ta = $("inviteText"); ta.classList.add("show"); ta.select();
    try { ok = document.execCommand("copy"); } catch { ok = false; }
  }
  setText("copyStatus", ok ? "已复制，粘贴到微信聊天里发给好友" : "复制没成功，可以长按下面的文字手动复制");
  $("inviteText").classList.toggle("show", !ok);
  return ok;
}
$("copyBtn").addEventListener("click", copyInvite);
$("wxCopy").addEventListener("click", async () => { await copyInvite(); $("wxGuide").hidden = true; });
$("wxClose").addEventListener("click", () => { $("wxGuide").hidden = true; });
$("inviteBtn").addEventListener("click", async () => {
  if (inWeChat) { $("wxCode").textContent = state.code; $("wxGuide").hidden = false; return; }
  if (navigator.share) {
    try { await navigator.share({ title: "画图猜词 · 你画我猜", text: `房间 ${state.code}，点开就能加入`, url: inviteUrl() }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  copyInvite();
});
$("inviteBtn").textContent = inWeChat ? "发给微信好友" : navigator.share ? "邀请好友" : "复制邀请链接";
if (!inWeChat && !navigator.share) { $("copyBtn").hidden = true; $("copyBtn").parentElement.classList.add("single"); }

// 被邀请且记得昵称：直接加入
if (state.code && state.name) { state.joining = true; busy(true); connect(); }
