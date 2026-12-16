// 弹弹擂台 · 手机端
// 两种房间：
// - 大屏房间：手机只当手柄，画面看大屏；
// - 手机房间：好友各自用手机玩，服务器运行玩法，手机上同时显示擂台和手柄。
// 手机始终只上报摇杆和按键的当前状态（不是事件），丢一两个包下一帧就会自愈。
"use strict";

const $ = (id) => document.getElementById(id);
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
const CHARGE_T = 0.7;
const INTERP_MS = 90;      // 快照 20 Hz，落后约两帧插值，网络抖动时画面不跳
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);

const params = new URLSearchParams(location.search);
const state = {
  code: (params.get("room") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4),
  name: store("party.pad.name") || "",
  token: store("party.pad.token") || "",
  mode: "",              // screen | phone
  id: "",
  joined: false,
  joining: false,
  creating: false,
  connected: false,
  hostOnline: true,
  st: null,              // 大屏房间推来的状态
  roster: null,          // 手机房间的名单
};
const input = { x: 0, y: 0, b: 0 };
let ws = null, tries = 0, retryTimer = 0, wakeLock = null;

const settings = {
  calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
  sound: store("party.pad.sound") !== "0",
};

/* ---------- 首页：开房或加入 ---------- */
function setupForm() {
  $("nameInput").value = state.name;
  const invited = !!state.code;
  $("formTitle").textContent = invited ? `加入房间 ${state.code}` : "一起来撞";
  $("formLead").textContent = invited ? "好友邀你来冰面相扑：起个昵称就能加入，左手控制方向，右手按住蓄力撞人。"
    : "开个房间发给微信好友，每人一部手机就能对战；身边有电视或电脑，也可以用大屏开房。";
  $("createBlock").hidden = invited;
  $("codeInput").value = state.code;
  $("joinDivider").textContent = invited ? "房间码" : "已有房间码";
  $("joinBtn").classList.toggle("primary", invited);
  $("switchLink").hidden = !invited;
  $("screenLink").hidden = invited;
  if ($("lanLink")) $("lanLink").hidden = invited;
  RoomShare.focusFirst(state.name ? (invited ? $("joinBtn") : $("createBtn")) : $("nameInput"));
}
setupForm();
$("codeInput").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });
function readName() {
  const name = $("nameInput").value.trim();
  if (!name) { formError("先起个昵称，好友会在擂台上看到它"); $("nameInput").focus(); return ""; }
  state.name = name;
  store("party.pad.name", name);
  return name;
}
$("createBtn").addEventListener("click", () => {
  if (!readName()) return;
  state.creating = true; state.joining = true; state.code = "";
  busy(true);
  unlockAudio();
  connect();
});
$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!readName()) return;
  const code = $("codeInput").value.trim().toUpperCase();
  if (code.length !== 4) return formError("房间码是 4 个字母");
  state.code = code; state.creating = false; state.joining = true;
  busy(true);
  unlockAudio();
  connect();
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
    tries = 0;
    state.connected = true;
    if (state.creating && !state.joined) ws.send(JSON.stringify({ t: "create", name: state.name, token: state.token }));
    else ws.send(JSON.stringify({ t: "join", code: state.code, name: state.name, token: state.token }));
    render();
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  ws.onclose = onDrop;
}
function onDrop() {
  state.connected = false;
  if (!state.joined && state.joining && ++tries >= 3) {
    state.joining = false;
    busy(false);
    return formError("连不上联机服务，请检查网络后再试；也可以在电脑上打开大屏模式，用键盘玩。");
  }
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
    // 词语卧底、画图猜词的房间码：交给它们自己的页面
    const page = { spy: "spy.html", draw: "draw.html", quiz: "quiz.html" }[m.kind];
    if (page) { store("party.pad.token", m.token); location.replace(`${page}?room=${m.code}`); return; }
    state.joined = true; state.joining = false; state.creating = false;
    state.id = m.id; state.mode = m.mode || "screen"; state.code = m.code;
    state.token = m.token; store("party.pad.token", m.token);
    RoomShare.set(state.code, inviteUrl(), "弹弹擂台");
    state.hostOnline = m.hostOnline;
    // 地址里写上房间码：从微信右上角转发出去的就是这个地址。只放房间码，不放座位令牌。
    const u = new URL(location.href);
    u.searchParams.set("room", m.code);
    history.replaceState(null, "", u);
    document.body.classList.toggle("mode-phone", state.mode === "phone");
    $("joinForm").hidden = true;
    busy(false);
    requestWakeLock();
    // 换了房间：清掉上一个房间的快照和特效，画面里的「你」改指新座位
    snaps = []; evq = [];
    if (R) { R.setMe(state.id); R.reset(); }
    if (state.mode === "phone") setupArena();
    if (!state.st) state.st = { status: "lobby", name: state.name, color: "#3ec7ff", colorName: "", score: 0, count: 0 };
    render();
  } else if (m.t === "error") {
    state.joining = false; state.creating = false;
    busy(false);
    const text = { "no-room": "没找到这个房间：可能已经关闭，或房间码有误", full: "房间已满 8 人", busy: "服务器上房间太多了，请稍后再试", "too-many": "开房太频繁了，请过几分钟再开，或加入好友的房间" }[m.reason] || "加入失败，请稍后再试";
    if (state.joined) { state.joined = false; showForm(); }
    formError(text);
    ws?.close();
  } else if (m.t === "st") {
    state.st = m; render();
  } else if (m.t === "roster") {
    state.roster = m;
    roster = new Map(m.players.map((p) => [p.id, p]));
    render();
  } else if (m.t === "snap") {
    onSnap(m);
  } else if (m.t === "fx") {
    vibrate(m.v);
  } else if (m.t === "host-gone") {
    state.hostOnline = false; render();
  } else if (m.t === "host-back") {
    state.hostOnline = true; render();
  } else if (m.t === "closed") {
    state.joined = false;
    showForm();
    formError(m.reason === "kicked" ? "房间已满或你被移出了房间" : "房间已关闭，可以自己开一个新房间");
  }
}
function vibrate(v) { try { navigator.vibrate?.(v); } catch { /* iOS 不支持振动 */ } }
function showForm() {
  $("joinForm").hidden = false;
  for (const id of ["waitView", "padView", "roomView", "wxGuide"]) $(id).hidden = true;
  document.title = "弹弹擂台 · 手机对战";
  busy(false);
}
async function requestWakeLock() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch { /* 不支持就算了 */ }
}

