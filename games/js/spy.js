// 词语卧底 · 手机页面
// 玩法全部在服务器（games-server/spy-core.mjs）：页面只显示公共状态和自己的词，
// 别人的词在结束前不会出现在本机收到的任何消息里。
"use strict";

const $ = (id) => document.getElementById(id);
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
const COLORS = ["#ffd23f", "#3ec7ff", "#ff5d73", "#7cf29c", "#b78cff", "#ff9f43", "#5ef0e0", "#ff8ad8"];
const ERR = {
  "own-word": "描述里不能直接出现你的词，换个说法",
  few: "至少 3 人在线才能开始",
  owner: "只有房主能操作",
  turn: "还没轮到你",
  target: "这位玩家已经出局了",
  out: "你已经出局，这一局只能看",
  phase: "这一步已经过去了",
};

const params = new URLSearchParams(location.search);
const state = {
  code: (params.get("room") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4),
  name: store("party.pad.name") || "",
  token: store("party.pad.token") || "",
  id: "", joined: false, joining: false, creating: false, connected: false,
  s: null, me: { word: "" }, owner: "",
  deadline: 0, wordShown: false, gameNo: -1, myVote: null, error: "",
};
let ws = null, tries = 0, retryTimer = 0;

/* ---------- 首页 ---------- */
function setupForm() {
  $("nameInput").value = state.name;
  const invited = !!state.code;
  $("formTitle").textContent = invited ? `加入房间 ${state.code}` : "谁是卧底";
  if (invited) $("formLead").textContent = "好友邀你玩词语卧底：起个昵称就能加入。每人手机上一个词，描述、投票，找出拿到不同词的卧底。";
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
    if (state.creating && !state.joined) ws.send(JSON.stringify({ t: "create", kind: "spy", name: state.name, token: state.token }));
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
    if (m.kind !== "spy") { store("party.pad.token", m.token); location.replace(`${{ draw: "draw", quiz: "quiz" }[m.kind] || "pad"}.html?room=${m.code}`); return; }
    state.joined = true; state.joining = false; state.creating = false;
    state.id = m.id; state.code = m.code;
    state.token = m.token; store("party.pad.token", m.token);
    RoomShare.set(state.code, inviteUrl(), "词语卧底");
    // 地址里只放房间码，不放座位令牌：微信右上角转发出去的就是这个地址
    const u = new URL(location.href);
    u.searchParams.set("room", m.code);
    history.replaceState(null, "", u);
    document.title = `词语卧底 · 房间 ${m.code}`;
    $("joinForm").hidden = true;
    busy(false);
    render();
  } else if (m.t === "spy") {
    const prev = state.s;
    state.s = m.s; state.me = m.me || { word: "" }; state.owner = m.owner;
    state.deadline = m.s.left ? performance.now() + m.s.left : 0;
    if (m.s.games !== state.gameNo && m.s.phase !== "lobby") { state.gameNo = m.s.games; state.wordShown = false; }
    if (m.s.phase !== "vote") state.myVote = null;
    if (prev && prev.phase !== m.s.phase) { state.error = ""; buzz(m.s); }
    if (m.s.phase === "speak" && m.s.speaker === state.id && prev?.speaker !== state.id) vibrate([60, 40, 60]);
    render();
  } else if (m.t === "spy-err") {
    state.error = ERR[m.reason] || "操作没有成功，请再试一次";
    if (m.c === "vote") state.myVote = null;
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
  if (s.phase === "vote") vibrate([30]);
  if (s.phase === "reveal" && s.result?.out === state.id) vibrate([90, 50, 160]);
}
function showForm() {
  $("joinForm").hidden = false;
  for (const id of ["roomView", "gameView", "wxGuide"]) $(id).hidden = true;
  document.title = "词语卧底 · 手机联机";
  busy(false);
}

/* ---------- 界面 ---------- */
const colorOf = (s, id) => COLORS[Math.max(0, s.players.findIndex((p) => p.id === id)) % COLORS.length];
const nameOf = (s, id) => s.players.find((p) => p.id === id)?.name || "已离开";
function setText(id, text) { const el = $(id); if (el.textContent !== text) el.textContent = text; }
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
  const online = s.players.filter((p) => p.online);
  setText("roomCount", String(s.players.length));
  const list = $("roomRoster");
  list.replaceChildren(...s.players.map((p) => {
    const li = el("li");
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    const tags = [p.id === state.id ? "你" : "", p.id === state.owner ? "房主" : "", p.online ? "" : "离线", p.score ? `${p.score} 分` : ""].filter(Boolean).join(" · ");
    li.append(dot, el("span", "nm", p.name), el("span", "kind", tags));
    return li;
  }));
  if (s.players.length < 3) list.append(el("li", "empty", `还差 ${3 - s.players.length} 人才能开始`));
  const cats = $("catTiles");
  cats.replaceChildren(...s.cats.map((c) => {
    const b = el("button", "cat", c.name);
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(s.cat === c.key));
    b.disabled = !isOwner;
    b.onclick = () => cmd("cat", { cat: c.key });
    return b;
  }));
  $("roomStart").hidden = !isOwner;
  $("roomStart").disabled = !s.canStart || !state.connected;
  setText("roomStartHint", state.error || (isOwner ? (s.canStart ? `${online.length} 人在线，${online.length >= 7 ? 2 : 1} 个卧底` : `至少 ${s.minPlayers} 人在线才能开始`) : "房主选好词库后开始"));
}

