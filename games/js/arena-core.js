// 弹弹擂台 · 模拟核心
// 不依赖 DOM：大屏页面在浏览器里本地运行它，手机房间由服务器运行同一份文件。
// 只负责规则与物理，所有画面和声音反馈通过 update() 返回的事件交给渲染层。
(function (root) {
  "use strict";

  const DEFAULTS = {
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
    COMBO_WINDOW: 4,    // 同一人连续击落的判定窗口
    SHRINK_DELAY: 14,   // 开局多少秒后开始缩台
    SHRINK_TIME: 45,    // 从初始缩到最小的秒数
    STAR_EVERY: 8,      // 星星刷新间隔
    WIN_POINTS: 10,
    ROUND_WIN: 3,
    KO: 1,
    COUNTDOWN: 3,
    ROUND_END_T: 2.8,
    INPUT_STALE: 3,     // 手机这么久没有上报就当松手
    // 抓地：只管自己用摇杆推出来的运动；被重撞、刚冲撞完的一小段时间不管，撞飞效果不变
    STICK_CURVE: 1.4,   // 摇杆曲线：小幅度更细，推满不变
    RUN_MAX: 440,       // 摇杆推满能跑到的最高速度（以前没有上限，推 1 秒就到 740）
    TURN_BOOST: 1.8,    // 推向和滑行方向相反时加速度放大，掉头更快
    GRIP_IDLE: 3,       // 松开摇杆时的额外刹车：轻推一下滑 70 左右就停（以前滑 240、3 秒才停）
    GRIP_SIDE: 3,       // 推着摇杆时，偏离推杆方向的速度分量额外衰减，转向更跟手
    HIT_SLIDE: 2,       // 被重撞后这么久不刹车
    DASH_SLIDE: 0.45,   // 冲撞结束后这么久不刹车
    BOT_DASH_RANGE: 260, // 电脑玩家离对手多近开始找机会冲撞
    BOT_DASH_P: 0.5,     // 每次思考时冲撞的概率
    // 烫手山芋模式
    FUSE_MIN: 4,        // 引信秒数范围；场上人越少引信越短
    FUSE_MAX: 7,
    RESPAWN_T: 1.5,     // 被撞下台后多久从台中间落回来（这个模式只有炸弹能淘汰人）
    PASS_BACK: 0.6,     // 刚传出去的人这么久内接不回来，避免两人贴着来回传
    PASS_LOCK: 0.35,    // 任何一次传递后这么久内谁都传不出去，避免几个人挤在一起时连环传
    BOMB_ACC: 1.18,     // 拿炸弹的人加速，追得上别人
    BLAST_R: 170,       // 爆炸波及半径
    BLAST_V: 820,       // 爆炸把旁人震开的速度
    REARM_T: 1.0,       // 炸完隔多久把新炸弹交给下一个人
    PASS_PTS: 1,        // 把炸弹最后塞给爆炸者的人得分
    POTATO_WIN: 8,      // 这个模式先到 8 分夺冠
    POTATO_REST: 0.55,  // 这个模式碰撞没那么弹：主要靠炸弹淘汰，不是靠撞
    POTATO_DASH: 0.75,  // 冲刺速度倍数
  };
  const MODES = ["sumo", "potato"];
  const COLORS = [
    ["#ff5d73", "红"], ["#3ec7ff", "蓝"], ["#ffd23f", "黄"], ["#7cf29c", "绿"],
    ["#b388ff", "紫"], ["#ff9f43", "橙"], ["#ff7ae0", "粉"], ["#e8eeff", "白"],
  ];
  const BOT_NAMES = ["冰球", "团子", "滑滑", "弹弹", "咕噜"];
  const MAX_PLAYERS = 8;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function createArena(options) {
    const cfg = Object.assign({}, DEFAULTS, options && options.cfg);
    const rnd = (options && options.random) || Math.random;
    const rand = (a, b) => a + rnd() * (b - a);
    const players = new Map();
    const A = {
      cfg, players, COLORS,
      phase: "lobby", round: 0, timer: 0, roundTime: 0, clock: 0,
      R: cfg.R0, star: null, starTimer: 0, winnerId: null, championId: null,
      lastCount: 0, bots: true, mode: "sumo", bomb: null,
    };
    let events = [];
    let acc = 0;
    const emit = (e) => events.push(e);
    const pairs = new Map();

    A.humans = () => [...players.values()].filter((p) => p.kind !== "bot");
    A.inRound = () => [...players.values()].filter((p) => p.inRound);
    A.alive = () => [...players.values()].filter((p) => p.inRound && p.alive && !p.falling);
    // 电脑玩家只在一个人玩时补上陪练；两个人以上就是真人对战，不再塞电脑玩家
    A.botsWanted = () => (A.bots && A.humans().length === 1 ? 2 : 0);
    A.canStart = () => A.humans().length >= 2 || A.botsWanted() > 0;
    A.ranked = () => [...players.values()].filter((p) => p.inRound || A.phase === "lobby")
      .sort((a, b) => b.score - a.score);

    A.addPlayer = function (id, name, kind) {
      if (players.has(id)) return players.get(id);
      if (kind !== "bot" && A.humans().length >= MAX_PLAYERS) return null;
      const used = new Set([...players.values()].map((p) => p.colorIndex));
      let colorIndex = 0;
      while (used.has(colorIndex) && colorIndex < COLORS.length - 1) colorIndex++;
      const p = {
        id, name, kind, colorIndex, color: COLORS[colorIndex][0], colorName: COLORS[colorIndex][1],
        online: true, left: false, lastInputAt: A.clock,
        input: { x: 0, y: 0, b: 0 },
        x: 0, y: 0, vx: 0, vy: 0, face: 0,
        inRound: false, alive: false, falling: 0,
        charging: false, charge: 0, cd: 0, dashT: 0, dashMass: 1, dashStar: false, starred: false,
        lastHitBy: null, lastHitAt: -99, hardHitAt: -99, dashEndAt: -99, lastKoAt: -99, combo: 0, score: 0,
        bot: kind === "bot" ? { think: 0, hold: 0, tx: 0, ty: 0 } : null,
      };
      players.set(id, p);
      return p;
    };
    A.removePlayer = (id) => players.delete(id);
    A.winPoints = () => (A.mode === "potato" ? cfg.POTATO_WIN : cfg.WIN_POINTS);
    A.setMode = (m) => { if (A.phase === "lobby" && MODES.includes(m)) A.mode = m; };
    A.setInput = function (id, x, y, b) {
      const p = players.get(id);
      if (!p) return;
      p.input.x = clamp(Number(x) || 0, -1, 1);
      p.input.y = clamp(Number(y) || 0, -1, 1);
      p.input.b = b ? 1 : 0;
      p.lastInputAt = A.clock;
    };

    function refillBots() {
      for (const p of [...players.values()]) if (p.kind === "bot") players.delete(p.id);
      const want = A.botsWanted();
      for (let i = 0; i < want; i++) A.addPlayer("bot" + i, BOT_NAMES[i % BOT_NAMES.length], "bot");
    }
    A.startMatch = function () {
      if (!A.canStart()) return false;
      refillBots();
      for (const p of players.values()) p.score = 0;
      A.round = 0;
      A.championId = null;
      emit({ e: "match" });
      nextRound();
      return true;
    };
    A.backToLobby = function () {
      A.phase = "lobby";
      for (const p of [...players.values()]) {
        if (p.kind === "bot" || p.left) players.delete(p.id);
        else { p.inRound = false; p.score = 0; }
      }
      emit({ e: "phase", phase: "lobby" });
    };
    function nextRound() {
      for (const p of [...players.values()]) if (p.left) players.delete(p.id);
      A.round++;
      A.phase = "countdown";
      A.timer = 0; A.roundTime = 0; A.R = cfg.R0;
      A.star = null; A.starTimer = cfg.STAR_EVERY * 0.6;
      A.winnerId = null; A.lastCount = 0;
      A.bomb = null;
      pairs.clear();
      const list = [...players.values()];
      const off = rand(0, Math.PI * 2);
      list.forEach((p, i) => {
        const a = off + (i / list.length) * Math.PI * 2;
        Object.assign(p, {
          x: Math.cos(a) * cfg.R0 * 0.58, y: Math.sin(a) * cfg.R0 * 0.58, vx: 0, vy: 0, face: a + Math.PI,
          inRound: true, alive: true, falling: 0, charging: false, charge: 0, cd: 0, dashT: 0,
          starred: false, lastHitBy: null, lastHitAt: -99, hardHitAt: -99, dashEndAt: -99, lastKoAt: -99, combo: 0,
        });
      });
      emit({ e: "round", n: A.round });
    }
    function endRound() {
      A.phase = "roundEnd";
      A.timer = 0;
      const alive = A.alive();
      const w = alive.length === 1 ? alive[0] : null;
      A.winnerId = w ? w.id : null;
      if (w) w.score += cfg.ROUND_WIN;
      emit({ e: "roundEnd", winner: A.winnerId, points: cfg.ROUND_WIN, x: w ? w.x : 0, y: w ? w.y : 0 });
    }

    /* ---------- 烫手山芋 ---------- */
    const potato = () => A.mode === "potato";
    function armBomb() {
      const alive = A.alive();
      if (alive.length < 2) {
        // 有人正在掉落、马上落回来：稍后再放炸弹；真的只剩一人时由 endRound 收尾
        const standing = [...players.values()].filter((p) => p.inRound && p.alive).length;
        A.bomb = standing >= 2 ? { holder: null, fuse: 0, total: 1, giver: null, backId: null, backT: 0, rearm: 0.3 } : null;
        return;
      }
      const holder = alive[Math.floor(rnd() * alive.length)];
      // 人多时引信长一点，剩两三个人时更紧张
      const k = clamp((alive.length - 2) / 6, 0, 1);
      const total = lerp(cfg.FUSE_MIN, cfg.FUSE_MAX, k) * rand(0.85, 1.15);
      A.bomb = { holder: holder.id, fuse: total, total, giver: null, backId: null, backT: 0, lock: 0, rearm: 0 };
      emit({ e: "bombArm", id: holder.id, x: holder.x, y: holder.y });
    }
    function passBomb(from, to) {
      const b = A.bomb;
      b.holder = to.id; b.giver = from.id; b.backId = from.id; b.backT = cfg.PASS_BACK; b.lock = cfg.PASS_LOCK;
      emit({ e: "pass", from: from.id, to: to.id, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, fuse: b.fuse / b.total });
    }
    function explode() {
      const b = A.bomb;
      const p = players.get(b.holder);
      A.bomb = { holder: null, fuse: 0, total: 1, giver: null, backId: null, backT: 0, rearm: cfg.REARM_T };
      if (!p || !p.alive) return;
      const giver = b.giver && b.giver !== p.id ? players.get(b.giver) : null;
      if (giver && giver.inRound) giver.score += cfg.PASS_PTS;
      for (const o of A.alive()) {
        if (o === p) continue;
        const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d > cfg.BLAST_R) continue;
        const f = cfg.BLAST_V * (1 - d / cfg.BLAST_R * 0.6);
        o.vx += dx / d * f; o.vy += dy / d * f;
        o.hardHitAt = A.roundTime;
        o.lastHitBy = p.id; o.lastHitAt = A.roundTime;   // 被炸下台不给爆炸者记分（他已经出局）
      }
      p.alive = false; p.falling = 0;
      emit({ e: "boom", id: p.id, by: giver ? giver.id : null, points: cfg.PASS_PTS, x: p.x, y: p.y });
    }
    function stepBomb(dt) {
      const b = A.bomb;
      if (!b) return;
      if (!b.holder) { b.rearm -= dt; if (b.rearm <= 0) armBomb(); return; }
      const h = players.get(b.holder);
      if (!h || !h.alive) {
        // 拿炸弹的人离开了房间：随机交给一个人
        const alive = A.alive();
        if (alive.length < 2) { A.bomb = null; return; }
        const to = (h && h.lastHitBy && players.get(h.lastHitBy)) || alive[Math.floor(rnd() * alive.length)];
        if (to && to.alive && !to.falling) { b.holder = to.id; b.giver = null; emit({ e: "bombArm", id: to.id, x: to.x, y: to.y }); }
        else { b.holder = alive[0].id; b.giver = null; }
        return;
      }
      b.backT = Math.max(0, b.backT - dt);
      b.lock = Math.max(0, (b.lock || 0) - dt);
      b.fuse -= dt;
      if (b.fuse <= 0) explode();
    }
    function respawn(p) {
      // 在台中间附近找一个不和别人重叠的位置
      let best = null;
      for (let i = 0; i < 12; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0, A.R * 0.4);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        const near = A.alive().reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.y - y)), Infinity);
        if (!best || near > best.near) best = { x, y, near };
        if (near > cfg.PR * 3) break;
      }
      Object.assign(p, { x: best.x, y: best.y, vx: 0, vy: 0, falling: 0, charging: false, charge: 0, dashT: 0, lastHitBy: null });
      emit({ e: "respawn", id: p.id, x: p.x, y: p.y });
    }
    function touchBomb(a, b) {
      const bomb = A.bomb;
      if (!bomb || !bomb.holder) return;
      let from = null, to = null;
      if (bomb.holder === a.id) { from = a; to = b; } else if (bomb.holder === b.id) { from = b; to = a; }
      if (!from || bomb.lock > 0) return;
      if (bomb.backT > 0 && bomb.backId === to.id) return;
      passBomb(from, to);
    }

    function thinkBot(p, dt) {
      const b = p.bot;
      b.think -= dt;
      if (b.think <= 0) {
        b.think = rand(0.12, 0.25);
        let target = null, best = Infinity;
        for (const o of A.alive()) {
          if (o === p) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d < best) { best = d; target = o; }
        }
        let tx = 0, ty = 0;
        const holder = potato() && A.bomb && A.bomb.holder ? players.get(A.bomb.holder) : null;
        if (holder && holder !== p) {
          // 没拿炸弹：躲开拿炸弹的人，往台中间偏
          const dx = p.x - holder.x, dy = p.y - holder.y, d = Math.hypot(dx, dy) || 1;
          if (d < 240) { tx = p.x + dx / d * 160 - p.x * 0.35; ty = p.y + dy / d * 160 - p.y * 0.35; b.tx = tx; b.ty = ty; }
          else if (A.star) { tx = A.star.x; ty = A.star.y; b.tx = tx; b.ty = ty; }
          else { tx = -p.x * 0.3; ty = -p.y * 0.3; }
          if (d < 110 && p.cd <= 0 && rnd() < 0.3) b.hold = rand(0.05, 0.2);
        } else if (A.star && Math.hypot(A.star.x - p.x, A.star.y - p.y) < best * 0.8) { tx = A.star.x; ty = A.star.y; }
        else if (target) {
          // 绕到对手外侧再往里推，比直冲更容易把人推下去
          const ol = Math.hypot(target.x, target.y) || 1;
          tx = target.x - (target.x / ol) * 60; ty = target.y - (target.y / ol) * 60;
          const ahead = (target.x - p.x) * p.vx + (target.y - p.y) * p.vy;
          if (p.cd <= 0 && !p.charging && best < cfg.BOT_DASH_RANGE && ahead >= 0 && rnd() < cfg.BOT_DASH_P) b.hold = rand(0.08, 0.55);
          if (holder === p) { tx = target.x; ty = target.y; }   // 拿着炸弹：直接贴上去
        }
        b.tx = tx; b.ty = ty;
      }
      let dx = b.tx - p.x, dy = b.ty - p.y;
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      const pr = Math.hypot(p.x, p.y);
      if (pr > A.R - 85 && pr > 0) {
        const w = clamp((pr - (A.R - 85)) / 60, 0, 1);
        dx = lerp(dx, -p.x / pr, w); dy = lerp(dy, -p.y / pr, w);
      }
      const l = Math.hypot(dx, dy) || 1;
      p.input.x = dx / l * 0.9; p.input.y = dy / l * 0.9;
      if (b.hold > 0) { b.hold -= dt; p.input.b = b.hold > 0 ? 1 : 0; } else p.input.b = 0;
    }

    function dash(p, c, ix, iy) {
      let dx = ix, dy = iy;
      if (Math.hypot(dx, dy) < 0.2) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
      const l = Math.hypot(dx, dy) || 1;
      let speed = lerp(cfg.DASH_MIN, cfg.DASH_MAX, c) * (potato() ? cfg.POTATO_DASH : 1);
      if (p.starred) speed *= cfg.STAR_MULT;
      p.vx = dx / l * speed; p.vy = dy / l * speed;
      p.dashT = cfg.DASH_ACTIVE * (0.7 + c * 0.6);
      p.dashMass = p.starred ? cfg.STAR_MASS : cfg.DASH_MASS;
      p.dashStar = p.starred;
      p.starred = false;
      p.cd = cfg.DASH_CD;
      emit({ e: "dash", id: p.id, c, x: p.x, y: p.y, dx: dx / l, dy: dy / l, star: p.dashStar });
    }
    function stepPlayer(p, dt) {
      if (p.kind === "bot") thinkBot(p, dt);
      else if (p.kind === "pad" && A.clock - p.lastInputAt > cfg.INPUT_STALE) { p.input.x = p.input.y = 0; p.input.b = 0; }
      // 摇杆：径向死区并重新映射
      let ix = p.input.x, iy = p.input.y;
      const mag = Math.hypot(ix, iy);
      if (mag < 0.15) { ix = iy = 0; } else { const k = Math.pow(Math.min(1, (mag - 0.15) / 0.85), cfg.STICK_CURVE) / mag; ix *= k; iy *= k; }
      // 冷却期间按住，冷却结束后自动开始蓄力（输入缓冲）
      const b = p.input.b;
      if (b && !p.charging && p.cd <= 0) { p.charging = true; p.charge = 0; }
      if (p.charging) {
        p.charge += dt;
        if (!b) {
          const c = p.charge < cfg.TAP_T ? 0 : clamp(p.charge / cfg.CHARGE_T, 0, 1);
          dash(p, c, ix, iy);
          p.charging = false; p.charge = 0;
        }
      }
      const boost = potato() && A.bomb && A.bomb.holder === p.id ? cfg.BOMB_ACC : 1;
      const k = (p.charging ? 0.35 : 1) * boost;
      const im = Math.hypot(ix, iy);
      const free = p.dashT > 0 || A.roundTime - p.hardHitAt < cfg.HIT_SLIDE || A.roundTime - p.dashEndAt < cfg.DASH_SLIDE;
      if (im > 0) {
        // 沿推杆方向的速度到了上限就不再加速；往反方向推时加速度放大
        const along = (p.vx * ix + p.vy * iy) / im;
        let a = cfg.ACC * k;
        if (along < 0 && !free) a *= cfg.TURN_BOOST;   // 被撞飞时不给掉头加成，撞飞效果和以前一样
        if (along < cfg.RUN_MAX * boost * im || free) {
          p.vx += ix * a * dt;
          p.vy += iy * a * dt;
        }
      }
      const drag = Math.exp(-cfg.DRAG * dt);
      p.vx *= drag; p.vy *= drag;
      if (!free) {
        if (im < 0.05) {
          const g = Math.exp(-cfg.GRIP_IDLE * dt);
          p.vx *= g; p.vy *= g;
        } else {
          const ux = ix / im, uy = iy / im;
          const along = p.vx * ux + p.vy * uy;
          const g = Math.exp(-cfg.GRIP_SIDE * dt);
          const keep = along > 0 ? along : along * g;
          p.vx = ux * keep + (p.vx - ux * along) * g;
          p.vy = uy * keep + (p.vy - uy * along) * g;
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      // 眼睛只跟摇杆：松手后保持最后瞄准的方向，不跟着滑行方向转
      if (Math.hypot(p.input.x, p.input.y) > 0.25) p.face = Math.atan2(p.input.y, p.input.x);
      p.cd = Math.max(0, p.cd - dt);
      if (p.dashT > 0 && p.dashT - dt <= 0) p.dashEndAt = A.roundTime;
      p.dashT = Math.max(0, p.dashT - dt);
    }
    function collide(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = cfg.PR * 2;
      if (d >= min || d === 0) return;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      if (potato()) touchBomb(a, b);
      const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vrel >= 0) return;
      const impact = -vrel;
      const ma = a.dashT > 0 ? a.dashMass : 1, mb = b.dashT > 0 ? b.dashMass : 1;
      const soft = impact < cfg.SOFT_IMPACT;   // 贴身推挤：几乎不反弹、不出反馈
      const rest = soft ? 0.15 : potato() ? cfg.POTATO_REST : cfg.REST;
      const j = (-(1 + rest) * vrel) / (1 / ma + 1 / mb);
      a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
      b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
      a.lastHitBy = b.id; a.lastHitAt = A.roundTime;
      b.lastHitBy = a.id; b.lastHitAt = A.roundTime;
      if (soft) return;
      a.hardHitAt = b.hardHitAt = A.roundTime;
      const key = a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id;
      if (A.roundTime - (pairs.get(key) ?? -1) < 0.15) return;
      pairs.set(key, A.roundTime);
      const starHit = (a.dashT > 0 && a.dashStar) || (b.dashT > 0 && b.dashStar);
      const tier = starHit || impact > 820 ? "large" : impact > 360 ? "medium" : "small";
      emit({ e: "hit", tier, a: a.id, b: b.id, x: a.x + nx * cfg.PR, y: a.y + ny * cfg.PR, nx, ny, impact: Math.round(impact) });
    }
    function knockOut(p) {
      p.falling = 0.0001;
      if (potato()) {
        const ang = Math.atan2(p.y, p.x);
        emit({ e: "fall", id: p.id, x: Math.cos(ang) * A.R, y: Math.sin(ang) * A.R });
        return;
      }
      const ang = Math.atan2(p.y, p.x);
      const killer = p.lastHitBy && A.roundTime - p.lastHitAt < cfg.KO_WINDOW ? players.get(p.lastHitBy) : null;
      let by = null, combo = 0;
      if (killer && killer !== p && killer.inRound) {
        killer.score += cfg.KO;
        killer.combo = A.roundTime - killer.lastKoAt < cfg.COMBO_WINDOW ? killer.combo + 1 : 1;
        killer.lastKoAt = A.roundTime;
        by = killer.id; combo = killer.combo;
      }
      emit({ e: "ko", id: p.id, by, combo, points: cfg.KO, x: Math.cos(ang) * A.R, y: Math.sin(ang) * A.R,
        kx: killer ? killer.x : 0, ky: killer ? killer.y : 0 });
    }
    function stepWorld(dt) {
      A.roundTime += dt;
      const st = A.roundTime - cfg.SHRINK_DELAY;
      if (st > 0 && !potato()) A.R = lerp(cfg.R0, cfg.RMIN, clamp(st / cfg.SHRINK_TIME, 0, 1));
      if (!A.star) {
        A.starTimer -= dt;
        if (A.starTimer <= 0) {
          const ang = rand(0, Math.PI * 2), r = rand(0, A.R * 0.35);
          A.star = { x: Math.cos(ang) * r, y: Math.sin(ang) * r, t: 0 };
          emit({ e: "starSpawn", x: A.star.x, y: A.star.y });
        }
      } else A.star.t += dt;
      const list = [...players.values()].filter((p) => p.inRound && p.alive);
      for (const p of list) {
        if (p.falling) {
          p.falling += dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (potato() && p.falling > cfg.RESPAWN_T) respawn(p);
          else if (!potato() && p.falling > 0.6) { p.alive = false; p.falling = 0; }
          continue;
        }
        stepPlayer(p, dt);
      }
      if (potato()) stepBomb(dt);
      const solid = list.filter((p) => p.alive && !p.falling);
      for (let i = 0; i < solid.length; i++) for (let k = i + 1; k < solid.length; k++) collide(solid[i], solid[k]);
      for (const p of solid) {
        if (A.star && Math.hypot(A.star.x - p.x, A.star.y - p.y) < cfg.PR + 18) {
          p.starred = true;
          A.star = null;
          A.starTimer = cfg.STAR_EVERY;
          emit({ e: "star", id: p.id, x: p.x, y: p.y });
        }
        if (Math.hypot(p.x, p.y) > A.R + cfg.PR * 0.2) knockOut(p);
      }
      if (A.alive().length <= 1 && !list.some((p) => p.falling)) { A.bomb = null; endRound(); }
    }

    const STEP = 1 / 120;
    // 推进 dt 秒，返回这段时间内发生的事件
    A.update = function (dt) {
      dt = Math.min(dt, 0.1);
      A.clock += dt;
      A.timer += dt;
      if (A.phase === "countdown") {
        const n = cfg.COUNTDOWN - Math.floor(A.timer);
        if (n !== A.lastCount && n > 0) { A.lastCount = n; emit({ e: "count", n }); }
        if (A.timer >= cfg.COUNTDOWN) { A.phase = "play"; A.timer = 0; acc = 0; emit({ e: "go" }); if (potato()) armBomb(); }
      } else if (A.phase === "play") {
        acc += dt;
        while (acc >= STEP && A.phase === "play") { stepWorld(STEP); acc -= STEP; }
      } else if (A.phase === "roundEnd") {
        for (const p of A.alive()) { p.vx *= 0.9; p.vy *= 0.9; p.x += p.vx * dt; p.y += p.vy * dt; }
        if (A.timer > cfg.ROUND_END_T) {
          const champ = [...players.values()].filter((p) => p.score >= A.winPoints()).sort((a, b) => b.score - a.score)[0];
          if (champ) { A.phase = "champion"; A.championId = champ.id; emit({ e: "champion", id: champ.id }); }
          else nextRound();
        }
      }
      const out = events;
      events = [];
      return out;
    };
    A.takeEvents = () => { const out = events; events = []; return out; };

    // 网络快照：只带画面需要的字段，数值取整减小体积
    A.snapshot = function () {
      const r = (v) => Math.round(v);
      return {
        ph: A.phase, rd: A.round, tm: r(A.timer * 100), rt: r(A.roundTime * 100), R: r(A.R),
        s: A.star ? [r(A.star.x), r(A.star.y)] : 0, w: A.winnerId, c: A.championId, m: A.mode === "potato" ? 1 : 0,
        b: A.bomb && A.bomb.holder ? [A.bomb.holder, r(A.bomb.fuse * 10), r(A.bomb.total * 10)] : 0,
        p: [...players.values()].filter((p) => p.inRound).map((p) => [
          p.id, r(p.x), r(p.y), r(p.vx), r(p.vy), r(p.face * 100),
          (p.alive ? 1 : 0) | (p.falling ? 2 : 0) | (p.charging ? 4 : 0) | (p.starred ? 8 : 0) | (p.dashT > 0 ? 16 : 0) | (p.online ? 32 : 0),
          r(Math.min(1, p.charge / cfg.CHARGE_T) * 100), p.score, r(p.falling * 100), p.cd > 0 ? 1 : 0,
        ]),
      };
    };
    // 本地运行时直接给渲染层的视图，字段与 viewFromSnapshot 一致
    A.view = () => ({
      phase: A.phase, round: A.round, timer: A.timer, roundTime: A.roundTime, R: A.R,
      star: A.star, winnerId: A.winnerId, championId: A.championId, mode: A.mode,
      bomb: A.bomb && A.bomb.holder ? { holder: A.bomb.holder, fuse: A.bomb.fuse, total: A.bomb.total } : null,
      players: [...players.values()].filter((p) => p.inRound).map((p) => ({
        id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, face: p.face, alive: p.alive, falling: p.falling,
        charging: p.charging, charge: Math.min(1, p.charge / cfg.CHARGE_T), starred: p.starred, dashing: p.dashT > 0,
        online: p.online, score: p.score, cd: p.cd > 0 ? 1 : 0, name: p.name, color: p.color, kind: p.kind,
      })),
    });
    A.roster = () => [...players.values()].map((p) => ({ id: p.id, name: p.name, kind: p.kind, color: p.color,
      colorName: p.colorName, online: p.online, score: p.score }));
    return A;
  }

  // 把快照还原成渲染层使用的玩家视图
  function viewFromSnapshot(s, roster) {
    return {
      phase: s.ph, round: s.rd, timer: s.tm / 100, roundTime: s.rt / 100, R: s.R,
      star: s.s ? { x: s.s[0], y: s.s[1] } : null, winnerId: s.w, championId: s.c, mode: s.m ? "potato" : "sumo",
      bomb: s.b ? { holder: s.b[0], fuse: s.b[1] / 10, total: s.b[2] / 10 } : null,
      players: s.p.map((a) => {
        const info = roster.get(a[0]) || {};
        return {
          id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], face: a[5] / 100,
          alive: !!(a[6] & 1), falling: a[6] & 2 ? Math.max(0.0001, a[9] / 100) : 0, charging: !!(a[6] & 4),
          starred: !!(a[6] & 8), dashing: !!(a[6] & 16), online: !!(a[6] & 32), charge: a[7] / 100, score: a[8], cd: a[10],
          name: info.name || "", color: info.color || "#ffffff", kind: info.kind || "pad",
        };
      }),
    };
  }

  const api = { createArena, viewFromSnapshot, DEFAULTS, COLORS, MAX_PLAYERS, MODES };
  root.ArenaCore = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
