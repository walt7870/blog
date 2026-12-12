// 博客知识抢答 · 手机页面
// 玩法全部在服务器（games-server/quiz-core.mjs）：页面只拿到题面和打乱后的选项，
// 正确答案、讲解和出处在这一题公布时才下发。
"use strict";

const $ = (id) => document.getElementById(id);
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const COLORS = ["#ffd23f", "#3ec7ff", "#ff5d73", "#7cf29c", "#b78cff", "#ff9f43", "#5ef0e0", "#ff8ad8"];
const ERR = {
  few: "至少 1 人在线才能开始",
  owner: "只有房主能操作",
  out: "你从下一题开始答",
  done: "这题已经答过了",
  phase: "这题已经结束了",
};
const KEYS = ["A", "B", "C", "D"];
const BLOG = "/blog";

const params = new URLSearchParams(location.search);
const state = {
  code: (params.get("room") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4),
  name: store("party.pad.name") || "",
  token: store("party.pad.token") || "",
  id: "", joined: false, joining: false, creating: false, connected: false,
  s: null, me: { pick: -1, marks: [] }, owner: "",
  deadline: 0, myPick: -1, qKey: "", error: "",
};
let ws = null, tries = 0, retryTimer = 0;

/* ---------- 首页 ---------- */
function setupForm() {
  $("nameInput").value = state.name;
  const invited = !!state.code;
  $("formTitle").textContent = invited ? `加入房间 ${state.code}` : "知识抢答";
  if (invited) $("formLead").textContent = "好友邀你玩博客知识抢答：起个昵称就能加入。题目出自博客文章，每题 15 秒，答完看讲解。";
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
    if (state.creating && !state.joined) ws.send(JSON.stringify({ t: "create", kind: "quiz", name: state.name, token: state.token }));
    else ws.send(JSON.stringify({ t: "join", code: state.code, name: state.name, token: state.token }));
    render();
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  ws.onclose = onDrop;
}
function onDrop() {
  state.connected = false;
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
    if (m.kind !== "quiz") { store("party.pad.token", m.token); location.replace(`${{ spy: "spy", draw: "draw" }[m.kind] || "pad"}.html?room=${m.code}`); return; }
    state.joined = true; state.joining = false; state.creating = false;
    state.id = m.id; state.code = m.code;
    state.token = m.token; store("party.pad.token", m.token);
    RoomShare.set(state.code, inviteUrl(), "博客知识抢答");
    // 地址里只放房间码，不放座位令牌：微信右上角转发出去的就是这个地址
    const u = new URL(location.href);
    u.searchParams.set("room", m.code);
    history.replaceState(null, "", u);
    document.title = `知识抢答 · 房间 ${m.code}`;
    $("joinForm").hidden = true;
    busy(false);
    render();
  } else if (m.t === "quiz") {
    const prev = state.s;
    state.s = m.s; state.me = m.me || { pick: -1, marks: [] }; state.owner = m.owner;
    state.deadline = m.s.left ? performance.now() + m.s.left : 0;
    // 换题时清掉本机的选择；刷新后以服务器记下的为准
    const key = `${m.s.games}:${m.s.idx}`;
    if (key !== state.qKey) { state.qKey = key; state.myPick = -1; }
    if (state.me.pick >= 0) state.myPick = state.me.pick;
    if (prev && prev.phase !== m.s.phase) { state.error = ""; buzz(m.s); }
    render();
  } else if (m.t === "quiz-err") {
    state.error = ERR[m.reason] || "操作没有成功，请再试一次";
    if (m.c === "ans" && m.reason !== "done") state.myPick = state.me.pick;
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
// 刷新后还没点过页面时浏览器不允许振动，跳过免得控制台报错
function vibrate(v) { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(v); } catch { /* iOS 不支持 */ } }
function buzz(s) {
  if (s.phase === "question") vibrate([30]);
  if (s.phase === "reveal") { const me = s.players.find((p) => p.id === state.id); if (me?.ok) vibrate([40, 30, 80]); }
}
function showForm() {
  $("joinForm").hidden = false;
  for (const id of ["roomView", "gameView", "wxGuide"]) $(id).hidden = true;
  document.title = "博客知识抢答 · 手机联机";
  busy(false);
}