/* ---------- 手机房间：擂台画面 ---------- */
let R = null, roster = new Map(), snaps = [], evq = [], lastFrame = 0, meView = null;
let localAim = null;   // 本机摇杆最后瞄准的方向；每回合开局清掉，跟服务器一起重新朝向台中间
function setupArena() {
  if (R) return;
  $("arenaWrap").hidden = false;
  R = window.ArenaRender.create($("arenaCanvas"), { topInset: 0, pad: 40, settings, R0: 400, PR: 26, compact: true, meId: state.id });
  new ResizeObserver(() => R.resize()).observe($("arenaCanvas"));
  requestAnimationFrame(loop);
}
function unlockAudio() { R?.unlockAudio(); }
function onSnap(m) {
  const now = performance.now();
  snaps.push({ at: now, s: m.s });
  if (snaps.length > 6) snaps.shift();
  if (m.ev && m.ev.length) evq.push({ at: now, ev: m.ev });
}
function interpolated(now) {
  if (!snaps.length) return null;
  const target = now - INTERP_MS;
  let a = snaps[0], b = snaps[snaps.length - 1];
  for (let i = 0; i < snaps.length - 1; i++) if (snaps[i].at <= target && snaps[i + 1].at >= target) { a = snaps[i]; b = snaps[i + 1]; break; }
  const view = window.ArenaCore.viewFromSnapshot(b.s, roster);
  if (a === b || b.at === a.at) return view;
  const k = Math.max(0, Math.min(1, (target - a.at) / (b.at - a.at)));
  const prev = new Map(window.ArenaCore.viewFromSnapshot(a.s, roster).players.map((p) => [p.id, p]));
  for (const p of view.players) {
    const q = prev.get(p.id);
    if (!q) continue;
    p.x = q.x + (p.x - q.x) * k;
    p.y = q.y + (p.y - q.y) * k;
  }
  view.R = a.s.R + (b.s.R - a.s.R) * k;
  return view;
}
function loop(now) {
  const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  const view = interpolated(now) || { phase: "lobby", round: 0, timer: 0, roundTime: 0, R: 400, star: null, players: [] };
  // 事件跟画面一样延后播放，撞击特效才能对上插值后的位置
  while (evq.length && evq[0].at <= now - INTERP_MS) {
    const { ev } = evq.shift();
    R.handle(ev, view);
    if (ev.some((e) => e.e === "round")) localAim = null;
    for (const e of ev) vibrateFor(e);
  }
  meView = view.players.find((p) => p.id === state.id) || null;
  if (meView && localAim !== null) meView.face = localAim;
  if (!$("padView").hidden) R.frame(view, dt, false);

  if (state.mode === "phone") renderPlayHeader(view);
  requestAnimationFrame(loop);
}
function vibrateFor(e) {
  const me = state.id;
  if (e.e === "hit" && e.tier !== "small" && (e.a === me || e.b === me)) vibrate([e.tier === "large" ? 70 : 30]);
  else if (e.e === "ko" && e.id === me) vibrate([90, 50, 160]);
  else if (e.e === "ko" && e.by === me) vibrate([30, 30, 30]);
  else if (e.e === "star" && e.id === me) vibrate([20, 40, 20]);
  else if ((e.e === "pass" && e.to === me) || (e.e === "bombArm" && e.id === me)) vibrate([60, 40, 60]);
  else if (e.e === "boom" && e.id === me) vibrate([200, 60, 200]);
  else if (e.e === "boom" && e.by === me) vibrate([30, 30, 30]);
  else if (e.e === "roundEnd" && e.winner === me) vibrate([40, 60, 40, 60, 120]);
}