function renderGame(s) {
  const meP = s.players.find((p) => p.id === state.id);
  const playing = !!meP?.inGame;
  const isOwner = state.owner === state.id;
  setText("topRound", s.phase === "over" ? `第 ${s.games} 局结束` : `第 ${s.round} 轮 · 共 ${s.maxRounds} 轮`);
  setText("topNet", state.connected ? `房间 ${state.code}` : "连接中断，正在重连…");
  $("topNet").classList.toggle("bad", !state.connected);
  tickClock();

  // 自己的词：默认遮住，点一下看，身边有人时不怕被瞄到
  const card = $("wordCard");
  card.hidden = !playing && s.phase !== "over";
  const word = s.phase === "over" && meP?.word ? meP.word : state.me.word;
  card.classList.toggle("shown", state.wordShown || s.phase === "over");
  card.setAttribute("aria-pressed", String(state.wordShown));
  setText("wordText", state.wordShown || s.phase === "over" ? word : "••••");
  setText("wordHint", s.phase === "over" ? "" : state.wordShown ? "点一下遮住" : "点一下查看，别让旁边的人看到");

  // 当前阶段
  $("sayForm").hidden = true; $("voteBox").hidden = true; $("overBox").hidden = true;
  let title = "", text = "";
  if (!playing && s.phase !== "over") {
    title = "这一局已经开始";
    text = "你在观战，下一局自动加入。可以看大家的描述和投票。";
  } else if (s.phase === "speak") {
    if (s.speaker === state.id) {
      title = "轮到你描述了";
      text = "一句话描述你的词，别直接说出来。身边的人在一起玩，也可以口头说完再点下面的按钮。";
      $("sayForm").hidden = false;
      if (document.activeElement !== $("sayInput") && !$("sayInput").value) setTimeout(() => $("sayInput").focus({ preventScroll: true }), 0);
    } else {
      title = `${nameOf(s, s.speaker)} 正在描述`;
      text = meP?.alive ? "认真听，想想谁的词和你不一样。" : "你已经出局了，可以继续看。";
    }
  } else if (s.phase === "vote") {
    renderVote(s, meP);
    const done = s.players.filter((p) => p.alive && p.voted).length, all = s.players.filter((p) => p.alive).length;
    title = meP?.alive ? (state.myVote !== null || meP.voted ? "已投票" : "投出你怀疑的卧底") : "大家正在投票";
    text = `已投 ${done}/${all}，全部投完或时间到就公布`;
  } else if (s.phase === "reveal") {
    const r = s.result;
    if (r?.out) {
      title = `${nameOf(s, r.out)} 出局`;
      text = r.spy ? "身份是卧底！" : "身份是平民。";
    } else {
      title = r?.tie?.length ? "平票，没人出局" : "没人投票，没人出局";
      text = r?.tie?.length ? `${r.tie.map((id) => nameOf(s, id)).join("、")} 票数一样` : "";
    }
    text += votesLine(s, r);
  } else if (s.phase === "over") {
    title = s.winner === "civ" ? "平民赢了" : "卧底赢了";
    const spies = s.players.filter((p) => p.role === "spy").map((p) => p.name).join("、");
    text = `平民的词「${s.words.civ}」，卧底的词「${s.words.spy}」。卧底是 ${spies}。`;
    renderOver(s, isOwner);
  }
  setText("panelTitle", title);
  setText("panelText", text);
  $("panel").dataset.phase = s.phase;
  $("panel").classList.toggle("mine", s.phase === "speak" && s.speaker === state.id);
  setText("panelError", state.error);

  renderSeats(s);
  renderSays(s);
}

function votesLine(s, r) {
  if (!r?.votes) return "";
  const got = new Map();
  for (const [v, t] of Object.entries(r.votes)) if (t) got.set(t, [...(got.get(t) || []), nameOf(s, v)]);
  return got.size ? "\n" + [...got].map(([t, vs]) => `${nameOf(s, t)} ${vs.length} 票（${vs.join("、")}）`).join("；") : "";
}

function renderVote(s, meP) {
  const box = $("voteBox");
  if (!meP?.alive) return;
  box.hidden = false;
  const voted = state.myVote !== null || meP.voted;
  const opts = s.players.filter((p) => p.alive && p.id !== state.id);
  box.replaceChildren(...opts.map((p) => {
    const b = el("button", "vote-btn");
    b.type = "button";
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    b.append(dot, el("span", "nm", p.name));
    if (state.myVote === p.id) { b.classList.add("on"); b.append(el("span", "tag", "你投了")); }
    b.disabled = voted;
    b.onclick = () => { state.myVote = p.id; cmd("vote", { target: p.id }); };
    return b;
  }), (() => {
    const b = el("button", "btn ghost sm", state.myVote === "" ? "已弃权" : "弃权");
    b.type = "button"; b.disabled = voted;
    b.onclick = () => { state.myVote = ""; cmd("vote", { target: "" }); };
    return b;
  })());
}