/* ---------- 界面 ---------- */
const colorOf = (s, id) => COLORS[Math.max(0, s.players.findIndex((p) => p.id === id)) % COLORS.length];
const nameOf = (s, id) => s.players.find((p) => p.id === id)?.name || "已离开";
function setText(id, text) { const el = $(id); if (el.textContent !== text) el.textContent = text; }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
const articleUrl = (src) => BLOG + (src.endsWith("/") ? src : src + ".html");

function render() {
  if (!state.joined || !state.s) return;
  const s = state.s;
  const lobby = s.phase === "lobby";
  $("roomView").hidden = !lobby;
  $("gameView").hidden = lobby;
  if (lobby) renderLobby(s); else renderGame(s);
}

function tiles(box, items, isOwner) {
  box.replaceChildren(...items.map((x) => {
    const b = el("button", "cat", x.label);
    if (x.n !== undefined) b.append(el("span", "n", ` ${x.n}`));
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(x.on));
    b.disabled = !isOwner;
    b.onclick = x.pick;
    return b;
  }));
}

function renderLobby(s) {
  const isOwner = state.owner === state.id;
  setText("roomCode", state.code);
  setText("roomHint", !state.connected ? "连接中断，正在重连…" : isOwner ? "选好专题和题数就能开始，好友随时可以加入" : `等房主 ${nameOf(s, state.owner)} 开始`);
  $("inviteText").value = inviteText();
  const online = s.players.filter((p) => p.online);
  setText("roomCount", String(s.players.length));
  $("roomRoster").replaceChildren(...s.players.map((p) => {
    const li = el("li");
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    const tags = [p.id === state.id ? "你" : "", p.id === state.owner ? "房主" : "", p.online ? "" : "离线", p.wins ? `赢 ${p.wins} 局` : ""].filter(Boolean).join(" · ");
    li.append(dot, el("span", "nm", p.name), el("span", "kind", tags));
    return li;
  }));
  tiles($("catTiles"), s.cats.map((c) => ({ label: c.name, n: c.n, on: s.cat === c.key, pick: () => cmd("cat", { cat: c.key }) })), isOwner);
  tiles($("countTiles"), s.counts.map((n) => ({ label: `${n} 题`, on: s.count === n, pick: () => cmd("count", { n }) })), isOwner);
  $("roomStart").hidden = !isOwner;
  $("roomStart").disabled = !s.canStart || !state.connected;
  const catName = s.cats.find((c) => c.key === s.cat)?.name || "";
  setText("roomStartHint", state.error || (isOwner
    ? (online.length > 1 ? `${online.length} 人在线，${catName} · ${s.count} 题` : `一个人也能开始；邀请好友进来一起比分`)
    : `房主选专题和题数，当前：${catName} · ${s.count} 题`));
}

