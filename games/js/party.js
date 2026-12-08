// 弹弹擂台 · 大屏端
// 大屏运行全部玩法；手机只上报摇杆与按键状态，经房间中继转发到这里。
"use strict";

/* ---------------- 可调参数（改手感只改这里） ---------------- */
const CFG = {
  R0: 400,            // 冰台初始半径（逻辑单位）
  RMIN: 110,          // 冰台最小半径
  PR: 26,             // 玩家半径
  ACC: 1350,          // 摇杆推满时的加速度
  DRAG: 1.35,         // 冰面阻力（越小越滑）
  CHARGE_T: 0.7,      // 蓄满所需秒数
  TAP_T: 0.12,        // 短按判定
  DASH_MIN: 430,      // 轻点冲刺速度
  DASH_MAX: 1000,     // 蓄满冲刺速度
  DASH_CD: 0.8,       // 冲刺冷却
  DASH_ACTIVE: 0.3,   // 冲刺期间质量加成的持续时间
  DASH_MASS: 3,       // 冲刺中的等效质量
  STAR_MASS: 5,       // 带星冲刺的等效质量
  STAR_MULT: 1.3,     // 带星冲刺速度倍数
  REST: 1.1,          // 碰撞弹性（>1 更夸张）
  SOFT_IMPACT: 140,   // 低于这个相对速度算贴身推挤：不弹、不出反馈
  KO_WINDOW: 3.5,     // 掉台前这么多秒内撞过你的人记一次击落
  SHRINK_DELAY: 14,   // 开局多少秒后开始缩台
  SHRINK_TIME: 45,    // 从初始缩到最小的秒数
  STAR_EVERY: 8,      // 星星刷新间隔
  WIN_POINTS: 10,
  ROUND_WIN: 3,
  KO: 1,
};
const COLORS = [
  ["#ff5d73", "红"], ["#3ec7ff", "蓝"], ["#ffd23f", "黄"], ["#7cf29c", "绿"],
  ["#b388ff", "紫"], ["#ff9f43", "橙"], ["#ff7ae0", "粉"], ["#e8eeff", "白"],
];
const MAX_PLAYERS = 8;
const BOT_NAMES = ["冰球", "团子", "滑滑", "弹弹", "咕噜"];

/* ---------------- 基础工具 ---------------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1, m = k - 1; return 1 + c3 * m * m * m + c1 * m * m; };
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } }
function sstore(key, value) { try { if (value === undefined) return sessionStorage.getItem(key); sessionStorage.setItem(key, value); } catch { return null; } }

/* ---------------- 状态 ---------------- */
const players = new Map();   // id -> player
const game = {
  phase: "lobby",            // lobby | countdown | play | roundEnd | champion
  round: 0,
  timer: 0,                  // 当前阶段已过秒数
  roundTime: 0,
  arenaR: CFG.R0,
  star: null,
  starTimer: 0,
  winnerId: null,
  banner: null,              // {text, sub, t, color}
};
const fx = { trauma: 0, hitStop: 0, particles: [], texts: [], rings: [], t: 0, pairs: new Map() };
const settings = {
  bots: store("party.bots") !== "0",
  calm: store("party.calm") === "1" || reducedMotion.matches,
  sound: store("party.sound") !== "0",
};

function makePlayer(id, name, kind) {
  const used = new Set([...players.values()].map((p) => p.colorIndex));
  let colorIndex = 0;
  while (used.has(colorIndex) && colorIndex < COLORS.length - 1) colorIndex++;
  return {
    id, name, kind, colorIndex,
    color: COLORS[colorIndex][0], colorName: COLORS[colorIndex][1],
    online: true, lastInput: performance.now(),
    input: { x: 0, y: 0, b: 0 }, prevB: 0,
    x: 0, y: 0, vx: 0, vy: 0, face: 0,
    inRound: false, alive: false, falling: 0,
    charging: false, charge: 0, cd: 0, dashT: 0, starred: false,
    lastHitBy: null, lastHitAt: -99,
    score: 0, flash: 0, squash: 0, squashAngle: 0, trail: [],
    bot: kind === "bot" ? { think: 0, hold: 0, tx: 0, ty: 0 } : null,
    sentState: "",
  };
}
function humans() { return [...players.values()].filter((p) => p.kind !== "bot"); }
function competitors() { return [...players.values()].filter((p) => p.inRound); }
function aliveOnes() { return [...players.values()].filter((p) => p.inRound && p.alive && !p.falling); }

