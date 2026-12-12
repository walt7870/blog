// 画图猜词：只在服务器上运行的回合制玩法。词库和当前答案只在这里，
// 页面拿到 publicState（所有人一样，答案只给提示格）和 privateState（画的人和已猜中的人才有答案）。
// 猜中的那句话不会广播，只广播“谁猜中了”。服务器周期性调用 tick()，按截止时间推进。

export const DRAW_CFG = {
  MIN_PLAYERS: 2,
  CHOOSE_MS: 15_000,       // 画的人从 3 个词里选一个，超时随机选
  DRAW_MS: 80_000,         // 每一笔的时限
  REVEAL_MS: 5_000,        // 公布答案停留
  OFFLINE_SKIP_MS: 8_000,  // 画的人掉线这么久就跳过这一笔
  GUESS_MAX: 16,           // 一次猜测最多字数
  CHAT_KEEP: 40,           // 公共消息保留条数
  MAX_OP_POINTS: 150,      // 一次笔画消息最多点数
  MAX_POINTS: 12_000,      // 一张画最多点数
  MAX_STROKES: 400,
  COLORS: 9,               // 8 色 + 橡皮
  WIDTHS: 3,
};

const clean = (raw, max) => [...String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim()].slice(0, max).join('');
const norm = (s) => String(s).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');

/**
 * @param {{ words: Record<string, {name: string, words: string[]}>, rand?: () => number, now?: () => number, cfg?: Partial<typeof DRAW_CFG> }} o
 */