function renderGame(s) {
  const meP = s.players.find((p) => p.id === state.id);
  const playing = !!meP?.inGame;
  const isOwner = state.owner === state.id;
  const over = s.phase === "over";
  $("timeBar").hidden = over;
  setText("topRound", over ? `第 ${s.games} 局结束` : `第 ${s.idx + 1} / ${s.total} 题`);
  setText("topNet", state.connected ? `房间 ${state.code}` : "连接中断，正在重连…");
  $("topNet").classList.toggle("bad", !state.connected);
  tickClock();

  const q = s.question;
  $("qBox").hidden = !q;
  if (q) renderQuestion(s, q, playing);

  // 状态面板
  $("overBox").hidden = true;
  const link = $("srcLink");
  link.hidden = true;
  let title = "", text = "", tone = "";
  if (s.phase === "question") {
    const all = s.players.filter((p) => p.inGame && !p.left);
    const done = all.filter((p) => p.answered).length;
    if (!playing) { title = "这一题你先看着"; text = "中途进房的人从下一题开始答。"; }
    else if (state.myPick >= 0) { title = "已锁定答案"; text = all.length > 1 ? `已作答 ${done}/${all.length}，全部答完或时间到就公布` : "时间到或者点完就公布"; }
    else { title = "选一个答案"; text = all.length > 1 ? `已作答 ${done}/${all.length}；越快答对分越高` : "越快答对分越高"; }
  } else if (s.phase === "reveal" && q) {
    if (!playing) title = "这一题的答案";
    else if (meP.ok) { title = `答对了 +${meP.gain}`; tone = "good"; }
    else if (state.myPick >= 0) { title = "答错了"; tone = "bad"; }
    else { title = "没来得及作答"; tone = "bad"; }
    text = q.why;
    link.hidden = false;
    link.href = articleUrl(q.src);
    link.textContent = `出自《${q.t}》 · 去读这篇 ↗`;
  } else if (over) {
    const rows = rank(s);
    const top = rows[0];
    if (rows.length > 1) title = top && top.score > 0 ? `${rows.filter((p) => p.score === top.score).map((p) => p.name).join("、")} 赢了` : "这局大家都没得分";
    else title = `答对 ${meP?.right || 0} / ${s.total} 题`;
    text = rows.length > 1 && meP?.inGame ? `你答对 ${meP.right} / ${s.total} 题，得 ${meP.score} 分。下面可以回看每题和原文。` : "下面可以回看每题的答案和原文。";
    renderOver(s, rows, isOwner);
  }
  setText("panelTitle", title);
  setText("panelText", text);
  $("panel").dataset.phase = s.phase;
  $("panel").classList.toggle("good", tone === "good");
  $("panel").classList.toggle("bad", tone === "bad");
  setText("panelError", state.error);

  renderSeats(s);
  renderReview(s);
}

function renderQuestion(s, q, playing) {
  setText("qCat", q.cat);
  setText("qText", q.q);
  const shown = s.phase === "reveal";
  const box = $("optBox");
  const total = s.players.filter((p) => p.inGame).length;
  box.replaceChildren(...q.o.map((text, i) => {
    const b = el("button", "opt");
    b.type = "button";
    b.append(el("span", "key", KEYS[i]), el("span", "txt", text));
    const mine = state.myPick === i;
    let tag = "";
    if (shown) {
      const n = q.dist?.[i] || 0;
      if (i === q.a) { b.classList.add("right"); tag = "正确答案"; }
      else if (mine) { b.classList.add("wrong"); tag = "你选的"; }
      else b.classList.add("dim");
      if (total > 1 && n) tag += `${tag ? " · " : ""}${n} 人`;
    } else if (mine) { b.classList.add("mine"); tag = "已选"; }
    b.append(el("span", "tag", tag));
    b.disabled = shown || !playing || state.myPick >= 0 || !state.connected;
    b.setAttribute("aria-pressed", String(mine));
    b.onclick = () => { state.myPick = i; cmd("ans", { i }); };
    return b;
  }));
}

const rank = (s) => s.players.filter((p) => p.inGame && !p.left).sort((a, b) => b.score - a.score || b.right - a.right);

function renderOver(s, rows, isOwner) {
  const box = $("overBox");
  box.hidden = false;
  const top = rows[0]?.score || 0;
  const ol = el("ol", "score-list");
  for (const p of rows) {
    const li = el("li", rows.length > 1 && top > 0 && p.score === top ? "top" : "");
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    li.append(dot, el("span", "nm", p.name + (p.id === state.id ? "（你）" : "")), el("span", "role", `答对 ${p.right}`), el("b", "", String(p.score)));
    ol.append(li);
  }
  const acts = el("div", "over-acts");
  if (isOwner) {
    const again = el("button", "btn primary", "再来一局"); again.type = "button"; again.onclick = () => cmd("start");
    const back = el("button", "btn", "换专题或题数"); back.type = "button"; back.onclick = () => cmd("lobby");
    acts.append(again, back);
  } else acts.append(el("p", "faint", `等房主 ${nameOf(s, state.owner)} 开下一局`));
  box.replaceChildren(ol, acts);
}