/* ---------------- 音效（WebAudio 合成，无外部文件） ---------------- */
let audioCtx = null;
function beep({ f = 440, f2 = f, d = 0.12, type = "sine", vol = 0.18, noise = false }) {
  if (!settings.sound) return;
  try {
    audioCtx ||= new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t = audioCtx.currentTime;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    g.connect(audioCtx.destination);
    if (noise) {
      const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * d), audioCtx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
      const src = audioCtx.createBufferSource();
      const filt = audioCtx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = f;
      src.buffer = buf;
      src.connect(filt).connect(g);
      src.start(t);
    } else {
      const o = audioCtx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
      o.connect(g);
      o.start(t);
      o.stop(t + d);
    }
  } catch { /* 浏览器不允许时静默 */ }
}

/* ---------------- 反馈分级（game-feel 的 small/medium/large） ---------------- */
const TIERS = {
  small: { trauma: 0, stop: 0, parts: 4, vib: 0 },
  medium: { trauma: 0.35, stop: 0.05, parts: 10, vib: 30 },
  large: { trauma: 0.75, stop: 0.11, parts: 26, vib: 70 },
};
function feedback(tier, x, y, color, who = []) {
  const T = TIERS[tier];
  fx.trauma = clamp(fx.trauma + T.trauma, 0, 1);
  // 叠加的冲撞只延长到较长的那一次，不累加
  if (T.stop) fx.hitStop = Math.max(fx.hitStop, settings.calm ? T.stop * 0.5 : T.stop);
  for (let i = 0; i < T.parts; i++) {
    const a = rand(0, Math.PI * 2), s = rand(80, 380) * (tier === "large" ? 1.5 : 1);
    spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, i % 3 ? color : "#ffffff", rand(0.3, 0.7), rand(3, 7));
  }
  if (tier !== "small") fx.rings.push({ x, y, r: 10, max: tier === "large" ? 140 : 70, t: 0, d: 0.35, color: "#ffffff" });
  for (const p of who) if (T.vib) toPad(p, { t: "fx", v: [T.vib] });
  if (tier === "large") beep({ f: 140, f2: 50, d: 0.28, type: "triangle", vol: 0.3 });
  else if (tier === "medium") beep({ f: 900, d: 0.09, noise: true, vol: 0.25 });
}
const PARTICLE_MAX = 400;
function spawnParticle(x, y, vx, vy, color, life, size) {
  if (fx.particles.length >= PARTICLE_MAX) fx.particles.shift();
  fx.particles.push({ x, y, vx, vy, color, life, max: life, size });
}
function popText(x, y, text, color, size = 34) {
  fx.texts.push({ x, y, text, color, size, t: 0, d: 1.1, dx: rand(-20, 20) });
}

/* ---------------- 输入：键盘 ---------------- */
const KEYMAPS = {
  k1: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", dash: "Space" },
  k2: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", dash: "Enter" },
};
const keys = new Set();
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, button, a") && ["Space", "Enter"].includes(e.code) && game.phase === "lobby") return;
  const used = Object.values(KEYMAPS).some((m) => Object.values(m).includes(e.code));
  if (used && players.has(keyPlayerFor(e.code))) e.preventDefault();
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
function keyPlayerFor(code) {
  for (const [id, m] of Object.entries(KEYMAPS)) if (Object.values(m).includes(code)) return id;
  return "";
}
function readKeyboard(p) {
  const m = KEYMAPS[p.id];
  let x = (keys.has(m.right) ? 1 : 0) - (keys.has(m.left) ? 1 : 0);
  let y = (keys.has(m.down) ? 1 : 0) - (keys.has(m.up) ? 1 : 0);
  const l = Math.hypot(x, y) || 1;
  p.input.x = x / l; p.input.y = y / l; p.input.b = keys.has(m.dash) ? 1 : 0;
}

/* ---------------- 输入：电脑玩家 ---------------- */
function thinkBot(p, dt) {
  const b = p.bot;
  b.think -= dt;
  const R = game.arenaR;
  if (b.think <= 0) {
    b.think = rand(0.12, 0.25);
    let target = null, best = Infinity;
    for (const o of aliveOnes()) {
      if (o === p) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < best) { best = d; target = o; }
    }
    let tx = 0, ty = 0;
    if (game.star && Math.hypot(game.star.x - p.x, game.star.y - p.y) < best * 0.8) { tx = game.star.x; ty = game.star.y; }
    else if (target) {
      // 绕到对手外侧再往里推，比直冲更容易把人推下去
      const ox = target.x, oy = target.y, ol = Math.hypot(ox, oy) || 1;
      tx = ox - (ox / ol) * 60; ty = oy - (oy / ol) * 60;
      const ahead = (ox - p.x) * p.vx + (oy - p.y) * p.vy;
      if (p.cd <= 0 && !p.charging && best < 260 && ahead >= 0 && Math.random() < 0.5) b.hold = rand(0.08, 0.55);
    }
    b.tx = tx; b.ty = ty;
  }
  let dx = b.tx - p.x, dy = b.ty - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl; dy /= dl;
  const pr = Math.hypot(p.x, p.y);
  if (pr > R - 85) {   // 靠边时先回中间
    const w = clamp((pr - (R - 85)) / 60, 0, 1);
    dx = lerp(dx, -p.x / pr, w); dy = lerp(dy, -p.y / pr, w);
  }
  const l = Math.hypot(dx, dy) || 1;
  p.input.x = dx / l * 0.9; p.input.y = dy / l * 0.9;
  if (b.hold > 0) { b.hold -= dt; p.input.b = b.hold > 0 ? 1 : 0; } else p.input.b = 0;
}

