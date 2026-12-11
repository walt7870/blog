// 博客知识抢答：只在服务器上运行的限时作答玩法。题目出自博客文章，
// 正确答案、讲解和出处在公布前只存在这里，页面只拿到题面和打乱后的选项。
// 不依赖计时器：服务器周期性调用 tick()，按截止时间推进。

export const QUIZ_CFG = {
  MIN_PLAYERS: 1,          // 一个人也能练；人多了比分数
  ANSWER_MS: 15_000,       // 每题作答时限
  REVEAL_MS: 8_000,        // 公布答案与讲解停留
  COUNTS: [5, 10, 15],     // 房主可选的题数
  COUNT: 10,
  BASE: 100,               // 答对基础分
  SPEED: 50,               // 用时奖励上限：按剩余时间比例给
};

/**
 * @param {{ bank: Record<string, {name: string, items: {q: string, o: string[], why: string, src: string, t: string}[]}>, rand?: () => number, now?: () => number, cfg?: Partial<typeof QUIZ_CFG> }} o
 */
export function createQuiz(o) {
  const C = { ...QUIZ_CFG, ...(o.cfg || {}) };
  const rand = o.rand || Math.random;
  const now = o.now || Date.now;
  const bank = o.bank;
  const cats = Object.keys(bank);

  /** @type {Map<string, {id: string, name: string, online: boolean, score: number, right: number, inGame: boolean, left: boolean, wins: number, marks: number[]}>} */
  const players = new Map();
  const used = new Set();
  const g = {
    phase: 'lobby', cat: 'all', count: C.COUNT, idx: 0, total: 0, deadline: 0, qStart: 0, games: 0,
    list: [], cur: null, answers: new Map(), history: [],
  };

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const ready = () => [...players.values()].filter((p) => p.online).length;
  const playing = () => [...players.values()].filter((p) => p.inGame && !p.left);
  const key = (c, i) => `${c}:${i}`;

  function addPlayer(id, name) {
    if (players.has(id)) return;
    players.set(id, { id, name, online: true, score: 0, right: 0, inGame: false, left: false, wins: 0, marks: [] });
  }
  function setOnline(id, on, name) {
    const p = players.get(id);
    if (!p) return;
    p.online = on;
    if (name) p.name = name;
  }

  // 本房间做过的题不再出，整个题库做完再循环；同一局里不同文章尽量分散
  function chooseList(n) {
    const pool = (g.cat === 'all' ? cats : [g.cat]).flatMap((c) => bank[c].items.map((_, i) => ({ c, i })));
    let fresh = pool.filter((x) => !used.has(key(x.c, x.i)));
    if (fresh.length < n) { for (const x of pool) used.delete(key(x.c, x.i)); fresh = pool.slice(); }
    shuffle(fresh);
    const out = [];
    const srcs = new Set();
    for (const x of fresh) { if (out.length >= n) break; const s = bank[x.c].items[x.i].src; if (!srcs.has(s)) { srcs.add(s); out.push(x); } }
    for (const x of fresh) { if (out.length >= n) break; if (!out.includes(x)) out.push(x); }
    for (const x of out) used.add(key(x.c, x.i));
    return out;
  }

  function start() {
    if (g.phase !== 'lobby' && g.phase !== 'over') return 'phase';
    for (const [id, p] of players) if (p.left) players.delete(id);
    if (ready() < C.MIN_PLAYERS) return 'few';
    for (const p of players.values()) { p.score = 0; p.right = 0; p.inGame = false; p.marks = []; }
    g.list = chooseList(g.count);
    g.total = g.list.length;
    g.idx = -1;
    g.history = [];
    g.games++;
    nextQuestion();
    return '';
  }

  function nextQuestion() {
    g.idx++;
    if (g.idx >= g.total) return finish();
    // 在线的人都从这一题起参加；中途进房的人从下一题开始答
    for (const p of players.values()) if (p.online && !p.left && !p.inGame) { p.inGame = true; p.marks = Array(g.idx).fill(-1); }
    const x = g.list[g.idx];
    const it = bank[x.c].items[x.i];
    const order = shuffle([0, 1, 2, 3]);   // 题库里正确选项写在第一个，出题时打乱
    g.cur = { cat: x.c, q: it.q, o: order.map((k) => it.o[k]), ans: order.indexOf(0), why: it.why, src: it.src, t: it.t };
    g.answers = new Map();
    g.phase = 'question';
    g.qStart = now();
    g.deadline = g.qStart + C.ANSWER_MS;
  }

  function answer(id, choice) {
    if (g.phase !== 'question') return 'phase';
    const p = players.get(id);
    if (!p?.inGame || p.left) return 'out';
    if (g.answers.has(id)) return 'done';   // 第一次作答为准，不能改
    const c = Number(choice);
    if (!Number.isInteger(c) || c < 0 || c > 3) return 'choice';
    const t = now();
    const ok = c === g.cur.ans;
    const frac = Math.max(0, Math.min(1, (g.deadline - t) / C.ANSWER_MS));
    const gain = ok ? C.BASE + Math.round(C.SPEED * frac) : 0;
    g.answers.set(id, { c, ok, gain, ms: t - g.qStart });
    if (allAnswered()) reveal();
    return '';
  }
  // 在线的参赛者都答了就提前公布；掉线的人不等
  const allAnswered = () => playing().every((p) => g.answers.has(p.id) || !p.online);

  function reveal() {
    const dist = [0, 0, 0, 0];
    for (const a of g.answers.values()) dist[a.c]++;
    for (const p of playing()) {
      const a = g.answers.get(p.id);
      if (a?.ok) { p.score += a.gain; p.right++; }
      p.marks.push(a ? (a.ok ? 1 : 0) : -1);
    }
    g.cur.dist = dist;
    g.history.push({ q: g.cur.q, a: g.cur.o[g.cur.ans], why: g.cur.why, src: g.cur.src, t: g.cur.t });
    g.phase = 'reveal';
    g.deadline = now() + C.REVEAL_MS;
  }

  function finish() {
    g.phase = 'over';
    g.deadline = 0;
    g.cur = null;
    const list = playing();
    const top = Math.max(0, ...list.map((p) => p.score));
    // 多人局才记胜场；同分并列都算
    if (list.length > 1 && top > 0) for (const p of list) if (p.score === top) p.wins++;
  }

  function leave(id) {
    const p = players.get(id);
    if (!p) return;
    if (g.phase === 'lobby' || g.phase === 'over' || !p.inGame) { players.delete(id); return; }
    p.left = true; p.online = false;
    if (g.phase === 'question' && allAnswered()) reveal();
  }

  /** 推进计时；有变化返回 true */
  function tick() {
    const t = now();
    if (g.phase === 'question' && t >= g.deadline) { reveal(); return true; }
    if (g.phase === 'reveal' && t >= g.deadline) { nextQuestion(); return true; }
    return false;
  }

  function command(id, msg, isOwner) {
    if (msg.c === 'ans') return answer(id, msg.i);
    if (msg.c === 'start') return isOwner ? start() : 'owner';
    const idle = g.phase === 'lobby' || g.phase === 'over';
    if (msg.c === 'lobby') {
      if (!isOwner) return 'owner';
      for (const [pid, p] of players) if (p.left) players.delete(pid);
      for (const p of players.values()) p.inGame = false;
      g.phase = 'lobby'; g.deadline = 0; g.cur = null;
      return '';
    }
    if (msg.c === 'cat') {
      if (!isOwner || !idle) return 'owner';
      const c = String(msg.cat || '');
      if (c !== 'all' && !Object.hasOwn(bank, c)) return 'cat';
      g.cat = c;
      return '';
    }
    if (msg.c === 'count') {
      if (!isOwner || !idle) return 'owner';
      const n = Number(msg.n);
      if (!C.COUNTS.includes(n)) return 'count';
      g.count = n;
      return '';
    }
    return 'cmd';
  }

  /** 所有人看到的一样：作答中只公布谁答了，不带答案、讲解和出处 */
  function publicState() {
    const asking = g.phase === 'question';
    const shown = g.phase === 'reveal';
    const cur = g.cur;
    return {
      phase: g.phase, cat: g.cat, count: g.count, counts: C.COUNTS, idx: g.idx, total: g.total, games: g.games,
      left: g.deadline ? Math.max(0, g.deadline - now()) : 0, answerMs: C.ANSWER_MS,
      canStart: ready() >= C.MIN_PLAYERS ? 1 : 0, minPlayers: C.MIN_PLAYERS,
      cats: [{ key: 'all', name: '全部', n: cats.reduce((s, c) => s + bank[c].items.length, 0) },
        ...cats.map((k) => ({ key: k, name: bank[k].name, n: bank[k].items.length }))],
      question: cur && (asking || shown) ? {
        cat: bank[cur.cat].name, q: cur.q, o: cur.o,
        ...(shown ? { a: cur.ans, why: cur.why, src: cur.src, t: cur.t, dist: cur.dist } : {}),
      } : null,
      players: [...players.values()].map((p) => {
        const a = shown ? g.answers.get(p.id) : null;
        return {
          id: p.id, name: p.name, online: p.online, score: p.score, right: p.right, wins: p.wins, inGame: p.inGame, left: p.left,
          answered: (asking || shown) && g.answers.has(p.id) ? 1 : 0,
          ...(shown && p.inGame ? { ok: a?.ok ? 1 : 0, gain: a?.gain || 0 } : {}),
        };
      }),
      history: g.phase === 'over' ? g.history : [],
    };
  }

  /** 只给本人：自己选了哪个（刷新后恢复）、每题对错 */
  function privateState(id) {
    const p = players.get(id);
    if (!p) return { pick: -1, marks: [] };
    const a = g.phase === 'question' || g.phase === 'reveal' ? g.answers.get(id) : null;
    return { pick: a ? a.c : -1, marks: p.marks };
  }

  return {
    players, cfg: C,
    get phase() { return g.phase; },
    addPlayer, setOnline, leave, command, tick, publicState, privateState,
    _debug: () => g,
  };
}