/* ---------- 界面 ---------- */
function offlineText() {
  if (!state.connected) return "连接中断，正在重连…";
  if (state.mode === "screen" && !state.hostOnline) return "大屏断开了，等它回来…";
  return "";
}
function render() {
  if (!state.joined) return;
  if (state.mode === "phone") return renderPhone();
  renderScreenPad();
}

// 手机房间
function renderPhone() {
  const r = state.roster;
  if (!r) return;
  const me = roster.get(state.id);
  if (me) document.documentElement.style.setProperty("--me", me.color);
  const inLobby = r.phase === "lobby";
  const isChamp = r.phase === "champion";
  $("roomView").hidden = !inLobby;
  $("waitView").hidden = !isChamp;
  $("padView").hidden = inLobby || isChamp;
  if (inLobby) {
    document.title = `${state.name} 邀你来弹弹擂台 · 房间 ${r.code}`;
    $("roomCode").textContent = r.code;
    const humans = r.players.filter((p) => p.kind !== "bot");
    $("roomCount").textContent = String(humans.length);
    $("roomHint").textContent = offlineText() || (humans.length < 2 ? "把房间发给好友，他们点开链接就能加入" : "人到齐了就开打，谁都能点开始");
    $("roomRoster").replaceChildren(...humans.map((p) => {
      const li = document.createElement("li");
      const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = p.color;
      const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name + (p.id === state.id ? "（你）" : "");
      const kind = document.createElement("span"); kind.className = "kind";
      kind.textContent = p.id === r.owner ? "房主" : p.online ? `${p.colorName}色` : "重连中";
      li.append(dot, nm, kind);
      return li;
    }));
    $("inviteText").value = inviteText();
    $("botsRow").hidden = r.owner !== state.id || humans.length > 1;
    const isOwner = r.owner === state.id;
    for (const el of document.querySelectorAll("#roomView .mode-tile")) {
      el.setAttribute("aria-checked", String(el.dataset.mode === r.game));
      el.disabled = !isOwner;
    }
    $("modeHint").textContent = isOwner ? "你是房主，可以切换玩法" : `房主选了「${r.game === "potato" ? "烫手山芋" : "冰面相扑"}」，先到 ${r.winPoints} 分夺冠`;
    $("botsToggle").checked = !!r.bots;
    $("roomStart").disabled = !r.canStart || !!offlineText();
    $("roomStartHint").textContent = !r.canStart ? (isOwner ? "再来 1 个人就能对战；也可以打开上面的「补电脑玩家陪练」先练手" : "再来 1 个人就能对战")
      : humans.length === 1 ? "只有你一个人：会补 2 个电脑玩家陪练"
      : humans.length === 2 ? "两人对战，不加电脑玩家" : `${humans.length} 人对战，不加电脑玩家`;
  } else if (isChamp) {
    const champ = roster.get(r.champion);
    document.title = "弹弹擂台 · 手机对战";
    $("waitDot").style.background = champ ? champ.color : "#fff";
    $("waitTitle").textContent = champ ? `冠军：${champ.name}` : "本场结束";
    const ranked = [...r.players].sort((a, b) => b.score - a.score);
    const mine = ranked.findIndex((p) => p.id === state.id);
    $("waitText").textContent = mine >= 0 ? `你得了 ${ranked[mine].score} 分，第 ${mine + 1} 名。` : "";
    $("waitBoard").hidden = false;
    $("waitBoard").replaceChildren(...ranked.map((p) => {
      const li = document.createElement("li");
      const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = p.color;
      const nm = document.createElement("span"); nm.textContent = p.name + (p.kind === "bot" ? "（电脑）" : "");
      const sc = document.createElement("b"); sc.textContent = String(p.score);
      li.append(dot, nm, sc);
      return li;
    }));
    $("startBtn").hidden = false;
    $("startBtn").textContent = "再来一场";
    $("startBtn").disabled = !!offlineText();
  } else {
    document.title = "弹弹擂台 · 对战中";
    $("meName").textContent = state.name;
    $("meDot").style.background = me ? me.color : "#fff";
    $("meScore").textContent = String(me ? me.score : 0);
  }
}
function renderPlayHeader(view) {
  if ($("padView").hidden) return;
  const p = meView;
  const ranked = [...view.players].sort((a, b) => b.score - a.score);
  const rank = p ? ranked.indexOf(p) + 1 : 0;
  let sub, banner = offlineText();
  const holding = !!(p && view.bomb && view.bomb.holder === p.id);
  if (!p) { sub = `第 ${view.round} 局 · 观战中`; banner = banner || "这一局开打后才加入的，下一局自动上场"; }
  else if (view.phase === "countdown") { sub = `第 ${view.round} 局 · 准备`; banner = banner || ""; }
  else if (view.phase === "roundEnd") { sub = `第 ${view.round} 局结束`; banner = banner || (view.winnerId === state.id ? (view.mode === "potato" ? "你活到了最后 +3" : "你守住了擂台 +3") : ""); }
  else if (view.mode === "potato" && p.alive && p.falling) { sub = `第 ${view.round} 局 · 掉下去了`; banner = banner || "马上落回台上"; }
  else if (!p.alive || p.falling) { sub = `第 ${view.round} 局 · 已出局`; banner = banner || (view.mode === "potato" ? "炸弹在你手里爆了，看看谁能活到最后" : "你被撞下去了，看看谁能笑到最后"); }
  else { sub = `第 ${view.round} 局 · 第 ${rank}/${ranked.length} 名`; banner = banner || (holding ? "炸弹在你手里！快去碰别人" : p.starred ? "★ 下一次冲撞威力翻倍" : ""); }
  setText("meSub", sub);
  setText("meScore", String(p ? p.score : roster.get(state.id)?.score || 0));
  setText("banner", banner);
  $("banner").hidden = !banner;
  $("banner").classList.toggle("bad", !!offlineText());
  $("banner").classList.toggle("hot", holding && !offlineText());
  $("controls").classList.toggle("dim", !p || !p.alive || !!p.falling || view.phase === "roundEnd");
  setText("dashHint", p && p.cd ? "冷却中" : "按住蓄力");
}
function setText(id, text) { const el = $(id); if (el.textContent !== text) el.textContent = text; }