/* ---------------- 回合流程 ---------------- */
function refillBots() {
  for (const p of [...players.values()]) if (p.kind === "bot") players.delete(p.id);
  const want = settings.bots ? Math.max(0, 3 - humans().length) : 0;
  for (let i = 0; i < want; i++) {
    const id = "bot" + i;
    players.set(id, makePlayer(id, BOT_NAMES[i % BOT_NAMES.length], "bot"));
  }
}
function canStart() { return humans().length + (settings.bots ? 3 : 0) >= 2 && humans().length >= 1; }

function startMatch() {
  if (!canStart()) return;
  refillBots();
  for (const p of players.values()) p.score = 0;
  game.round = 0;
  $("lobby").hidden = true;
  $("championView").hidden = true;
  beep({ f: 520, f2: 880, d: 0.18, type: "triangle", vol: 0.2 });
  nextRound();
}
function nextRound() {
  // 已离开的手机玩家在回合之间移除
  for (const p of [...players.values()]) if (p.left) players.delete(p.id);
  game.round++;
  game.phase = "countdown";
  game.timer = 0;
  game.roundTime = 0;
  game.arenaR = CFG.R0;
  game.star = null;
  game.starTimer = CFG.STAR_EVERY * 0.6;
  game.winnerId = null;
  game.banner = null;
  fx.pairs.clear();
  const list = [...players.values()];
  const n = list.length;
  const offset = rand(0, Math.PI * 2);
  list.forEach((p, i) => {
    const a = offset + (i / n) * Math.PI * 2;
    p.x = Math.cos(a) * CFG.R0 * 0.58; p.y = Math.sin(a) * CFG.R0 * 0.58;
    p.vx = p.vy = 0; p.face = a + Math.PI;
    p.inRound = true; p.alive = true; p.falling = 0;
    p.charging = false; p.charge = 0; p.cd = 0; p.dashT = 0; p.starred = false;
    p.lastHitBy = null; p.lastHitAt = -99; p.trail = []; p.prevB = p.input.b;
  });
  updateHud();
  syncPads();
}
function endRound() {
  game.phase = "roundEnd";
  game.timer = 0;
  const alive = aliveOnes();
  const w = alive.length === 1 ? alive[0] : null;
  game.winnerId = w?.id ?? null;
  if (w) {
    w.score += CFG.ROUND_WIN;
    popText(w.x, w.y - 50, "+" + CFG.ROUND_WIN, "#ffd23f", 44);
    game.banner = { text: `${w.name} 守住了擂台`, sub: `+${CFG.ROUND_WIN} 分`, t: 0, color: w.color };
    toPad(w, { t: "fx", v: [40, 60, 40, 60, 120] });
    beep({ f: 660, f2: 1320, d: 0.35, type: "triangle", vol: 0.22 });
  } else {
    game.banner = { text: "同归于尽", sub: "本局没有赢家", t: 0, color: "#ffffff" };
  }
  updateHud(true);
  syncPads();
}
function finishMatch(champ) {
  game.phase = "champion";
  const ranked = [...players.values()].sort((a, b) => b.score - a.score);
  $("championName").textContent = champ.name;
  $("championName").style.color = champ.color;
  const ol = $("finalBoard");
  ol.replaceChildren(...ranked.map((p, i) => {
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
  for (let i = 0; i < 80; i++) spawnParticle(rand(-300, 300), rand(-300, -100), rand(-200, 200), rand(-100, 300), COLORS[i % 8][0], rand(1, 2.2), rand(4, 9));
  beep({ f: 523, f2: 1046, d: 0.6, type: "triangle", vol: 0.25 });
  syncPads();
}
function backToLobby() {
  game.phase = "lobby";
  for (const p of [...players.values()]) {
    if (p.kind === "bot" || p.left) players.delete(p.id);
    else { p.inRound = false; p.score = 0; }
  }
  $("championView").hidden = true;
  $("lobby").hidden = false;
  renderRoster();
  updateHud();
  syncPads();
}

/* ---------------- 模拟 ---------------- */
function stepPlayer(p, dt) {
  if (p.kind === "bot") thinkBot(p, dt);
  else if (p.kind === "key") readKeyboard(p);
  else if (performance.now() - p.lastInput > 3000) { p.input.x = p.input.y = 0; p.input.b = 0; }

  // 摇杆：径向死区并重新映射
  let ix = p.input.x, iy = p.input.y;
  const mag = Math.hypot(ix, iy);
  if (mag < 0.15) { ix = iy = 0; } else { const k = Math.min(1, (mag - 0.15) / 0.85) / mag; ix *= k; iy *= k; }

  // 冲刺按键：边沿触发 + 冷却期间按住会在冷却结束后自动开始蓄力
  const b = p.input.b;
  if (b && !p.charging && p.cd <= 0) { p.charging = true; p.charge = 0; }
  if (p.charging) {
    p.charge += dt;
    if (!b) {
      const held = p.charge;
      const c = held < CFG.TAP_T ? 0 : clamp(held / CFG.CHARGE_T, 0, 1);
      dash(p, c, ix, iy);
      p.charging = false; p.charge = 0;
    }
  }
  p.prevB = b;

  const accScale = p.charging ? 0.35 : 1;
  p.vx += ix * CFG.ACC * accScale * dt;
  p.vy += iy * CFG.ACC * accScale * dt;
  const drag = Math.exp(-CFG.DRAG * dt);
  p.vx *= drag; p.vy *= drag;
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (Math.hypot(ix, iy) > 0.2) p.face = Math.atan2(iy, ix);
  else if (Math.hypot(p.vx, p.vy) > 40) p.face = Math.atan2(p.vy, p.vx);
  p.cd = Math.max(0, p.cd - dt);
  p.dashT = Math.max(0, p.dashT - dt);
  if (p.dashT > 0) { p.trail.push({ x: p.x, y: p.y, life: 0.25 }); if (p.trail.length > 14) p.trail.shift(); }
}
function dash(p, c, ix, iy) {
  let dx = ix, dy = iy;
  if (Math.hypot(dx, dy) < 0.2) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
  const l = Math.hypot(dx, dy) || 1;
  let speed = lerp(CFG.DASH_MIN, CFG.DASH_MAX, c);
  if (p.starred) speed *= CFG.STAR_MULT;
  p.vx = dx / l * speed; p.vy = dy / l * speed;
  p.dashT = CFG.DASH_ACTIVE * (0.7 + c * 0.6);
  p.dashMass = p.starred ? CFG.STAR_MASS : CFG.DASH_MASS;
  p.dashStar = p.starred;
  p.starred = false;
  p.cd = CFG.DASH_CD;
  p.squash = 1; p.squashAngle = Math.atan2(dy, dx);
  for (let i = 0; i < 6 + c * 10; i++) spawnParticle(p.x - dx / l * 20, p.y - dy / l * 20, -dx / l * rand(60, 220) + rand(-60, 60), -dy / l * rand(60, 220) + rand(-60, 60), "#dff3ff", rand(0.2, 0.45), rand(2, 5));
  beep({ f: 300 + c * 300, f2: 900 + c * 600, d: 0.12, type: "sawtooth", vol: 0.05 });
}
function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy), min = CFG.PR * 2;
  if (d >= min || d === 0) return;
  const nx = dx / d, ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vrel >= 0) return;
  const impact = -vrel;
  const ma = a.dashT > 0 ? a.dashMass : 1, mb = b.dashT > 0 ? b.dashMass : 1;
  // 贴身推挤是软接触：几乎不反弹、不出反馈，否则顶在一起时会每秒抖十几次
  const soft = impact < CFG.SOFT_IMPACT;
  const rest = soft ? 0.15 : CFG.REST;
  const j = (-(1 + rest) * vrel) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
  b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
  const now = game.roundTime;
  a.lastHitBy = b.id; a.lastHitAt = now;
  b.lastHitBy = a.id; b.lastHitAt = now;
  if (soft) return;
  // 同一对球短时间内只出一次反馈
  const pairKey = a.id < b.id ? a.id + b.id : b.id + a.id;
  if (now - (fx.pairs.get(pairKey) ?? -1) < 0.15) return;
  fx.pairs.set(pairKey, now);
  a.flash = b.flash = 1;
  a.squash = b.squash = clamp(impact / 700, 0.3, 1);
  a.squashAngle = b.squashAngle = Math.atan2(ny, nx);
  const cx = a.x + nx * CFG.PR, cy = a.y + ny * CFG.PR;
  const starHit = (a.dashT > 0 && a.dashStar) || (b.dashT > 0 && b.dashStar);
  const tier = starHit || impact > 820 ? "large" : impact > 360 ? "medium" : "small";
  feedback(tier, cx, cy, impact > 360 ? "#ffd23f" : "#ffffff", [a, b]);
}
function stepWorld(dt) {
  game.roundTime += dt;
  // 缩台
  const st = game.roundTime - CFG.SHRINK_DELAY;
  if (st > 0) game.arenaR = lerp(CFG.R0, CFG.RMIN, clamp(st / CFG.SHRINK_TIME, 0, 1));
  // 星星
  if (!game.star) {
    game.starTimer -= dt;
    if (game.starTimer <= 0) {
      const a = rand(0, Math.PI * 2), r = rand(0, game.arenaR * 0.35);
      game.star = { x: Math.cos(a) * r, y: Math.sin(a) * r, t: 0 };
      beep({ f: 1200, f2: 1600, d: 0.15, type: "sine", vol: 0.08 });
    }
  } else game.star.t += dt;

  const list = [...players.values()].filter((p) => p.inRound && p.alive);
  for (const p of list) {
    if (p.falling) {
      p.falling += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.falling > 0.6) { p.alive = false; p.falling = 0; }
      continue;
    }
    stepPlayer(p, dt);
  }
  const solid = list.filter((p) => !p.falling && p.alive);
  for (let i = 0; i < solid.length; i++) for (let k = i + 1; k < solid.length; k++) collide(solid[i], solid[k]);
  for (const p of solid) {
    if (game.star && Math.hypot(game.star.x - p.x, game.star.y - p.y) < CFG.PR + 18) {
      p.starred = true;
      game.star = null;
      game.starTimer = CFG.STAR_EVERY;
      popText(p.x, p.y - 46, "★ 蓄满能量", "#ffd23f", 24);
      feedback("small", p.x, p.y, "#ffd23f", []);
      toPad(p, { t: "fx", v: [20, 40, 20] });
      sendState(p, true);
    }
    if (Math.hypot(p.x, p.y) > game.arenaR + CFG.PR * 0.2) knockOut(p);
  }
  if (aliveOnes().length <= 1 && !list.some((p) => p.falling)) endRound();
}
function knockOut(p) {
  p.falling = 0.0001;
  const a = Math.atan2(p.y, p.x);
  const ex = Math.cos(a) * game.arenaR, ey = Math.sin(a) * game.arenaR;
  feedback("large", ex, ey, p.color, []);
  toPad(p, { t: "fx", v: [90, 50, 160] });
  const killer = p.lastHitBy && game.roundTime - p.lastHitAt < CFG.KO_WINDOW ? players.get(p.lastHitBy) : null;
  if (killer && killer !== p && killer.inRound) {
    killer.score += CFG.KO;
    popText(killer.x, killer.y - 50, "+" + CFG.KO, killer.color, 40);
    popText(ex * 0.85, ey * 0.85, `${killer.name} 击落 ${p.name}`, "#ffffff", 22);
    toPad(killer, { t: "fx", v: [30, 30, 30] });
  } else {
    popText(ex * 0.85, ey * 0.85, `${p.name} 滑下去了`, "#ffffff", 22);
  }
  updateHud(true);
  syncPads();
}

