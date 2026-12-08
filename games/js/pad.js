// 弹弹擂台 · 手机手柄
// 只上报摇杆和按键的当前状态（不是事件），丢一两个包下一帧就会自愈。
"use strict";

const $ = (id) => document.getElementById(id);
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
const CHARGE_T = 0.7;

const params = new URLSearchParams(location.search);
const state = {
  code: (params.get("room") || store("party.pad.code") || "").toUpperCase().slice(0, 4),
  name: store("party.pad.name") || "",
  token: store("party.pad.token") || "",
  joined: false,
  st: null,
  hostOnline: true,
  connected: false,
};
const input = { x: 0, y: 0, b: 0 };
let ws = null, tries = 0, retryTimer = 0, wakeLock = null;

/* ---------- 加入表单 ---------- */
$("codeInput").value = state.code;
$("nameInput").value = state.name;
(state.code ? $("nameInput") : $("codeInput")).focus();
$("codeInput").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });
$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = $("codeInput").value.trim().toUpperCase();
  const name = $("nameInput").value.trim();
  if (code.length !== 4) return formError("房间码是 4 个字母，在大屏二维码下方");
  if (!name) return formError("起个昵称，大屏上会显示它");
  state.code = code; state.name = name;
  store("party.pad.code", code); store("party.pad.name", name);
  $("joinBtn").disabled = true;
  $("joinBtn").textContent = "正在加入…";
  formError("");
  state.joining = true;
  connect();
});
function formError(text) { $("formError").textContent = text; }
function resetJoinButton() { $("joinBtn").disabled = false; $("joinBtn").textContent = "加入"; }