export function createDraw(o) {
  const C = { ...DRAW_CFG, ...(o.cfg || {}) };
  const rand = o.rand || Math.random;
  const now = o.now || Date.now;
  const words = o.words;
  const cats = Object.keys(words);

  /** @type {Map<string, {id: string, name: string, online: boolean, offSince: number, score: number, inGame: boolean, left: boolean, gained: number, note: string, noteN: number}>} */
  const players = new Map();
  const used = new Set();
  const g = {
    phase: 'lobby', cat: 'all', laps: 1, games: 0,
    turns: [], turn: -1, turnNo: 0, drawer: '', options: [], word: '', wordCat: '',
    deadline: 0, turnStart: 0, shown: [], hintAt: [], solved: new Map(), chat: [], seq: 0,
    strokes: [], points: 0, result: null,
  };

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const online = () => [...players.values()].filter((p) => p.online);
  const guessers = () => [...players.values()].filter((p) => p.inGame && p.online && !p.left && p.id !== g.drawer);

  function addPlayer(id, name) {
    if (players.has(id)) return;
    // 对局中加入的人直接参与猜，下一局再排进画的顺序
    const live = g.phase !== 'lobby' && g.phase !== 'over';
    players.set(id, { id, name, online: true, offSince: 0, score: 0, inGame: live, left: false, gained: 0, note: '', noteN: 0 });
  }
  function setOnline(id, on, name) {
    const p = players.get(id);
    if (!p) return;
    p.online = on;
    p.offSince = on ? 0 : now();
    if (name) p.name = name;
  }

  function post(m) {
    g.chat.push({ n: ++g.seq, tn: g.turnNo, ...m });
    if (g.chat.length > C.CHAT_KEEP) g.chat.splice(0, g.chat.length - C.CHAT_KEEP);
  }

  function chooseOptions() {
    const pool = (g.cat === 'all' ? cats : [g.cat]).flatMap((c) => words[c].words.map((w) => ({ c, w })));
    let fresh = pool.filter((x) => !used.has(x.w));
    if (fresh.length < 3) { for (const x of pool) used.delete(x.w); fresh = pool; }
    const out = [];
    for (const x of shuffle([...fresh])) {
      if (out.length >= 3) break;
      if (!out.some((y) => y.w === x.w)) out.push(x);
    }
    return out;
  }

  function start() {
    if (g.phase !== 'lobby' && g.phase !== 'over') return 'phase';
    for (const [id, p] of players) if (p.left) players.delete(id);
    const list = online();
    if (list.length < C.MIN_PLAYERS) return 'few';
    for (const p of players.values()) { p.inGame = p.online; p.gained = 0; p.note = ''; }
    const order = shuffle(list.map((p) => p.id));
    g.turns = [];
    for (let i = 0; i < g.laps; i++) g.turns.push(...order);
    g.turn = -1; g.chat = []; g.result = null; g.games++;
    nextTurn();
    return '';
  }

  function nextTurn() {
    g.turn++;
    // 已离开的人跳过
    while (g.turn < g.turns.length && players.get(g.turns[g.turn])?.left !== false) g.turn++;
    if (g.turn >= g.turns.length) return finish();
    g.turnNo++;
    g.drawer = g.turns[g.turn];
    g.options = chooseOptions();
    g.word = ''; g.wordCat = ''; g.shown = []; g.hintAt = [];
    g.solved = new Map(); g.strokes = []; g.points = 0; g.result = null;
    for (const p of players.values()) { p.gained = 0; p.note = ''; }
    g.phase = 'choose';
    g.turnStart = now();
    g.deadline = g.turnStart + C.CHOOSE_MS;
  }

  function choose(id, i) {
    if (g.phase !== 'choose' || id !== g.drawer) return 'turn';
    const x = g.options[i];
    if (!x) return 'pick';
    g.word = x.w; g.wordCat = words[x.c].name;
    used.add(x.w);
    g.options = [];
    const chars = [...g.word];
    g.shown = chars.map(() => false);
    // 提示：时间过半揭一个字，过四分之三再揭一个；两个字的词只在七成时揭一个
    const idx = shuffle(chars.map((_, k) => k).filter((k) => /\S/.test(chars[k])));
    g.hintAt = chars.length <= 2 ? [{ at: 0.7, k: idx[0] }]
      : chars.length === 3 ? [{ at: 0.5, k: idx[0] }]
      : [{ at: 0.5, k: idx[0] }, { at: 0.75, k: idx[1] }];
    g.phase = 'draw';
    g.turnStart = now();
    g.deadline = g.turnStart + C.DRAW_MS;
    post({ k: 'sys', text: 'start' });
    return '';
  }

  function guess(id, raw) {
    if (g.phase !== 'draw') return 'phase';
    const p = players.get(id);
    if (!p || !p.inGame || p.left) return 'out';
    if (id === g.drawer) return 'drawer';
    if (g.solved.has(id)) return 'solved';
    const text = clean(raw, C.GUESS_MAX);
    if (!text) return 'empty';
    const t = norm(text), w = norm(g.word);
    if (w && t.includes(w)) {
      const frac = Math.max(0, (g.deadline - now()) / C.DRAW_MS);
      const pts = 4 + Math.round(6 * frac) + (g.solved.size === 0 ? 2 : 0);
      g.solved.set(id, pts);
      p.score += pts; p.gained = pts;
      const d = players.get(g.drawer);
      if (d) { d.score += 2; d.gained += 2; }
      post({ k: 'ok', id });
      if (!guessers().some((q) => !g.solved.has(q.id))) endTurn();
      return '';
    }
    post({ k: 'g', id, text });
    // 差一点：只告诉本人
    const wc = [...w], hit = wc.filter((ch) => t.includes(ch)).length;
    if (wc.length >= 2 && t.length <= wc.length + 2 && hit >= Math.max(1, wc.length - 1)) { p.note = 'close'; p.noteN++; }
    return '';
  }

  function endTurn(reason = '') {
    const d = players.get(g.drawer);
    g.result = {
      word: g.word, cat: g.wordCat, drawer: g.drawer, reason,
      solved: [...g.solved].map(([id, pts]) => ({ id, pts })), drawerPts: d ? d.gained : 0,
    };
    g.phase = 'reveal';
    g.deadline = now() + C.REVEAL_MS;
  }

  function finish() {
    g.phase = 'over';
    g.deadline = 0; g.drawer = ''; g.word = ''; g.options = [];
  }

  function leave(id) {
    const p = players.get(id);
    if (!p) return;
    if (g.phase === 'lobby' || g.phase === 'over' || !p.inGame) { players.delete(id); return; }
    p.left = true; p.online = false;
    if (id === g.drawer) {
      if (g.phase === 'choose') nextTurn();
      else if (g.phase === 'draw') endTurn('left');
    } else if (g.phase === 'draw' && g.solved.size && !guessers().some((q) => !g.solved.has(q.id))) endTurn();
    if (g.phase !== 'over' && [...players.values()].filter((q) => q.inGame && !q.left).length < C.MIN_PLAYERS) finish();
  }

  /** 推进计时；有变化返回 true */
  function tick() {
    const t = now();
    const d = players.get(g.drawer);
    const gone = d && !d.online && d.offSince && t - d.offSince >= C.OFFLINE_SKIP_MS;
    if (g.phase === 'choose') {
      if (gone) { nextTurn(); return true; }
      if (t >= g.deadline) { choose(g.drawer, Math.floor(rand() * g.options.length)); return true; }
    } else if (g.phase === 'draw') {
      if (gone) { endTurn('offline'); return true; }
      if (t >= g.deadline) { endTurn('time'); return true; }
      const frac = (t - g.turnStart) / C.DRAW_MS;
      let changed = false;
      for (const h of g.hintAt) if (!g.shown[h.k] && frac >= h.at) { g.shown[h.k] = true; changed = true; }
      return changed;
    } else if (g.phase === 'reveal') {
      if (t >= g.deadline) { nextTurn(); return true; }
    }
    return false;
  }

  // 笔画：只收画的人在作画阶段发来的整数坐标（0–1000），校验后返回要转发给其他人的内容
  function ink(id, msg) {
    if (g.phase !== 'draw' || id !== g.drawer) return null;
    const o = msg.o;
    if (o === 'u') { if (!g.strokes.length) return null; g.points -= g.strokes.pop().p.length / 2; return { o }; }
    if (o === 'x') { if (!g.strokes.length) return null; g.strokes = []; g.points = 0; return { o }; }
    if (o !== 's' && o !== 'a') return null;
    const raw = Array.isArray(msg.p) ? msg.p : [];
    if (!raw.length || raw.length % 2 || raw.length > C.MAX_OP_POINTS * 2) return null;
    const p = raw.map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))));
    if (g.points + p.length / 2 > C.MAX_POINTS) return null;
    if (o === 's') {
      if (g.strokes.length >= C.MAX_STROKES) return null;
      const c = Math.max(0, Math.min(C.COLORS - 1, Math.floor(Number(msg.c) || 0)));
      const w = Math.max(0, Math.min(C.WIDTHS - 1, Math.floor(Number(msg.w) || 0)));
      g.strokes.push({ c, w, p });
      g.points += p.length / 2;
      return { o, c, w, p };
    }
    const last = g.strokes[g.strokes.length - 1];
    if (!last) return null;
    last.p.push(...p);
    g.points += p.length / 2;
    return { o, p };
  }
  function board() { return { n: g.turnNo, strokes: g.phase === 'draw' || g.phase === 'reveal' ? g.strokes : [] }; }

  function command(id, msg, isOwner) {
    const setup = g.phase === 'lobby' || g.phase === 'over';
    if (msg.c === 'start') return isOwner ? start() : 'owner';
    if (msg.c === 'lobby') {
      if (!isOwner) return 'owner';
      for (const [pid, p] of players) if (p.left) players.delete(pid);
      for (const p of players.values()) { p.inGame = false; p.gained = 0; }
      g.phase = 'lobby'; g.deadline = 0; g.result = null; g.chat = []; g.drawer = ''; g.word = ''; g.strokes = []; g.points = 0;
      return '';
    }
    if (msg.c === 'cat') {
      if (!isOwner || !setup) return 'owner';
      const c = String(msg.cat || '');
      if (c !== 'all' && !words[c]) return 'cat';
      g.cat = c;
      return '';
    }
    if (msg.c === 'laps') {
      if (!isOwner || !setup) return 'owner';
      const n = Math.floor(Number(msg.n));
      if (!(n >= 1 && n <= 3)) return 'laps';
      g.laps = n;
      return '';
    }
    if (msg.c === 'pick') return choose(id, Math.floor(Number(msg.i)));
    if (msg.c === 'guess') return guess(id, msg.text);
    return 'cmd';
  }

  function publicState() {
    const reveal = g.phase === 'reveal';
    const live = g.phase === 'choose' || g.phase === 'draw' || reveal;
    return {
      phase: g.phase, cat: g.cat, laps: g.laps, games: g.games,
      turn: live ? g.turn + 1 : 0, turns: g.turns.length, turnNo: g.turnNo, drawer: live ? g.drawer : '',
      left: g.deadline ? Math.max(0, g.deadline - now()) : 0,
      // 提示格：只给字数和已揭开的字；词的分类在选好词之后给
      hint: g.phase === 'draw' ? [...g.word].map((ch, k) => (g.shown[k] || !/\S/.test(ch) ? ch : '')) : [],
      wordCat: g.phase === 'draw' ? g.wordCat : '',
      canStart: online().length >= C.MIN_PLAYERS ? 1 : 0, minPlayers: C.MIN_PLAYERS, guessMax: C.GUESS_MAX,
      cats: [{ key: 'all', name: '全部' }, ...cats.map((k) => ({ key: k, name: words[k].name }))],
      players: [...players.values()].map((p) => ({
        id: p.id, name: p.name, online: p.online, score: p.score, inGame: p.inGame, left: p.left,
        solved: live && g.solved.has(p.id) ? 1 : 0, gained: live ? p.gained : 0,
      })),
      chat: g.chat,
      result: reveal ? g.result : null,
    };
  }

  // 画的人选词时拿到 3 个候选，作画时拿到答案；猜中的人也能看到答案
  function privateState(id) {
    const p = players.get(id);
    const me = { word: '', options: [], note: p?.note || '', noteN: p?.noteN || 0 };
    if (!p) return me;
    if (g.phase === 'choose' && id === g.drawer) me.options = g.options.map((x) => ({ w: x.w, cat: words[x.c].name }));
    if (g.phase === 'draw' && (id === g.drawer || g.solved.has(id))) me.word = g.word;
    return me;
  }

  return {
    players, cfg: C,
    get phase() { return g.phase; },
    addPlayer, setOnline, leave, command, tick, publicState, privateState, ink, board,
    _debug: () => g,
  };
}