/* ---------------- 主循环 ---------------- */
const canvas = $("stage");
const ctx = canvas.getContext("2d");
let view = { w: 0, h: 0, s: 1, cx: 0, cy: 0, dpr: 1 };
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const top = 64;
  view = { w, h, dpr, s: Math.min(w, h - top) / (2 * (CFG.R0 + 70)), cx: w / 2, cy: top + (h - top) / 2 };
}
addEventListener("resize", resize);
resize();

let last = performance.now();
const STEP = 1 / 120;
let acc = 0;
function frame(now) {
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  fx.t += real;
  // 震屏用真实时间衰减，顿帧期间也会回正
  fx.trauma = Math.max(0, fx.trauma - 1.3 * real);
  if (fx.hitStop > 0) fx.hitStop = Math.max(0, fx.hitStop - real);
  else tick(real);
  draw();
  requestAnimationFrame(frame);
}
function tick(dt) {
  game.timer += dt;
  if (game.phase === "countdown") {
    const n = 3 - Math.floor(game.timer);
    if (n !== game.lastCount && n > 0) { game.lastCount = n; beep({ f: 440, d: 0.1, type: "square", vol: 0.07 }); }
    if (game.timer >= 3) { game.phase = "play"; game.timer = 0; game.lastCount = 0; beep({ f: 880, d: 0.2, type: "square", vol: 0.09 }); syncPads(); }
  } else if (game.phase === "play") {
    acc += dt;
    while (acc >= STEP && game.phase === "play") { stepWorld(STEP); acc -= STEP; }
  } else if (game.phase === "roundEnd") {
    for (const p of aliveOnes()) { p.vx *= 0.9; p.vy *= 0.9; p.x += p.vx * dt; p.y += p.vy * dt; }
    if (game.timer > 2.8) {
      const champ = [...players.values()].filter((p) => p.score >= CFG.WIN_POINTS).sort((a, b) => b.score - a.score)[0];
      if (champ) finishMatch(champ); else nextRound();
    }
  }
  for (const p of players.values()) {
    p.flash = Math.max(0, p.flash - dt * 6);
    p.squash = Math.max(0, p.squash - dt * 5);
    for (const t of p.trail) t.life -= dt;
    p.trail = p.trail.filter((t) => t.life > 0);
  }
  for (const q of fx.particles) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94; }
  fx.particles = fx.particles.filter((q) => q.life > 0);
  for (const t of fx.texts) t.t += dt;
  fx.texts = fx.texts.filter((t) => t.t < t.d);
  for (const r of fx.rings) r.t += dt;
  fx.rings = fx.rings.filter((r) => r.t < r.d);
  if (game.banner) game.banner.t += dt;
  // 手机端的蓄力显示和冷却要跟着更新
  for (const p of players.values()) if (p.kind === "pad") sendState(p);
}