function renderSeats(s) {
  const ul = $("seatList");
  const list = s.players.filter((p) => p.inGame || s.phase !== "over");
  ul.hidden = s.phase === "over";
  ul.replaceChildren(...list.map((p) => {
    const li = el("li", "seat");
    li.classList.toggle("me", p.id === state.id);
    li.classList.toggle("done", s.phase === "question" && !!p.answered);
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    li.append(dot, el("span", "nm", p.name));
    let tag = "";
    if (p.left) tag = "离开";
    else if (!p.inGame) tag = "下题加入";
    else if (!p.online) tag = "离线";
    else if (s.phase === "question") tag = p.answered ? "已答" : "思考中";
    else if (s.phase === "reveal") tag = p.ok ? `+${p.gain}` : "×";
    if (tag) li.append(el("span", "tag" + (s.phase === "reveal" && p.ok ? " up" : ""), tag));
    if (p.inGame) li.append(el("span", "score", String(p.score)));
    return li;
  }));
}

function renderReview(s) {
  const wrap = $("reviewWrap");
  wrap.hidden = s.phase !== "over" || !s.history.length;
  if (wrap.hidden) return;
  const marks = state.me.marks || [];
  $("reviewList").replaceChildren(...s.history.map((h, i) => {
    const li = el("li");
    const m = marks[i];
    li.append(el("span", "mk " + (m === 1 ? "y" : m === 0 ? "n" : "s"), m === 1 ? "✓" : m === 0 ? "✗" : "–"));
    li.append(el("span", "rq", `${i + 1}. ${h.q}`));
    li.append(el("span", "ra", `答案：${h.a}。${h.why}`));
    const rl = el("span", "rl");
    const a = el("a", "", `《${h.t}》 ↗`); a.href = articleUrl(h.src); a.target = "_blank"; a.rel = "noopener";
    rl.append(a);
    li.append(rl);
    return li;
  }));
}

function tickClock() {
  const s = state.s;
  const bar = $("timeBar");
  if (!s || !state.deadline || s.phase !== "question") {
    setText("topClock", "");
    bar.classList.add("off");
    return;
  }
  const ms = Math.max(0, state.deadline - performance.now());
  const sec = Math.ceil(ms / 1000);
  setText("topClock", `${sec} 秒`);
  $("topClock").classList.toggle("low", sec <= 5);
  bar.classList.remove("off");
  bar.classList.toggle("low", sec <= 5);
  bar.firstElementChild.style.transform = `scaleX(${Math.min(1, ms / s.answerMs)})`;
}
setInterval(tickClock, 100);

/* ---------- 操作 ---------- */
$("roomStart").addEventListener("click", () => cmd("start"));
function leave() {
  send({ t: "leave" });
  state.joined = false;
  if (ws) { ws.onclose = null; ws.close(); }
  const u = new URL(location.href); u.searchParams.delete("room"); history.replaceState(null, "", u);
  state.code = ""; setupForm(); showForm();
}
$("roomLeave").addEventListener("click", leave);
$("gameLeave").addEventListener("click", () => {
  if (state.s?.phase === "over" || confirm("退出后这一局的分数就不算了，确定退出？")) leave();
});

/* ---------- 邀请 ---------- */
function inviteUrl() {
  const u = new URL("quiz.html", location.href);
  u.search = `?room=${state.code}`;
  return u.href;
}
function inviteText() { return `来玩「博客知识抢答」，大模型、显卡和架构题，比比谁答得又对又快！房间 ${state.code}，点开就能加入：${inviteUrl()}`; }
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
    try { await navigator.share({ title: "博客知识抢答 · 大模型、显卡与架构", text: `房间 ${state.code}，点开就能加入`, url: inviteUrl() }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  copyInvite();
});
$("inviteBtn").textContent = inWeChat ? "发给微信好友" : navigator.share ? "邀请好友" : "复制邀请链接";
if (!inWeChat && !navigator.share) { $("copyBtn").hidden = true; $("copyBtn").parentElement.classList.add("single"); }

// 被邀请且记得昵称：直接加入
if (state.code && state.name) { state.joining = true; busy(true); connect(); }