// 大屏房间
function renderScreenPad() {
  const st = state.st;
  if (!st) return;
  document.documentElement.style.setProperty("--me", st.color);
  const waiting = ["lobby", "champion", "next"].includes(st.status);
  $("waitView").hidden = !waiting;
  $("padView").hidden = waiting;
  $("roomView").hidden = true;
  $("waitBoard").hidden = true;
  const offline = offlineText();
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
    $("startBtn").disabled = false;
    return;
  }
  $("meDot").style.background = st.color;
  $("meName").textContent = st.name;
  $("meScore").textContent = String(st.score);
  $("meSub").textContent = { countdown: `第 ${st.round} 局 · 准备`, play: `第 ${st.round} 局 · 第 ${st.rank}/${st.total} 名`,
    out: `第 ${st.round} 局 · 已出局`, fall: `第 ${st.round} 局 · 掉下去了`, won: `第 ${st.round} 局 · 你赢了`, roundEnd: `第 ${st.round} 局结束` }[st.status] || "";
  const potatoMode = st.mode === "potato";
  const banner = offline || { countdown: "准备！眼睛看大屏", out: potatoMode ? "炸弹在你手里爆了，下一局再来" : "你被撞下去了，下一局再来",
    fall: "掉下去了，马上落回台上", won: potatoMode ? "你活到了最后 +3" : "你守住了擂台 +3", roundEnd: "本局结束" }[st.status]
    || (st.bomb ? "炸弹在你手里！快去碰别人" : st.starred ? "★ 下一次冲撞威力翻倍" : "");
  $("banner").textContent = banner;
  $("banner").hidden = !banner;
  $("banner").classList.toggle("bad", !!offline);
  $("controls").classList.toggle("dim", st.status === "out" || st.status === "roundEnd");
  $("banner").classList.toggle("hot", !!st.bomb && !offline);
  $("dashHint").textContent = st.cd ? "冷却中" : "按住蓄力";
}