/* ---------------- 绘制 ---------------- */
function draw() {
  const { w, h, s, cx, cy, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // 背景网格
  ctx.save();
  ctx.strokeStyle = "#ffffff0a";
  ctx.lineWidth = 1;
  for (let x = (cx % 48); x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = (cy % 48); y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.restore();

  const shakeAmt = settings.calm ? 0 : fx.trauma * fx.trauma;
  const ox = 14 * shakeAmt * Math.sin(fx.t * 51), oy = 10 * shakeAmt * Math.sin(fx.t * 69 + 1);
  const rot = 0.03 * shakeAmt * Math.sin(fx.t * 33);
  ctx.save();
  ctx.translate(cx + ox, cy + oy);
  ctx.rotate(rot);
  ctx.scale(s, s);

  drawArena();
  if (game.star) drawStar(game.star);
  const list = [...players.values()].filter((p) => p.inRound && p.alive && game.phase !== "lobby");
  for (const p of list) drawShadow(p);
  for (const p of list) drawPlayer(p);
  for (const r of fx.rings) {
    const k = r.t / r.d;
    ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r, r.max, 1 - (1 - k) ** 3), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const q of fx.particles) {
    ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    ctx.fillStyle = q.color;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const t of fx.texts) {
    const k = t.t / t.d;
    const pop = k < 0.2 ? easeOutBack(k / 0.2) : 1;
    ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    ctx.font = `800 ${t.size * pop}px "PingFang SC", sans-serif`;
    ctx.lineWidth = 6; ctx.strokeStyle = "#000a";
    ctx.strokeText(t.text, t.x + t.dx * k, t.y - 60 * k);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x + t.dx * k, t.y - 60 * k);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawCenterText();
}
function drawArena() {
  const R = game.arenaR;
  // 原始边界（缩台后留下的危险区）
  if (R < CFG.R0 - 1) {
    ctx.strokeStyle = "#ff5d7355"; ctx.setLineDash([10, 14]); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, CFG.R0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  // 冰台侧面
  ctx.fillStyle = "#24407a";
  ctx.beginPath(); ctx.ellipse(0, 22, R, R, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.1, 0, 0, R);
  g.addColorStop(0, "#f4fbff"); g.addColorStop(0.55, "#bfe0ff"); g.addColorStop(1, "#7fb0ea");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  // 冰面纹理
  ctx.strokeStyle = "#ffffff70"; ctx.lineWidth = 2;
  for (const k of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(0, 0, R * k, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = "#ffffff55"; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2);
    ctx.lineTo(Math.cos(a + 0.12) * R * 0.5, Math.sin(a + 0.12) * R * 0.5); ctx.stroke();
  }
  // 边缘：即将缩台时闪红提醒
  const warn = game.phase === "play" && game.roundTime > CFG.SHRINK_DELAY - 2.5;
  const pulse = warn ? 0.5 + 0.5 * Math.sin(fx.t * 10) : 0;
  ctx.lineWidth = 10;
  ctx.strokeStyle = warn ? `rgba(255,93,115,${0.55 + 0.45 * pulse})` : "#ffffffcc";
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
}
function drawStar(st) {
  const bob = Math.sin(st.t * 4) * 5;
  const sc = Math.min(1, easeOutBack(Math.min(1, st.t / 0.4)));
  ctx.save();
  ctx.translate(st.x, st.y + bob);
  ctx.scale(sc, sc);
  ctx.rotate(st.t * 1.5);
  ctx.shadowColor = "#ffd23f"; ctx.shadowBlur = 24;
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 9 : 22, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawShadow(p) {
  const k = p.falling ? 1 - p.falling / 0.6 : 1;
  ctx.fillStyle = `rgba(10,20,50,${0.25 * k})`;
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 10, CFG.PR * k, CFG.PR * 0.7 * k, 0, 0, Math.PI * 2); ctx.fill();
}
function drawPlayer(p) {
  const fall = p.falling ? p.falling / 0.6 : 0;
  const size = CFG.PR * (1 - fall * 0.7);
  for (const t of p.trail) {
    ctx.globalAlpha = (t.life / 0.25) * 0.35;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(t.x, t.y, size * 0.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1 - fall * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + fall * 30);
  // 蓄力光圈
  if (p.charging) {
    const c = clamp(p.charge / CFG.CHARGE_T, 0, 1);
    ctx.strokeStyle = c >= 1 ? "#ffd23f" : "#ffffff";
    ctx.lineWidth = 4 + c * 4;
    ctx.beginPath(); ctx.arc(0, 0, size + 10, -Math.PI / 2, -Math.PI / 2 + c * Math.PI * 2); ctx.stroke();
  }
  if (p.starred) {
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -fx.t * 40;
    ctx.beginPath(); ctx.arc(0, 0, size + 18, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  // 挤压拉伸：沿受力方向压扁，面积大致不变
  ctx.save();
  ctx.rotate(p.squashAngle);
  const sq = p.squash * 0.28;
  const chargeSq = p.charging ? clamp(p.charge / CFG.CHARGE_T, 0, 1) * 0.12 : 0;
  ctx.scale(1 - sq + chargeSq, 1 + sq - chargeSq);
  ctx.rotate(-p.squashAngle);
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#00000026";
  ctx.beginPath(); ctx.arc(0, 0, size, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  if (p.flash > 0 && !settings.calm) {
    ctx.globalAlpha = p.flash * 0.85;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1 - fall * 0.8;
  }
  // 眼睛看向移动方向
  const ex = Math.cos(p.face), ey = Math.sin(p.face);
  for (const side of [-1, 1]) {
    const bx = ex * size * 0.35 - ey * side * size * 0.32, by = ey * size * 0.35 + ex * side * size * 0.32;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(bx, by - 2, size * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#121530";
    const dead = p.falling;
    if (dead) { ctx.font = `800 ${size * 0.4}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("×", bx, by - 2); }
    else { ctx.beginPath(); ctx.arc(bx + ex * size * 0.1, by - 2 + ey * size * 0.1, size * 0.12, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
  // 名字
  if (!p.falling) {
    ctx.font = '700 17px "PingFang SC", sans-serif';
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    const label = p.name + (p.kind === "pad" && !p.online ? "（掉线）" : "");
    ctx.lineWidth = 4; ctx.strokeStyle = "#0b1026cc";
    ctx.strokeText(label, 0, -size - 14);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, 0, -size - 14);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
function drawCenterText() {
  const { w, h, cy } = view;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (game.phase === "countdown") {
    const n = 3 - Math.floor(game.timer);
    const k = game.timer % 1;
    const sc = easeOutBack(Math.min(1, k / 0.35));
    ctx.save();
    ctx.translate(w / 2, cy);
    ctx.scale(sc, sc);
    ctx.font = '900 140px ui-monospace, monospace';
    ctx.lineWidth = 12; ctx.strokeStyle = "#0b1026";
    ctx.strokeText(String(n), 0, 0);
    ctx.fillStyle = "#ffd23f"; ctx.fillText(String(n), 0, 0);
    ctx.restore();
    ctx.font = '700 22px "PingFang SC", sans-serif';
    ctx.fillStyle = "#ffffff"; ctx.fillText(`第 ${game.round} 局`, w / 2, cy + 110);
  } else if (game.phase === "play" && game.timer < 0.7) {
    ctx.globalAlpha = 1 - game.timer / 0.7;
    ctx.font = '900 110px "PingFang SC", sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = "#0b1026"; ctx.strokeText("撞！", w / 2, cy);
    ctx.fillStyle = "#ff5d73"; ctx.fillText("撞！", w / 2, cy);
    ctx.globalAlpha = 1;
  }
  if (game.phase === "play" && game.roundTime > CFG.SHRINK_DELAY - 2.5 && game.roundTime < CFG.SHRINK_DELAY + 1.5) {
    ctx.font = '800 26px "PingFang SC", sans-serif';
    ctx.fillStyle = "#ff8a9b";
    ctx.fillText("冰台开始缩小", w / 2, h - 40);
  }
  if (game.banner && game.phase === "roundEnd") {
    const k = Math.min(1, game.banner.t / 0.4);
    ctx.save();
    ctx.translate(w / 2, cy - 30);
    ctx.scale(easeOutBack(k), easeOutBack(k));
    ctx.font = '900 64px "PingFang SC", sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = "#0b1026";
    ctx.strokeText(game.banner.text, 0, 0);
    ctx.fillStyle = game.banner.color; ctx.fillText(game.banner.text, 0, 0);
    ctx.font = '700 26px "PingFang SC", sans-serif';
    ctx.lineWidth = 6; ctx.strokeText(game.banner.sub, 0, 58);
    ctx.fillStyle = "#ffffff"; ctx.fillText(game.banner.sub, 0, 58);
    ctx.restore();
  }
}

/* ---------------- HUD 与大厅 ---------------- */
function updateHud(bump) {
  const inGame = game.phase !== "lobby";
  $("roundTag").hidden = !inGame;
  $("roundTag").textContent = `第 ${game.round} 局 · 先到 ${CFG.WIN_POINTS} 分`;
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
    : !ok ? "至少 2 人，或勾选「人少时补电脑玩家」"
    : list.length < 3 && settings.bots ? `将补 ${3 - list.length} 名电脑玩家；手机上也能点开始` : "手机上也能点开始";
}
function toggleKeyPlayer(id) {
  if (players.has(id)) players.delete(id);
  else if (humans().length < MAX_PLAYERS) players.set(id, makePlayer(id, id === "k1" ? "键盘 1P" : "键盘 2P", "key"));
  renderRoster();
}
$("keyP1").addEventListener("click", () => toggleKeyPlayer("k1"));
$("keyP2").addEventListener("click", () => toggleKeyPlayer("k2"));
$("startBtn").addEventListener("click", startMatch);
$("againBtn").addEventListener("click", startMatch);
$("lobbyBtn").addEventListener("click", backToLobby);
$("toLobby").addEventListener("click", backToLobby);
for (const key of ["bots", "calm", "sound"]) {
  const el = $(key);
  el.checked = settings[key];
  el.addEventListener("change", () => { settings[key] = el.checked; store("party." + key, el.checked ? "1" : "0"); renderRoster(); });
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
      if (!p && humans().length < MAX_PLAYERS) { p = makePlayer(info.id, info.name, "pad"); players.set(info.id, p); }
      if (p) p.online = info.online;
    }
    renderRoster();
    updateHud();
    syncPads(true);
  } else if (m.t === "join") {
    let p = players.get(m.id);
    if (!p) {
      if (humans().length >= MAX_PLAYERS) { sendNet({ t: "kick", id: m.id }); return; }
      p = makePlayer(m.id, m.name, "pad");
      players.set(m.id, p);
      beep({ f: 700, f2: 1100, d: 0.12, type: "triangle", vol: 0.12 });
    } else { p.name = m.name; p.left = false; }
    p.online = true;
    p.lastInput = performance.now();
    renderRoster();
    updateHud();
    sendState(p, true);
  } else if (m.t === "in") {
    const p = players.get(m.id);
    if (!p) return;
    p.input.x = clamp(m.x / 100, -1, 1); p.input.y = clamp(m.y / 100, -1, 1); p.input.b = m.b ? 1 : 0;
    p.lastInput = performance.now();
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
  else status = p.alive && !p.falling ? "play" : "out";
  return {
    t: "st", status, round: game.round, name: p.name, color: p.color, colorName: p.colorName,
    score: p.score, rank: ranked.indexOf(p) + 1, total: ranked.length,
    cd: p.cd > 0 ? 1 : 0, starred: p.starred ? 1 : 0,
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
connect();
// 中继丢消息时手机也能在 1 秒内回到正确画面
setInterval(() => syncPads(true), 1000);
requestAnimationFrame(frame);
// 方便自动化检查读取当前状态
window.__party = { game, players, CFG, fx, startMatch, toggleKeyPlayer };