/* ---------- 连接 ---------- */
function connect() {
  clearTimeout(retryTimer);
  if (ws) { ws.onclose = null; ws.close(); }
  try { ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/party-ws`); }
  catch { return scheduleRetry(); }
  ws.onopen = () => {
    tries = 0;
    state.connected = true;
    ws.send(JSON.stringify({ t: "join", code: state.code, name: state.name, token: state.token }));
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  ws.onclose = () => {
    state.connected = false;
    if (!state.joined && state.joining) {
      if (++tries >= 3) {
        state.joining = false;
        resetJoinButton();
        return formError("连不上联机服务，请检查网络后再试");
      }
    }
    scheduleRetry();
  };
}
function scheduleRetry() {
  if (!state.joined && !state.joining) return;
  tries++;
  render();
  retryTimer = setTimeout(connect, Math.min(8000, 500 * 2 ** Math.min(tries, 4)));
}
document.addEventListener("visibilitychange", () => {
  // 锁屏或切到微信聊天后回来，立刻重连回原来的座位
  if (document.visibilityState === "visible" && state.joined && !state.connected) { tries = 0; connect(); }
  if (document.visibilityState === "visible" && state.joined) requestWakeLock();
  if (document.visibilityState === "hidden") { input.x = input.y = 0; input.b = 0; sendInput(true); }
});
function send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }

function onMsg(m) {
  if (m.t === "joined") {
    state.joined = true; state.joining = false;
    state.token = m.token; store("party.pad.token", m.token);
    state.hostOnline = m.hostOnline;
    $("joinForm").hidden = true;
    resetJoinButton();
    requestWakeLock();
    if (!state.st) state.st = { status: "lobby", name: state.name, color: "#3ec7ff", colorName: "", score: 0, count: 0 };
    render();
  } else if (m.t === "error") {
    state.joining = false;
    resetJoinButton();
    const text = { "no-room": "没有找到这个房间，核对一下大屏上的房间码", full: "房间已满 8 人" }[m.reason] || "加入失败，请稍后再试";
    if (state.joined) { state.joined = false; showForm(); }
    formError(text);
    ws?.close();
  } else if (m.t === "st") {
    state.st = m;
    render();
  } else if (m.t === "fx") {
    try { navigator.vibrate?.(m.v); } catch { /* iOS 不支持振动 */ }
  } else if (m.t === "host-gone") {
    state.hostOnline = false; render();
  } else if (m.t === "host-back") {
    state.hostOnline = true; render();
  } else if (m.t === "closed") {
    state.joined = false;
    showForm();
    formError(m.reason === "kicked" ? "房间已满或你被移出了房间" : "房间已关闭，大屏重新开房后再加入");
  }
}
function showForm() {
  $("joinForm").hidden = false;
  $("waitView").hidden = true;
  $("padView").hidden = true;
  resetJoinButton();
}
async function requestWakeLock() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch { /* 不支持就算了 */ }
}

/* ---------- 界面 ---------- */
function render() {
  const st = state.st;
  if (!state.joined || !st) return;
  document.documentElement.style.setProperty("--me", st.color);
  const waiting = ["lobby", "champion", "next"].includes(st.status);
  $("waitView").hidden = !waiting;
  $("padView").hidden = waiting;
  const offline = !state.connected ? "连接中断，正在重连…" : !state.hostOnline ? "大屏断开了，等它回来…" : "";
  if (waiting) {
    $("waitDot").style.background = st.color;
    if (st.status === "champion") {
      $("waitTitle").textContent = `冠军：${st.champion}`;
      $("waitText").textContent = `你得了 ${st.score} 分，第 ${st.rank} 名。`;
      $("startBtn").textContent = "再来一场";
    } else if (st.status === "next") {
      $("waitTitle").textContent = st.name;
      $("waitText").textContent = "这一局已经开打，下一局自动加入。先看看大屏。";
    } else {
      $("waitTitle").textContent = st.name;
      $("waitText").textContent = offline || `你是${st.colorName ? `「${st.colorName}色」` : ""}那颗球。已有 ${st.count} 人，到齐后谁都能点开始。`;
      $("startBtn").textContent = "开始对战";
    }
    $("startBtn").hidden = !st.canStart || !!offline;
    return;
  }
  $("meDot").style.background = st.color;
  $("meName").textContent = st.name;
  $("meScore").textContent = String(st.score);
  const sub = { countdown: `第 ${st.round} 局 · 准备`, play: `第 ${st.round} 局 · 第 ${st.rank}/${st.total} 名`,
    out: `第 ${st.round} 局 · 已出局`, won: `第 ${st.round} 局 · 你赢了`, roundEnd: `第 ${st.round} 局结束` }[st.status] || "";
  $("meSub").textContent = sub;
  const banner = offline || { countdown: "准备！眼睛看大屏", out: "你被撞下去了，下一局再来", won: "你守住了擂台 +3", roundEnd: "本局结束" }[st.status]
    || (st.starred ? "★ 下一次冲撞威力翻倍" : "");
  $("banner").textContent = banner;
  $("banner").hidden = !banner;
  $("banner").classList.toggle("bad", !!offline);
  $("controls").classList.toggle("dim", st.status === "out" || st.status === "roundEnd");
  $("dashHint").textContent = st.cd ? "冷却中" : "按住蓄力";
}
$("startBtn").addEventListener("click", () => send({ t: "cmd", c: "start" }));
$("leaveBtn2").addEventListener("click", () => {
  send({ t: "leave" });
  state.joined = false;
  showForm();
  formError("");
});

/* ---------- 摇杆（左半屏任意位置按下即为圆心） ---------- */
const zone = $("stickZone"), base = $("stickBase"), knob = $("stickKnob");
const RADIUS = 60;
let stickId = null, ox = 0, oy = 0;
function placeStick(x, y, kx, ky) {
  base.style.left = x + "px"; base.style.top = y + "px";
  knob.style.left = kx + "px"; knob.style.top = ky + "px";
}
function centerStick() {
  // 竖屏时静止位置放在拇指够得着的下半部
  const r = zone.getBoundingClientRect();
  const y = r.height > r.width * 1.3 ? r.height * 0.68 : r.height / 2;
  placeStick(r.width / 2, y, r.width / 2, y);
}
zone.addEventListener("pointerdown", (e) => {
  if (stickId !== null) return;
  stickId = e.pointerId;
  zone.setPointerCapture(e.pointerId);
  const r = zone.getBoundingClientRect();
  ox = e.clientX - r.left; oy = e.clientY - r.top;
  zone.classList.remove("idle");
  placeStick(ox, oy, ox, oy);
});
zone.addEventListener("pointermove", (e) => {
  if (e.pointerId !== stickId) return;
  const r = zone.getBoundingClientRect();
  let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy;
  const d = Math.hypot(dx, dy);
  // 手指拖得太远时圆心跟着移动，不用把手指收回来
  if (d > RADIUS * 1.6) { ox += dx / d * (d - RADIUS * 1.6); oy += dy / d * (d - RADIUS * 1.6); dx = e.clientX - r.left - ox; dy = e.clientY - r.top - oy; }
  const l = Math.min(RADIUS, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx);
  placeStick(ox, oy, ox + Math.cos(a) * l, oy + Math.sin(a) * l);
  input.x = Math.cos(a) * l / RADIUS; input.y = Math.sin(a) * l / RADIUS;
  sendInput();
});
function releaseStick(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  input.x = input.y = 0;
  zone.classList.add("idle");
  centerStick();
  sendInput(true);
}
zone.addEventListener("pointerup", releaseStick);
zone.addEventListener("pointercancel", releaseStick);

/* ---------- 冲撞按钮 ---------- */
const dashBtn = $("dashBtn");
let dashId = null, pressAt = 0, ringFrame = 0;
dashBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (dashId !== null) return;
  dashId = e.pointerId;
  dashBtn.setPointerCapture(e.pointerId);
  input.b = 1;
  pressAt = performance.now();
  dashBtn.classList.add("held");
  try { navigator.vibrate?.(8); } catch { /* 忽略 */ }
  sendInput(true);
  const ring = () => {
    const c = Math.min(1, (performance.now() - pressAt) / 1000 / CHARGE_T);
    dashBtn.style.setProperty("--charge", `${Math.round(c * 100)}%`);
    if (dashId !== null) ringFrame = requestAnimationFrame(ring);
  };
  ring();
});
function releaseDash(e) {
  if (e.pointerId !== dashId) return;
  dashId = null;
  input.b = 0;
  cancelAnimationFrame(ringFrame);
  dashBtn.style.setProperty("--charge", "0%");
  dashBtn.classList.remove("held");
  sendInput(true);
}
dashBtn.addEventListener("pointerup", releaseDash);
dashBtn.addEventListener("pointercancel", releaseDash);
dashBtn.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("contextmenu", (e) => { if (!$("padView").hidden) e.preventDefault(); });

/* ---------- 上报 ---------- */
let lastSent = "", lastSentAt = 0, pending = 0;
function sendInput(now) {
  const msg = { t: "in", x: Math.round(input.x * 100), y: Math.round(input.y * 100), b: input.b };
  const key = `${msg.x},${msg.y},${msg.b}`;
  const t = performance.now();
  if (key === lastSent && !now) return;
  // 摇杆移动最多 30 次/秒；按键变化立即发送
  if (!now && t - lastSentAt < 33) { if (!pending) pending = setTimeout(() => { pending = 0; sendInput(true); }, 34); return; }
  lastSent = key; lastSentAt = t;
  send(msg);
}
// 心跳：即使不动也定时上报当前状态，大屏据此判断手机还在
setInterval(() => { if (state.joined && !$("padView").hidden) sendInput(true); }, 300);

addEventListener("resize", () => { if (stickId === null) centerStick(); });
new ResizeObserver(() => { if (stickId === null) centerStick(); }).observe(zone);

if (state.code && state.name && params.get("room") && state.token) {
  // 从同一个二维码重新打开：直接用原座位重连
  state.joining = true;
  $("joinBtn").disabled = true;
  $("joinBtn").textContent = "正在加入…";
  connect();
}
