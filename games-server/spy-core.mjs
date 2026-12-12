// 词语卧底：只在服务器上运行的回合制玩法。词库、谁是卧底都只在这里，
// 页面只拿到 publicState（所有人一样）和 privateState（只有自己的词）。
// 不依赖计时器：服务器周期性调用 tick()，按截止时间推进。

export const SPY_CFG = {
  MIN_PLAYERS: 3,
  SPEAK_MS: 60_000,       // 每人描述时限
  VOTE_MS: 45_000,        // 投票时限
  REVEAL_MS: 6_000,       // 公布出局结果停留
  OFFLINE_SKIP_MS: 4_000, // 轮到的人不在线，等这么久就跳过
  SAY_MAX: 20,            // 描述最多字数
};

const clean = (raw, max) => [...String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim()].slice(0, max).join('');

/**
 * @param {{ words: Record<string, {name: string, pairs: string[][]}>, rand?: () => number, now?: () => number, cfg?: Partial<typeof SPY_CFG> }} o
 */
export function createSpy(o) {
  const C = { ...SPY_CFG, ...(o.cfg || {}) };
  const rand = o.rand || Math.random;
  const now = o.now || Date.now;
  const words = o.words;
  const cats = Object.keys(words);

  /** @type {Map<string, {id: string, name: string, online: boolean, score: number, inGame: boolean, alive: boolean, spy: boolean, word: string, left: boolean}>} */
  const players = new Map();
  const used = new Set();
  const outs = new Set();   // 本局被投出局的人：公布身份；中途离开的人不公布
  const g = {
    phase: 'lobby', cat: 'all', round: 0, maxRounds: 0, order: [], turn: 0, deadline: 0, turnStart: 0,
    says: [], votes: new Map(), result: null, winner: '', pair: ['', ''], games: 0,
  };

  const inGame = () => [...players.values()].filter((p) => p.inGame);
  const alive = () => inGame().filter((p) => p.alive);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const ready = () => [...players.values()].filter((p) => p.online).length;

  function addPlayer(id, name) {
    if (players.has(id)) return;
    players.set(id, { id, name, online: true, score: 0, inGame: false, alive: false, spy: false, word: '', left: false });
  }
  function setOnline(id, on, name) {
    const p = players.get(id);
    if (!p) return;
    p.online = on;
    if (name) p.name = name;
  }

  function choosePair() {
    const pool = (g.cat === 'all' ? cats : [g.cat]).flatMap((c) => words[c].pairs.map((pr) => ({ c, pr })));
    let fresh = pool.filter((x) => !used.has(x.pr.join('|')));
    if (!fresh.length) { for (const x of pool) used.delete(x.pr.join('|')); fresh = pool; }
    const x = pick(fresh);
    used.add(x.pr.join('|'));
    return rand() < 0.5 ? [x.pr[0], x.pr[1]] : [x.pr[1], x.pr[0]];   // [平民词, 卧底词]
  }

  function start() {
    if (g.phase !== 'lobby' && g.phase !== 'over') return 'phase';
    for (const [id, p] of players) if (p.left) players.delete(id);
    const list = [...players.values()].filter((p) => p.online);
    if (list.length < C.MIN_PLAYERS) return 'few';
    const spies = list.length >= 7 ? 2 : 1;
    g.pair = choosePair();
    const roles = shuffle(list.map((_, i) => i < spies));
    for (const p of players.values()) { p.inGame = false; p.alive = false; p.spy = false; p.word = ''; }
    list.forEach((p, i) => { p.inGame = true; p.alive = true; p.spy = roles[i]; p.word = p.spy ? g.pair[1] : g.pair[0]; });
    outs.clear();
    g.round = 0; g.maxRounds = list.length; g.says = []; g.result = null; g.winner = ''; g.games++;
    nextRound();
    return '';
  }

  function nextRound() {
    g.round++;
    const order = alive().map((p) => p.id);
    const k = Math.floor(rand() * order.length);
    g.order = [...order.slice(k), ...order.slice(0, k)];   // 每轮从随机一人开始，按座位顺序
    g.turn = 0;
    g.phase = 'speak';
    g.votes = new Map();
    g.result = null;
    beginTurn();
  }
  function beginTurn() {
    while (g.turn < g.order.length && !players.get(g.order[g.turn])?.alive) g.turn++;
    if (g.turn >= g.order.length) { g.phase = 'vote'; g.deadline = now() + C.VOTE_MS; return; }
    g.turnStart = now();
    g.deadline = g.turnStart + C.SPEAK_MS;
  }
  function speaker() { return g.phase === 'speak' ? g.order[g.turn] : ''; }

  function say(id, raw, skipped = false) {
    if (g.phase !== 'speak' || speaker() !== id) return 'turn';
    const p = players.get(id);
    const text = skipped ? '' : clean(raw, C.SAY_MAX);
    if (text && text.includes(p.word)) return 'own-word';
    g.says.push({ r: g.round, id, text, skip: skipped ? 1 : 0 });
    g.turn++;
    beginTurn();
    return '';
  }

  function vote(id, target) {
    if (g.phase !== 'vote') return 'phase';
    const p = players.get(id);
    if (!p?.alive) return 'out';
    if (target) {
      const t = players.get(target);
      if (!t?.alive || target === id) return 'target';
    }
    g.votes.set(id, target || '');
    if (alive().every((q) => g.votes.has(q.id) || !q.online)) tally();
    return '';
  }

  function tally() {
    const count = new Map();
    for (const t of g.votes.values()) if (t) count.set(t, (count.get(t) || 0) + 1);
    const max = Math.max(0, ...count.values());
    const top = [...count].filter(([, n]) => n === max).map(([id]) => id);
    const out = max > 0 && top.length === 1 ? top[0] : '';
    if (out) { players.get(out).alive = false; outs.add(out); }
    g.result = { out, spy: out ? players.get(out).spy : false, tie: max > 0 && top.length > 1 ? top : [],
      votes: Object.fromEntries(g.votes), round: g.round };
    g.phase = 'reveal';
    g.deadline = now() + C.REVEAL_MS;
  }

  function endCheck(roundOver = true) {
    const a = alive();
    const spies = a.filter((p) => p.spy).length;
    const civ = a.length - spies;
    if (spies === 0) return 'civ';
    if (spies >= civ) return 'spy';
    if (roundOver && g.round >= g.maxRounds) return 'spy';   // 轮数用完卧底还在：卧底藏住了
    return '';
  }
  function finish(winner) {
    g.phase = 'over';
    g.winner = winner;
    g.deadline = 0;
    for (const p of inGame()) if (p.spy === (winner === 'spy')) p.score += winner === 'spy' ? 3 : 1;
  }

  function leave(id) {
    const p = players.get(id);
    if (!p) return;
    if (g.phase === 'lobby' || g.phase === 'over' || !p.inGame) { players.delete(id); return; }
    p.left = true; p.online = false;
    if (!p.alive) return;
    p.alive = false;
    g.votes.delete(id);
    for (const [v, t] of g.votes) if (t === id) g.votes.delete(v);
    const w = endCheck(false);
    if (w) return finish(w);
    if (g.phase === 'speak' && speaker() === id) { g.turn++; beginTurn(); }
    else if (g.phase === 'vote' && alive().every((q) => g.votes.has(q.id) || !q.online)) tally();
  }

  /** 推进计时；有变化返回 true */
  function tick() {
    const t = now();
    if (g.phase === 'speak') {
      const p = players.get(speaker());
      if (t >= g.deadline || (p && !p.online && t - g.turnStart >= C.OFFLINE_SKIP_MS)) { say(p.id, '', true); return true; }
    } else if (g.phase === 'vote') {
      if (t >= g.deadline) { tally(); return true; }
    } else if (g.phase === 'reveal') {
      if (t >= g.deadline) {
        const w = endCheck();
        if (w) finish(w); else nextRound();
        return true;
      }
    }
    return false;
  }

  function command(id, msg, isOwner) {
    if (msg.c === 'start') return isOwner ? start() : 'owner';
    if (msg.c === 'lobby') {
      if (!isOwner) return 'owner';
      for (const [pid, p] of players) if (p.left) players.delete(pid);
      for (const p of players.values()) { p.inGame = false; p.alive = false; p.spy = false; p.word = ''; }
      g.phase = 'lobby'; g.deadline = 0; g.result = null; g.says = [];
      return '';
    }
    if (msg.c === 'cat') {
      if (!isOwner || g.phase !== 'lobby' && g.phase !== 'over') return 'owner';
      const c = String(msg.cat || '');
      if (c !== 'all' && !words[c]) return 'cat';
      g.cat = c;
      return '';
    }
    if (msg.c === 'say') return say(id, msg.text);
    if (msg.c === 'vote') return vote(id, typeof msg.target === 'string' ? msg.target : '');
    return 'cmd';
  }

  /** 所有人看到的一样：不含任何人的词和身份，结束后才公布 */
  function publicState() {
    const over = g.phase === 'over';
    const voting = g.phase === 'vote';
    return {
      phase: g.phase, cat: g.cat, round: g.round, maxRounds: g.maxRounds, speaker: speaker(),
      left: g.deadline ? Math.max(0, g.deadline - now()) : 0, games: g.games,
      canStart: ready() >= C.MIN_PLAYERS ? 1 : 0, minPlayers: C.MIN_PLAYERS, sayMax: C.SAY_MAX,
      cats: [{ key: 'all', name: '全部' }, ...cats.map((k) => ({ key: k, name: words[k].name }))],
      players: [...players.values()].map((p) => ({
        id: p.id, name: p.name, online: p.online, score: p.score, inGame: p.inGame, alive: p.alive, left: p.left,
        voted: voting && g.votes.has(p.id) ? 1 : 0,
        // 出局的人公布身份（标准玩法），结束时全部公布
        role: over && p.inGame ? (p.spy ? 'spy' : 'civ') : (outs.has(p.id) ? (p.spy ? 'spy' : 'civ') : ''),
        word: over && p.inGame ? p.word : '',
      })),
      says: g.says,
      result: g.result,
      winner: g.winner,
      words: over ? { civ: g.pair[0], spy: g.pair[1] } : null,
    };
  }

  function privateState(id) {
    const p = players.get(id);
    if (!p || !p.inGame || g.phase === 'lobby') return { word: '' };
    return { word: p.word };
  }

  return {
    players, cfg: C,
    get phase() { return g.phase; },
    addPlayer, setOnline, leave, command, tick, publicState, privateState,
    _debug: () => g,
  };
}
