// 弹弹擂台 · 渲染与反馈
// 大屏与手机共用。输入是 ArenaCore 的视图和事件，输出画面、音效和振动请求。
// 光晕全部用预渲染贴图叠加，不用 shadowBlur，手机上也能保持流畅。
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1, m = k - 1; return 1 + c3 * m * m * m + c1 * m * m; };
  const TAU = Math.PI * 2;

  // 反馈分级：small / medium / large（来自 game-feel 的分级做法）
  const TIERS = {
    small: { trauma: 0, stop: 0, parts: 5, sparks: 2, zoom: 0 },
    medium: { trauma: 0.35, stop: 0.05, parts: 12, sparks: 6, zoom: 0.012 },
    large: { trauma: 0.75, stop: 0.11, parts: 28, sparks: 12, zoom: 0.035 },
  };

  function glowSprite(color, size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, color);
    grd.addColorStop(0.35, color + "88");
    grd.addColorStop(1, color + "00");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function create(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const o = Object.assign({ topInset: 64, pad: 70, settings: { calm: false, sound: true }, meId: null, R0: 400, PR: 26, compact: false }, opts);
    const fx = { trauma: 0, hitStop: 0, zoom: 0, t: 0, particles: [], sparks: [], texts: [], rings: [], vignette: null, banner: null, shardAcc: 0 };
    const vis = new Map();      // 每个玩家的纯视觉状态：闪白、挤压、拖影
    const glows = new Map();
    const getGlow = (color) => { if (!glows.has(color)) glows.set(color, glowSprite(color, 128)); return glows.get(color); };
    const white = glowSprite("#ffffff", 128);
    const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.4, 1.6), tw: rand(0, TAU) }));
    const aurora = [
      { color: "#7b3cff", x: 0.25, y: 0.15, r: 0.7, sp: 0.07 },
      { color: "#00c2ff", x: 0.8, y: 0.85, r: 0.65, sp: 0.05 },
      { color: "#ff3ea5", x: 0.85, y: 0.1, r: 0.45, sp: 0.09 },
    ].map((a) => Object.assign(a, { sprite: glowSprite(a.color, 256) }));
    let view = { w: 0, h: 0, s: 1, cx: 0, cy: 0, dpr: 1 };
    let names = new Map();
    let audioCtx = null;
    let lastR = o.R0;

    function resize() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = rect.width || innerWidth, h = rect.height || innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const top = o.topInset;
      view = { w, h, dpr, s: Math.min(w, h - top) / (2 * (o.R0 + o.pad)), cx: w / 2, cy: top + (h - top) / 2 };
    }

    /* ---------- 音效：WebAudio 合成 ---------- */
    function beep({ f = 440, f2 = f, d = 0.12, type = "sine", vol = 0.18, noise = false }) {
      if (!o.settings.sound) return;
      try {
        audioCtx = audioCtx || new AudioContext();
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
          filt.type = "lowpass"; filt.frequency.value = f;
          src.buffer = buf; src.connect(filt).connect(g); src.start(t);
        } else {
          const osc = audioCtx.createOscillator();
          osc.type = type;
          osc.frequency.setValueAtTime(f, t);
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
          osc.connect(g); osc.start(t); osc.stop(t + d);
        }
      } catch { /* 浏览器不允许时静默 */ }
    }
    function unlockAudio() { if (o.settings.sound) beep({ f: 30, d: 0.01, vol: 0.0001 }); }

    /* ---------- 粒子与文字 ---------- */
    const MAXP = o.compact ? 220 : 420;
    function particle(x, y, vx, vy, color, life, size, grav = 0, glow = false) {
      if (fx.particles.length >= MAXP) fx.particles.shift();
      fx.particles.push({ x, y, vx, vy, color, life, max: life, size, grav, glow });
    }
    function spark(x, y, ang, speed, color) {
      if (fx.sparks.length > 120) fx.sparks.shift();
      fx.sparks.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, color, life: 0.22, max: 0.22 });
    }
    function popText(x, y, text, color, size = 34, big = false) {
      fx.texts.push({ x, y, text, color, size, t: 0, d: big ? 1.4 : 1.1, dx: rand(-20, 20), big });
    }
    function v(id) {
      if (!vis.has(id)) vis.set(id, { flash: 0, squash: 0, ang: 0, trail: [], wob: 0 });
      return vis.get(id);
    }

    function feedback(tier, x, y, color, nx = 0, ny = 0) {
      const T = TIERS[tier];
      const calm = o.settings.calm;
      fx.trauma = clamp(fx.trauma + (calm ? 0 : T.trauma), 0, 1);
      if (T.stop) fx.hitStop = Math.max(fx.hitStop, calm ? T.stop * 0.5 : T.stop);
      if (!calm) fx.zoom = Math.min(0.06, fx.zoom + T.zoom);
      for (let i = 0; i < T.parts; i++) {
        const a = rand(0, TAU), s = rand(80, 380) * (tier === "large" ? 1.5 : 1);
        particle(x, y, Math.cos(a) * s, Math.sin(a) * s, i % 3 ? color : "#ffffff", rand(0.3, 0.75), rand(2.5, 6.5), 0, i % 2 === 0);
      }
      // 沿撞击法线两侧喷出的火花线
      const base = Math.atan2(ny, nx);
      for (let i = 0; i < T.sparks; i++) {
        const side = i % 2 ? base + Math.PI / 2 : base - Math.PI / 2;
        spark(x, y, side + rand(-0.6, 0.6), rand(500, 1100), i % 3 ? "#fff6c4" : color);
      }
      if (tier !== "small") fx.rings.push({ x, y, r: 12, max: tier === "large" ? 170 : 85, t: 0, d: 0.4, color: "#ffffff", w: tier === "large" ? 10 : 6 });
      if (tier === "large") beep({ f: 140, f2: 45, d: 0.3, type: "triangle", vol: 0.32 });
      else if (tier === "medium") beep({ f: 900, d: 0.09, noise: true, vol: 0.25 });
    }

    // 处理模拟层事件；players 为当前视图里的玩家（含名字和颜色）
    function handle(events, current) {
      if (!events || !events.length) return;
      names = new Map((current.players || []).map((p) => [p.id, p]));
      const P = (id) => names.get(id) || { name: "", color: "#ffffff", x: 0, y: 0 };
      for (const e of events) {
        if (e.e === "hit") {
          const a = v(e.a), b = v(e.b);
          a.flash = b.flash = 1;
          a.squash = b.squash = clamp(e.impact / 700, 0.3, 1);
          a.ang = b.ang = Math.atan2(e.ny, e.nx);
          const col = e.tier === "small" ? "#ffffff" : "#ffd23f";
          feedback(e.tier, e.x, e.y, col, e.nx, e.ny);
          if (e.tier === "large") popText(e.x, e.y - 30, "砰!", "#ffffff", 40);
        } else if (e.e === "dash") {
          const s = v(e.id);
          s.squash = 0.6 + e.c * 0.4; s.ang = Math.atan2(e.dy, e.dx);
          for (let i = 0; i < 6 + e.c * 12; i++) particle(e.x - e.dx * 20, e.y - e.dy * 20, -e.dx * rand(60, 240) + rand(-60, 60), -e.dy * rand(60, 240) + rand(-60, 60), e.star ? "#ffd23f" : "#dff3ff", rand(0.2, 0.45), rand(2, 5));
          beep({ f: 260 + e.c * 300, f2: 900 + e.c * 700, d: 0.13, type: "sawtooth", vol: 0.05 });
        } else if (e.e === "ko") {
          const p = P(e.id), k = e.by ? P(e.by) : null;
          feedback("large", e.x, e.y, p.color, e.x, e.y);
          for (let i = 0; i < 14; i++) particle(e.x, e.y, rand(-200, 200), rand(-350, -80), "#cfe9ff", rand(0.5, 1), rand(3, 7), 900);
          if (!o.settings.calm) fx.vignette = { color: p.color, t: 0 };
          if (k) {
            popText(e.kx, e.ky - 50, "+" + e.points, k.color, 40);
            popText(e.x * 0.8, e.y * 0.8, e.combo >= 2 ? `连撞 ×${e.combo}` : "击落!", e.combo >= 2 ? "#ffd23f" : k.color, e.combo >= 2 ? 54 : 46, true);
            popText(e.x * 0.8, e.y * 0.8 + 44, `${k.name} → ${p.name}`, "#ffffff", 20);
            if (e.combo >= 2) beep({ f: 700, f2: 1400, d: 0.25, type: "square", vol: 0.08 });
          } else {
            popText(e.x * 0.8, e.y * 0.8, `${p.name} 滑下去了`, "#ffffff", 24);
          }
        } else if (e.e === "pass") {
          const to = P(e.to);
          popText(e.x, e.y - 40, "传!", e.fuse < 0.3 ? "#ff5d3b" : "#ffb03b", e.fuse < 0.3 ? 46 : 36);
          fx.rings.push({ x: e.x, y: e.y, r: 8, max: 70, t: 0, d: 0.35, color: "#ffb03b", w: 6 });
          for (let i = 0; i < 10; i++) spark(e.x, e.y, rand(0, TAU), rand(300, 700), i % 2 ? "#ffb03b" : "#fff6c4");
          v(e.to).squash = 0.7;
          beep({ f: 520, f2: 1040, d: 0.08, type: "square", vol: 0.07 });
          if (o.meId && e.to === o.meId) popText(to.x || e.x, (to.y || e.y) - 70, "炸弹在你手里!", "#ff5d3b", 26);
        } else if (e.e === "bombArm") {
          const h = P(e.id);
          fx.rings.push({ x: e.x, y: e.y, r: 10, max: 90, t: 0, d: 0.5, color: "#ff5d3b", w: 6 });
          popText(e.x, e.y - 60, `炸弹 → ${h.name}`, "#ffb03b", 24);
          beep({ f: 300, f2: 600, d: 0.15, type: "triangle", vol: 0.12 });
        } else if (e.e === "boom") {
          const p = P(e.id), k = e.by ? P(e.by) : null;
          feedback("large", e.x, e.y, "#ff6a3b", 1, 0);
          for (let i = 0; i < 46; i++) {
            const a = rand(0, TAU), sp = rand(150, 620);
            particle(e.x, e.y, Math.cos(a) * sp, Math.sin(a) * sp, ["#ffd23f", "#ff6a3b", "#ff3e7a", "#2a2f45"][i % 4], rand(0.4, 1), rand(4, 10), 0, i % 4 !== 3);
          }
          fx.rings.push({ x: e.x, y: e.y, r: 20, max: 230, t: 0, d: 0.5, color: "#ffb03b", w: 14 });
          if (!o.settings.calm) fx.vignette = { color: "#ff6a3b", t: 0 };
          popText(e.x, e.y - 20, "炸了!", "#ff6a3b", 58, true);
          popText(e.x, e.y + 30, `${p.name} 出局`, "#ffffff", 22);
          if (k) popText(k.x, k.y - 50, `+${e.points} 塞得好`, k.color, 28);
          beep({ f: 90, f2: 30, d: 0.5, type: "sawtooth", vol: 0.3 });
          beep({ f: 1200, d: 0.25, noise: true, vol: 0.25 });
        } else if (e.e === "star") {
          popText(e.x, e.y - 46, "★ 能量满格", "#ffd23f", 26);
          for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; particle(e.x, e.y, Math.cos(a) * 260, Math.sin(a) * 260, "#ffd23f", 0.5, 4, 0, true); }
          beep({ f: 880, f2: 1760, d: 0.2, type: "triangle", vol: 0.12 });
        } else if (e.e === "starSpawn") {
          fx.rings.push({ x: e.x, y: e.y, r: 4, max: 60, t: 0, d: 0.5, color: "#ffd23f", w: 4 });
          beep({ f: 1200, f2: 1600, d: 0.15, vol: 0.08 });
        } else if (e.e === "count") {
          beep({ f: 440, d: 0.1, type: "square", vol: 0.07 });
        } else if (e.e === "go") {
          beep({ f: 880, d: 0.2, type: "square", vol: 0.09 });
          fx.rings.push({ x: 0, y: 0, r: 30, max: 520, t: 0, d: 0.6, color: "#ffd23f", w: 8 });
        } else if (e.e === "round") {
          vis.clear(); lastR = o.R0;
          fx.banner = null;
        } else if (e.e === "roundEnd") {
          const w = e.winner ? P(e.winner) : null;
          const potatoMode = current.mode === "potato";
          fx.banner = w ? { text: potatoMode ? `${w.name} 活到了最后` : `${w.name} 守住了擂台`, sub: `+${e.points} 分`, color: w.color, t: 0 } : { text: "同归于尽", sub: "本局没有赢家", color: "#ffffff", t: 0 };
          if (w) {
            popText(e.x, e.y - 50, "+" + e.points, "#ffd23f", 44);
            for (let i = 0; i < 40; i++) particle(e.x, e.y, rand(-260, 260), rand(-520, -120), ["#ffd23f", "#ff7ae0", "#3ec7ff", "#7cf29c"][i % 4], rand(0.8, 1.6), rand(3, 6), 700);
            beep({ f: 660, f2: 1320, d: 0.35, type: "triangle", vol: 0.22 });
          }
        } else if (e.e === "champion") {
          for (let i = 0; i < 90; i++) particle(rand(-320, 320), rand(-380, -150), rand(-200, 200), rand(-100, 300), ["#ffd23f", "#ff7ae0", "#3ec7ff", "#7cf29c", "#ff5d73"][i % 5], rand(1.2, 2.4), rand(4, 9), 300);
          beep({ f: 523, f2: 1046, d: 0.6, type: "triangle", vol: 0.25 });
        }
      }
    }

    /* ---------- 每帧 ---------- */
    function frame(state, dt, frozen) {
      fx.t += dt;
      // 震屏与镜头推近按真实时间衰减，顿帧期间也会回正
      fx.trauma = Math.max(0, fx.trauma - 1.3 * dt);
      fx.zoom = Math.max(0, fx.zoom - 0.12 * dt);
      if (fx.hitStop > 0) fx.hitStop = Math.max(0, fx.hitStop - dt);
      const sdt = frozen ? 0 : dt;
      for (const p of state.players) {
        const s = v(p.id);
        s.flash = Math.max(0, s.flash - sdt * 6);
        s.squash = Math.max(0, s.squash - sdt * 5);
        if (p.dashing && p.alive && !p.falling) { s.trail.push({ x: p.x, y: p.y, life: 0.28 }); if (s.trail.length > 16) s.trail.shift(); }
        for (const t of s.trail) t.life -= sdt;
        s.trail = s.trail.filter((t) => t.life > 0);
      }
      // 缩台时边缘掉落冰碴
      if (state.phase === "play" && state.R < lastR - 0.01 && !frozen) {
        fx.shardAcc += sdt * (o.compact ? 10 : 22);
        while (fx.shardAcc > 1) {
          fx.shardAcc--;
          const a = rand(0, TAU);
          particle(Math.cos(a) * state.R, Math.sin(a) * state.R, Math.cos(a) * rand(20, 80), Math.sin(a) * rand(20, 80) - 60, "#d9f1ff", rand(0.6, 1.1), rand(2, 4), 500);
        }
      }
      lastR = state.R;
      for (const q of fx.particles) { q.life -= sdt; q.vy += q.grav * sdt; q.x += q.vx * sdt; q.y += q.vy * sdt; q.vx *= 0.94; q.vy *= q.grav ? 0.99 : 0.94; }
      fx.particles = fx.particles.filter((q) => q.life > 0);
      for (const q of fx.sparks) { q.life -= sdt; q.x += q.vx * sdt; q.y += q.vy * sdt; q.vx *= 0.86; q.vy *= 0.86; }
      fx.sparks = fx.sparks.filter((q) => q.life > 0);
      for (const t of fx.texts) t.t += dt;
      fx.texts = fx.texts.filter((t) => t.t < t.d);
      for (const r of fx.rings) r.t += dt;
      fx.rings = fx.rings.filter((r) => r.t < r.d);
      if (fx.vignette) { fx.vignette.t += dt; if (fx.vignette.t > 0.45) fx.vignette = null; }
      if (fx.banner) fx.banner.t += dt;
      // 引信越短滴答越快
      if (state.bomb && state.phase === "play" && !frozen) {
        const k = clamp(state.bomb.fuse / state.bomb.total, 0, 1);
        fx.tick = (fx.tick || 0) + dt * lerp(9, 1.6, k);
        if (fx.tick >= 1) { fx.tick = 0; beep({ f: k < 0.3 ? 1500 : 1100, d: 0.03, type: "square", vol: k < 0.3 ? 0.06 : 0.035 }); }
      }
      draw(state);
    }

    function drawBackground() {
      const { w, h } = view;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#090b1f"); bg.addColorStop(1, "#05060f");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const calm = o.settings.calm;
      ctx.globalCompositeOperation = "lighter";
      for (const a of aurora) {
        const k = calm ? 0 : fx.t * a.sp;
        const size = Math.max(w, h) * a.r * 2;
        ctx.globalAlpha = 0.35;
        ctx.drawImage(a.sprite, a.x * w + Math.sin(k * 3) * w * 0.08 - size / 2, a.y * h + Math.cos(k * 2) * h * 0.06 - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      for (const s of stars) {
        const tw = calm ? 0.6 : 0.4 + 0.6 * Math.abs(Math.sin(fx.t * 1.3 + s.tw));
        ctx.globalAlpha = tw * 0.8;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      // 透视网格地面
      ctx.strokeStyle = "#7b8cff14"; ctx.lineWidth = 1;
      const gy = view.cy;
      for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(view.cx + i * 40, gy); ctx.lineTo(view.cx + i * 160, h); ctx.stroke(); }
      for (let k = 0; k < 8; k++) { const y = gy + (h - gy) * Math.pow(k / 8, 1.8); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }

    function drawArena(st) {
      const R = st.R, R0 = o.R0;
      const warn = st.phase === "play" && st.roundTime > 11.5;
      const shrinking = R < R0 - 1;
      const pulse = 0.5 + 0.5 * Math.sin(fx.t * (shrinking ? 9 : 2.2));
      if (shrinking) {
        ctx.strokeStyle = "#ff3e7a44"; ctx.setLineDash([10, 14]); ctx.lineWidth = 3;
        ctx.lineDashOffset = -fx.t * 30;
        ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      // 外圈光环
      const rimColor = warn || shrinking ? "#ff3e7a" : "#3ee6ff";
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.55 + 0.25 * pulse;
      const g = getGlow(rimColor);
      const gs = R * 2.5;
      ctx.drawImage(g, -gs / 2, -gs / 2 + 18, gs, gs);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      // 冰台厚度
      const side = ctx.createLinearGradient(0, -R, 0, R + 30);
      side.addColorStop(0, "#1a3f86"); side.addColorStop(1, "#0b1a44");
      ctx.fillStyle = side;
      ctx.beginPath(); ctx.arc(0, 26, R, 0, TAU); ctx.fill();
      // 冰面
      const ice = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.05, 0, 0, R);
      ice.addColorStop(0, "#f2fbff"); ice.addColorStop(0.3, "#b9e2ff"); ice.addColorStop(0.75, "#5fa3f2"); ice.addColorStop(1, "#2f5fd0");
      ctx.fillStyle = ice;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      // 冰面花纹：同心圈、裂纹和反光带
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
      ctx.strokeStyle = "#ffffff66"; ctx.lineWidth = 2;
      for (const k of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(0, 0, R * k, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = "#ffffff50"; ctx.lineWidth = 2.5;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.4;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.18, Math.sin(a) * R * 0.18);
        ctx.lineTo(Math.cos(a + 0.12) * R * 0.48, Math.sin(a + 0.12) * R * 0.48);
        ctx.lineTo(Math.cos(a + 0.02) * R * 0.62, Math.sin(a + 0.02) * R * 0.62);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ffffff";
      const sweep = ((fx.t * 0.25) % 1.6 - 0.3) * R * 2;
      ctx.beginPath(); ctx.moveTo(-R + sweep, -R); ctx.lineTo(-R + sweep + 60, -R); ctx.lineTo(-R + sweep - 140, R); ctx.lineTo(-R + sweep - 200, R); ctx.fill();
      ctx.globalAlpha = 1;
      // 中心标记
      ctx.strokeStyle = "#ffffff88"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.stroke();
      ctx.restore();
      // 边缘霓虹线：外层宽而淡，内层细而亮，叠出发光感
      for (const [lw, al] of [[34, 0.12], [20, 0.22], [12, 0.4]]) {
        ctx.globalAlpha = al * (0.75 + 0.25 * pulse);
        ctx.strokeStyle = rimColor; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 6;
      ctx.strokeStyle = warn || shrinking ? `rgba(255,62,122,${0.7 + 0.3 * pulse})` : "#e9fbff";
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = warn || shrinking ? "#ffd1de" : "#3ee6ff";
      ctx.beginPath(); ctx.arc(0, 0, R - 8, 0, TAU); ctx.stroke();
    }

    function drawStar(star) {
      const t = star.t != null ? star.t : fx.t;
      const bob = Math.sin(fx.t * 4) * 5;
      ctx.save();
      ctx.translate(star.x, star.y + bob);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.8;
      ctx.drawImage(getGlow("#ffd23f"), -60, -60, 120, 120);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const sc = Math.min(1, easeOutBack(Math.min(1, t / 0.4)));
      ctx.scale(sc, sc);
      ctx.rotate(fx.t * 1.5);
      ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#fff6c4"; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = (i / 10) * TAU - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // 炸弹顶在持有者头上：越快爆越红、跳得越急
    function drawBomb(p, b) {
      const k = clamp(b.fuse / b.total, 0, 1);
      const rate = lerp(14, 3, k);
      const pulse = 0.5 + 0.5 * Math.sin(fx.t * rate);
      const R = o.PR;
      ctx.save();
      ctx.translate(p.x, p.y);
      // 脚下警示圈
      ctx.globalAlpha = 0.35 + 0.45 * pulse * (1 - k * 0.6);
      ctx.strokeStyle = k < 0.3 ? "#ff3b3b" : "#ffb03b";
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -fx.t * 40;
      ctx.beginPath(); ctx.arc(0, 0, R + 12 + pulse * 4, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      // 剩余引信圆环
      ctx.strokeStyle = "#ffffffaa"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, R + 20, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.stroke();
      const by = -R - 50 - (o.settings.calm ? 0 : pulse * 5);   // 在名字上方，不挡名字
      const sc = 1 + (o.settings.calm ? 0 : pulse * (1 - k) * 0.25);
      ctx.translate(0, by);
      ctx.scale(sc, sc);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5 + pulse * 0.4 * (1 - k);
      ctx.drawImage(getGlow(k < 0.3 ? "#ff3b3b" : "#ff8a3b"), -40, -40, 80, 80);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, 16);
      g.addColorStop(0, k < 0.3 ? "#7a2430" : "#4a5070"); g.addColorStop(1, "#14172a");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#0b1026"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#ffffff55"; ctx.beginPath(); ctx.arc(-5, -6, 4, 0, TAU); ctx.fill();
      // 引信与火花
      ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 3; ctx.lineCap = "round";
      const fl = 6 + 8 * k;
      ctx.beginPath(); ctx.moveTo(6, -12); ctx.quadraticCurveTo(10, -12 - fl * 0.6, 6 + fl * 0.5, -12 - fl); ctx.stroke();
      ctx.lineCap = "butt";
      const sx = 6 + fl * 0.5, sy = -12 - fl;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(getGlow("#ffd23f"), sx - 12, sy - 12, 24, 24);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#fff6c4"; ctx.beginPath(); ctx.arc(sx, sy, 2.5 + pulse * 1.5, 0, TAU); ctx.fill();
      ctx.restore();
      if (fx.t % 0.05 < 0.017) particle(p.x + sx * sc, p.y + by + sy * sc, rand(-40, 40), rand(-90, -20), "#ffd23f", 0.3, 2);
    }

    function drawPlayer(p) {
      const s = v(p.id);
      const fall = p.falling ? clamp(p.falling / 0.6, 0, 1) : 0;
      const size = o.PR * (1 - fall * 0.7);
      // 拖影
      for (const t of s.trail) {
        ctx.globalAlpha = (t.life / 0.28) * 0.4;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(t.x, t.y, size * (0.5 + t.life * 1.6), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(p.x, p.y + fall * 34);
      ctx.globalAlpha = 1 - fall * 0.85;
      // 地面阴影与彩色光晕
      ctx.fillStyle = "rgba(8,20,60,0.28)";
      ctx.beginPath(); ctx.ellipse(4, 12, size, size * 0.62, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha *= p.dashing || p.charging ? 0.9 : 0.45;
      const gsz = size * (p.dashing ? 5 : 3.6);
      ctx.drawImage(getGlow(p.color), -gsz / 2, -gsz / 2, gsz, gsz);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1 - fall * 0.85;
      // 自己的标记（手机视角）
      if (o.meId && p.id === o.meId && !p.falling) {
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.setLineDash([5, 6]); ctx.lineDashOffset = -fx.t * 30;
        ctx.beginPath(); ctx.arc(0, 0, size + 24 + Math.sin(fx.t * 5) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      // 蓄力：能量环 + 吸入的光点
      if (p.charging) {
        const c = clamp(p.charge, 0, 1);
        ctx.strokeStyle = c >= 1 ? "#ffd23f" : "#ffffff";
        ctx.lineWidth = 4 + c * 5;
        ctx.beginPath(); ctx.arc(0, 0, size + 11, -Math.PI / 2, -Math.PI / 2 + c * TAU); ctx.stroke();
        if (!o.settings.calm && Math.random() < 0.5) {
          const a = rand(0, TAU), r = size + 50;
          particle(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, -Math.cos(a) * 220, -Math.sin(a) * 220, c >= 1 ? "#ffd23f" : "#ffffff", 0.2, 2.5, 0, true);
        }
      }
      if (p.starred) {
        for (let i = 0; i < 3; i++) {
          const a = fx.t * 3 + (i / 3) * TAU;
          ctx.fillStyle = "#ffd23f";
          ctx.beginPath(); ctx.arc(Math.cos(a) * (size + 16), Math.sin(a) * (size + 16), 4, 0, TAU); ctx.fill();
        }
      }
      // 身体：挤压拉伸后画果冻质感球体
      ctx.save();
      ctx.rotate(s.ang);
      const sq = s.squash * 0.3;
      const chargeSq = p.charging ? clamp(p.charge, 0, 1) * 0.14 : 0;
      const wob = p.charging && !o.settings.calm ? Math.sin(fx.t * 60) * 0.02 * p.charge : 0;
      ctx.scale(1 - sq + chargeSq + wob, 1 + sq - chargeSq - wob);
      ctx.rotate(-s.ang);
      const body = ctx.createRadialGradient(-size * 0.35, -size * 0.4, size * 0.1, 0, 0, size);
      body.addColorStop(0, shade(p.color, 0.6));
      body.addColorStop(0.35, p.color);
      body.addColorStop(1, shade(p.color, -0.28));
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(0, 0, size, 0, TAU); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = "#0b1026"; ctx.stroke();
      // 高光
      ctx.fillStyle = "#ffffffaa";
      ctx.beginPath(); ctx.ellipse(-size * 0.38, -size * 0.45, size * 0.22, size * 0.12, -0.6, 0, TAU); ctx.fill();
      if (s.flash > 0 && !o.settings.calm) {
        ctx.globalAlpha = s.flash * 0.85;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, size, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1 - fall * 0.85;
      }
      // 眼睛看向移动方向；蓄力时眯眼，掉落时打叉
      const ex = Math.cos(p.face), ey = Math.sin(p.face);
      for (const sd of [-1, 1]) {
        const bx = ex * size * 0.36 - ey * sd * size * 0.33, by = ey * size * 0.36 + ex * sd * size * 0.33;
        if (p.falling) {
          ctx.strokeStyle = "#121530"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(bx - 5, by - 7); ctx.lineTo(bx + 5, by + 3); ctx.moveTo(bx + 5, by - 7); ctx.lineTo(bx - 5, by + 3); ctx.stroke();
        } else if (p.charging && p.charge > 0.3) {
          ctx.strokeStyle = "#121530"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.moveTo(bx - 6, by - 2); ctx.lineTo(bx + 6, by - 2); ctx.stroke();
        } else {
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(bx, by - 2, size * 0.26, 0, TAU); ctx.fill();
          ctx.fillStyle = "#121530";
          ctx.beginPath(); ctx.arc(bx + ex * size * 0.1, by - 2 + ey * size * 0.1, size * 0.12, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
      // 名字
      if (!p.falling) {
        const fs = o.compact ? 15 : 17;
        ctx.font = `800 ${fs}px "PingFang SC", sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        const label = (o.meId && p.id === o.meId ? "你 · " : "") + p.name + (p.kind === "pad" && !p.online ? "（掉线）" : "");
        ctx.lineWidth = 5; ctx.strokeStyle = "#0b1026dd";
        ctx.strokeText(label, 0, -size - 14);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(label, 0, -size - 14);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function shade(hex, k) {
      const n = parseInt(hex.slice(1), 16);
      const f = (c) => clamp(Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k), 0, 255);
      return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
    }

    function draw(st) {
      const { w, h, s, cx, cy, dpr } = view;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackground();
      const calm = o.settings.calm;
      const sh = calm ? 0 : fx.trauma * fx.trauma;
      const ox = 14 * sh * Math.sin(fx.t * 51), oy = 10 * sh * Math.sin(fx.t * 69 + 1);
      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(0.03 * sh * Math.sin(fx.t * 33));
      ctx.scale(s * (1 + fx.zoom), s * (1 + fx.zoom));
      drawArena(st);
      if (st.star) drawStar(st.star);
      const list = st.players.filter((p) => p.alive && st.phase !== "lobby");
      // 掉落中的先画，压在冰台下面
      for (const p of list) if (p.falling) drawPlayer(p);
      for (const p of list) if (!p.falling) drawPlayer(p);
      if (st.bomb) { const h = list.find((p) => p.id === st.bomb.holder); if (h) drawBomb(h, st.bomb); }
      for (const r of fx.rings) {
        const k = r.t / r.d;
        ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = r.w * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(r.x, r.y, lerp(r.r, r.max, 1 - (1 - k) ** 3), 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = "round";
      for (const q of fx.sparks) {
        ctx.globalAlpha = q.life / q.max;
        ctx.strokeStyle = q.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); ctx.stroke();
      }
      ctx.lineCap = "butt";
      for (const q of fx.particles) {
        const a = clamp(q.life / q.max, 0, 1);
        if (q.glow) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = a * 0.6;
          ctx.drawImage(getGlow(q.color), q.x - q.size * 3, q.y - q.size * 3, q.size * 6, q.size * 6);
          ctx.globalCompositeOperation = "source-over";
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = q.color;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const t of fx.texts) {
        const k = t.t / t.d;
        const pop = k < 0.2 ? easeOutBack(k / 0.2) : 1;
        ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        ctx.font = `900 ${t.size * pop}px "PingFang SC", sans-serif`;
        const y = t.y - (t.big ? 30 : 60) * k;
        ctx.lineWidth = t.big ? 9 : 6; ctx.strokeStyle = "#0b1026cc";
        ctx.strokeText(t.text, t.x + t.dx * k, y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x + t.dx * k, y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // 击落时的屏幕边缘色光
      if (fx.vignette) {
        const k = 1 - fx.vignette.t / 0.45;
        const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
        vg.addColorStop(0, "#00000000");
        vg.addColorStop(1, fx.vignette.color);
        ctx.globalAlpha = 0.45 * k;
        ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      drawOverlayText(st);
    }

    function bigText(text, x, y, size, color, stroke = 12) {
      ctx.font = `900 ${size}px "PingFang SC", ui-monospace, sans-serif`;
      ctx.lineWidth = stroke; ctx.strokeStyle = "#0b1026";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color; ctx.fillText(text, x, y);
    }
    function drawOverlayText(st) {
      const { w, h, cy } = view;
      const k0 = Math.min(1, view.s * 2.2);   // 小画布上缩小文字
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (st.phase === "countdown") {
        const n = 3 - Math.floor(st.timer);
        const k = st.timer % 1;
        ctx.save();
        ctx.translate(w / 2, cy);
        ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 8 * k0;
        ctx.beginPath(); ctx.arc(0, 0, 110 * k0, -Math.PI / 2, -Math.PI / 2 + (1 - k) * TAU); ctx.stroke();
        const sc = easeOutBack(Math.min(1, k / 0.35));
        ctx.scale(sc, sc);
        bigText(String(Math.max(1, n)), 0, 4, 140 * k0, "#ffd23f", 12 * k0);
        ctx.restore();
        ctx.font = `700 ${22 * k0}px "PingFang SC", sans-serif`;
        ctx.fillStyle = "#ffffff"; ctx.fillText(`第 ${st.round} 局`, w / 2, cy + 150 * k0);
      } else if (st.phase === "play" && st.timer < 0.7) {
        ctx.globalAlpha = 1 - st.timer / 0.7;
        const sc = 1 + st.timer * 0.6;
        ctx.save(); ctx.translate(w / 2, cy); ctx.scale(sc, sc);
        bigText(st.mode === "potato" ? "传！" : "撞！", 0, 0, 110 * k0, "#ff3e7a", 10 * k0);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      const shrinkAt = st.mode === "potato" ? 26 : 14;
      if (st.phase === "play" && st.roundTime > shrinkAt - 2.5 && st.roundTime < shrinkAt + 1.5) {
        ctx.font = `800 ${24 * k0}px "PingFang SC", sans-serif`;
        ctx.fillStyle = "#ff8aab";
        ctx.fillText("冰台开始缩小", w / 2, h - 30 * k0);
      }
      if (fx.banner && st.phase === "roundEnd") {
        const k = Math.min(1, fx.banner.t / 0.4);
        ctx.save();
        ctx.translate(w / 2, cy - 30 * k0);
        ctx.scale(easeOutBack(k), easeOutBack(k));
        const fs = Math.min(64 * k0, (w * 0.9) / Math.max(4, fx.banner.text.length));
        bigText(fx.banner.text, 0, 0, fs, fx.banner.color, 10 * k0);
        bigText(fx.banner.sub, 0, fs * 0.95, 26 * k0, "#ffffff", 6 * k0);
        ctx.restore();
      }
    }

    function reset() { vis.clear(); fx.particles = []; fx.sparks = []; fx.texts = []; fx.rings = []; fx.banner = null; fx.trauma = 0; fx.zoom = 0; }

    resize();
    return {
      resize, frame, handle, reset, unlockAudio, beep, fx,
      get hitStop() { return fx.hitStop; },
      setMe(id) { o.meId = id; },
      setInset(top) { o.topInset = top; resize(); },
    };
  }

  root.ArenaRender = { create };
})(typeof globalThis !== "undefined" ? globalThis : this);