$("startBtn").addEventListener("click", () => { unlockAudio(); send({ t: "cmd", c: "start" }); });
$("roomStart").addEventListener("click", () => { unlockAudio(); send({ t: "cmd", c: "start" }); });
for (const el of document.querySelectorAll("#roomView .mode-tile")) el.addEventListener("click", () => send({ t: "cmd", c: "game", game: el.dataset.mode }));
$("botsToggle").addEventListener("change", (e) => send({ t: "cmd", c: "bots", on: e.target.checked }));
function leave() {
  send({ t: "leave" });
  state.joined = false; state.roster = null; state.st = null;
  snaps = []; evq = []; roster = new Map();
  const u = new URL(location.href); u.searchParams.delete("room"); history.replaceState(null, "", u);
  state.code = "";
  showForm();
  setupForm();
  formError("");
}
$("leaveBtn2").addEventListener("click", leave);
$("roomLeave").addEventListener("click", leave);
$("soundBtn").addEventListener("click", () => {
  settings.sound = !settings.sound;
  store("party.pad.sound", settings.sound ? "1" : "0");
  $("soundBtn").classList.toggle("off", !settings.sound);
  $("soundBtn").setAttribute("aria-label", settings.sound ? "关闭音效" : "打开音效");
  if (settings.sound) unlockAudio();
});
$("soundBtn").classList.toggle("off", !settings.sound);