function renderOver(s, isOwner) {
  const box = $("overBox");
  box.hidden = false;
  const rows = [...s.players].filter((p) => p.inGame || p.score).sort((a, b) => b.score - a.score);
  const ol = el("ol", "score-list");
  for (const p of rows) {
    const li = el("li", p.role === "spy" ? "spy" : "");
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    li.append(dot, el("span", "nm", p.name), el("span", "role", p.role === "spy" ? `卧底 · ${p.word}` : p.role === "civ" ? `平民 · ${p.word}` : "观战"), el("b", "", String(p.score)));
    ol.append(li);
  }
  const note = el("p", "faint", "平民赢每位平民 +1 分，卧底赢每位卧底 +3 分，分数在这个房间里累计。");
  const acts = el("div", "over-acts");
  if (isOwner) {
    const again = el("button", "btn primary", "再来一局"); again.type = "button"; again.onclick = () => cmd("start");
    const back = el("button", "btn", "回大厅换词库"); back.type = "button"; back.onclick = () => cmd("lobby");
    acts.append(again, back);
  } else acts.append(el("p", "faint", `等房主 ${nameOf(s, state.owner)} 开下一局`));
  box.replaceChildren(ol, note, acts);
}

function renderSeats(s) {
  const ul = $("seatList");
  ul.replaceChildren(...s.players.filter((p) => p.inGame).map((p) => {
    const li = el("li", "seat");
    li.classList.toggle("out", !p.alive);
    li.classList.toggle("now", s.phase === "speak" && s.speaker === p.id);
    li.classList.toggle("me", p.id === state.id);
    const dot = el("span", "dot"); dot.style.background = colorOf(s, p.id);
    li.append(dot, el("span", "nm", p.name));
    let tag = "";
    if (p.left) tag = "离开";
    else if (p.role) tag = p.role === "spy" ? "卧底" : "平民";
    else if (!p.online) tag = "离线";
    else if (s.phase === "vote" && p.alive) tag = p.voted ? "已投" : "思考中";
    else if (s.phase === "speak" && s.speaker === p.id) tag = "描述中";
    if (tag) li.append(el("span", "tag" + (p.role === "spy" ? " spy" : ""), tag));
    return li;
  }));
}

function renderSays(s) {
  const ol = $("sayList");
  const rounds = [...new Set(s.says.map((x) => x.r))].sort((a, b) => b - a);
  const items = [];
  for (const r of rounds) {
    items.push(el("li", "round-sep", `第 ${r} 轮`));
    for (const x of s.says.filter((y) => y.r === r)) {
      const li = el("li", "say");
      const dot = el("span", "dot"); dot.style.background = colorOf(s, x.id);
      const body = el("span", "txt", x.text || (x.skip ? "没来得及描述" : "口头描述了"));
      if (!x.text) body.classList.add("faint");
      li.append(dot, el("b", "", nameOf(s, x.id)), body);
      items.push(li);
    }
  }
  if (!items.length) items.push(el("li", "empty", "第一位玩家描述后会出现在这里"));
  ol.replaceChildren(...items);
}

function tickClock() {
  const s = state.s;
  if (!s || !state.deadline || !["speak", "vote"].includes(s.phase)) return setText("topClock", "");
  const sec = Math.max(0, Math.ceil((state.deadline - performance.now()) / 1000));
  setText("topClock", `${sec} 秒`);
  $("topClock").classList.toggle("low", sec <= 10);
}
setInterval(tickClock, 250);

/* ---------- 操作 ---------- */
$("wordCard").addEventListener("click", () => { state.wordShown = !state.wordShown; render(); });
$("sayForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("sayInput").value.trim();
  if (!text) { state.error = "写一句描述，或点「我已经口头说过了」"; return render(); }
  cmd("say", { text });
  $("sayInput").value = "";
});
$("saidBtn").addEventListener("click", () => { cmd("say", { text: "" }); $("sayInput").value = ""; });
$("roomStart").addEventListener("click", () => cmd("start"));
function leave() {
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
  const u = new URL("spy.html", location.href);
  u.search = `?room=${state.code}`;
  return u.href;
}
function inviteText() { return `来玩「词语卧底」，看看谁拿到了不一样的词！房间 ${state.code}，点开就能加入：${inviteUrl()}`; }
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
    try { await navigator.share({ title: "词语卧底 · 谁拿到了不一样的词", text: `房间 ${state.code}，点开就能加入`, url: inviteUrl() }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }
  copyInvite();
});
$("inviteBtn").textContent = inWeChat ? "发给微信好友" : navigator.share ? "邀请好友" : "复制邀请链接";
if (!inWeChat && !navigator.share) { $("copyBtn").hidden = true; $("copyBtn").parentElement.classList.add("single"); }

// 被邀请且记得昵称：直接加入
if (state.code && state.name) { state.joining = true; busy(true); connect(); }