/* ---------- 邀请好友 ---------- */
function inviteUrl() {
  const u = new URL("pad.html", location.href);
  u.search = ""; u.hash = "";
  u.searchParams.set("room", state.code);
  return u.href;
}
function inviteText() { return `来「弹弹擂台」把我撞下冰台！房间 ${state.code}，点开就能加入：${inviteUrl()}`; }
async function copyInvite() {
  const text = inviteText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { /* 微信内置浏览器常常不给剪贴板权限 */ }
  if (!ok) {
    const ta = $("inviteText");
    ta.value = text; ta.focus(); ta.select();
    try { ok = document.execCommand("copy"); } catch { ok = false; }
  }
  $("copyStatus").textContent = ok ? "已复制，去微信里粘贴给好友" : "没能自动复制，请长按下面的文字复制";
  $("inviteText").classList.toggle("show", !ok);
  return ok;
}
$("copyBtn").addEventListener("click", copyInvite);
$("wxCopy").addEventListener("click", async () => { if (await copyInvite()) $("wxGuide").hidden = true; else $("wxGuide").hidden = true; });
$("wxClose").addEventListener("click", () => { $("wxGuide").hidden = true; });
$("inviteBtn").addEventListener("click", async () => {
  if (inWeChat) {
    // 微信内网页不能直接调起转发，只能引导用户用右上角菜单
    $("wxCode").textContent = state.code;
    $("wxGuide").hidden = false;
    return;
  }
  if (navigator.share) {
    try { await navigator.share({ title: "弹弹擂台 · 来把我撞下去", text: `房间 ${state.code}，点开就能加入`, url: inviteUrl() }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  copyInvite();
});
$("inviteBtn").textContent = inWeChat ? "发给微信好友" : navigator.share ? "邀请好友" : "复制邀请链接";
// 没有系统分享、也不在微信里时，主按钮本身就是复制，不再重复一个「复制邀请」
if (!inWeChat && !navigator.share) { $("copyBtn").hidden = true; $("copyBtn").parentElement.classList.add("single"); }

/* ---------- 摇杆（左侧任意位置按下即为圆心） ---------- */
const zone = $("stickZone"), base = $("stickBase"), knob = $("stickKnob");
const RADIUS = 60;
const FOLLOW = 1.2;   // 手指拖出摇杆这么多倍半径后圆心跟着走：反方向拨时不用把手指拖回很远
let stickId = null, ox = 0, oy = 0;
function placeStick(x, y, kx, ky) {
  base.style.left = x + "px"; base.style.top = y + "px";
  knob.style.left = kx + "px"; knob.style.top = ky + "px";
}
function centerStick() {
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
  if (d > RADIUS * FOLLOW) { ox += dx / d * (d - RADIUS * FOLLOW); oy += dy / d * (d - RADIUS * FOLLOW); dx = e.clientX - r.left - ox; dy = e.clientY - r.top - oy; }
  const l = Math.min(RADIUS, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx);
  placeStick(ox, oy, ox + Math.cos(a) * l, oy + Math.sin(a) * l);
  input.x = Math.cos(a) * l / RADIUS; input.y = Math.sin(a) * l / RADIUS;
  if (l / RADIUS > 0.25) localAim = a;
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
  vibrate(8);
  sendInput(true);
  const ring = () => {
    const c = Math.min(1, (performance.now() - pressAt) / 1000 / CHARGE_T);
    dashBtn.style.setProperty("--charge", `${Math.round(c * 100)}%`);
    dashBtn.classList.toggle("full", c >= 1);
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
  dashBtn.classList.remove("held", "full");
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
// 心跳：即使不动也定时上报当前状态，服务器据此判断手机还在
setInterval(() => { if (state.joined && !$("padView").hidden) sendInput(true); }, 300);

addEventListener("resize", () => { if (stickId === null) centerStick(); });
new ResizeObserver(() => { if (stickId === null) centerStick(); }).observe(zone);

// 从邀请链接打开、并且以前起过昵称：直接用原来的昵称加入，少点一步
if (state.code && state.name) {
  state.joining = true;
  busy(true);
  connect();
}
