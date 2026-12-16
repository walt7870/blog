// 派对游戏房间服务。两种房间：
// - 大屏房间（screen）：大屏页面在浏览器里运行玩法，本服务只按房间码转发大屏与手机的消息。
// - 手机房间（phone）：好友各自用手机玩，没有大屏。玩法由本服务运行 games/js/arena-core.js，
//   以 20 Hz 把快照推给每部手机。开房人去微信转发时页面会进后台，模拟放在服务端才不会停。
// 房间只存在内存里，不保存任何账号或成绩。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { WebSocketServer } from 'ws';
import { createSpy } from './spy-core.mjs';
import { createDraw } from './draw-core.mjs';
import { createQuiz } from './quiz-core.mjs';

// 与页面共用同一份模拟核心：发布目录里与本文件同级，仓库里在 ../games/js/
const HERE = dirname(fileURLToPath(import.meta.url));
const CORE_PATH = [process.env.ARENA_CORE, join(HERE, 'arena-core.js'), join(HERE, '../games/js/arena-core.js')]
  .find((p) => p && existsSync(p));
vm.runInThisContext(readFileSync(CORE_PATH, 'utf8'), { filename: CORE_PATH });
const { createArena } = globalThis.ArenaCore;
// 仅本机开发模式可用：缩短对局，方便自动化检查跑完整场
const DEV_ARENA_CFG = process.env.DEV_STATIC && process.env.ARENA_CFG ? JSON.parse(process.env.ARENA_CFG) : undefined;
// 词语卧底：词库只在服务器上，页面拿不到
const SPY_WORDS = JSON.parse(readFileSync(join(HERE, 'spy-words.json'), 'utf8'));
const DEV_SPY_CFG = process.env.DEV_STATIC && process.env.SPY_CFG ? JSON.parse(process.env.SPY_CFG) : undefined;
// 画图猜词：同样只在服务器上出词
const DRAW_WORDS = JSON.parse(readFileSync(join(HERE, 'draw-words.json'), 'utf8'));
const DEV_DRAW_CFG = process.env.DEV_STATIC && process.env.DRAW_CFG ? JSON.parse(process.env.DRAW_CFG) : undefined;
// 博客知识抢答：题库带答案和讲解，也只在服务器上
const QUIZ_BANK = JSON.parse(readFileSync(join(HERE, 'quiz-questions.json'), 'utf8'));
const DEV_QUIZ_CFG = process.env.DEV_STATIC && process.env.QUIZ_CFG ? JSON.parse(process.env.QUIZ_CFG) : undefined;
// 回合制玩法（不跑 60 Hz 模拟）：按 kind 创建，接口一致
const TURN_GAMES = {
  spy: () => createSpy({ words: SPY_WORDS, cfg: DEV_SPY_CFG }),
  draw: () => createDraw({ words: DRAW_WORDS, cfg: DEV_DRAW_CFG }),
  quiz: () => createQuiz({ bank: QUIZ_BANK, cfg: DEV_QUIZ_CFG }),
};

const PORT = Number(process.env.PORT || 18962);
const HOST = process.env.HOST || '127.0.0.1';
const WS_PATH = process.env.WS_PATH || '/party-ws';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://www.niuwancheng.cn')
  .split(',').map((s) => s.trim()).filter(Boolean);
const DEV_STATIC = process.env.DEV_STATIC ? resolve(process.env.DEV_STATIC) : '';

const MAX_ROOMS = 200;
const MAX_PLAYERS = 8;
const MAX_CONNECTIONS = 1000;
const MAX_PAYLOAD = 2048;            // 字节；正常消息都在 200 字节以内
const RATE_PER_SEC = 90;             // 每个手机连接每秒最多消息数，超出的直接丢弃
const HOST_RATE_PER_SEC = 400;       // 大屏要给 8 部手机发状态和振动，上限放宽
const HOST_GRACE_MS = 2 * 60_000;    // 大屏断线后保留房间，等待刷新重连
const ROOM_IDLE_MS = 30 * 60_000;    // 无任何消息的房间回收
const HEARTBEAT_MS = 20_000;
const MAX_PHONE_ROOMS = 30;          // 同时运行模拟的手机房间上限
const TICK_MS = 1000 / 60;
const SNAP_EVERY = 3;                // 60 Hz 模拟，每 3 步推一次快照（20 Hz）
const PHONE_EMPTY_PAUSE_MS = 30_000; // 对局中所有手机都断开这么久，回到大厅停止模拟
const PHONE_IDLE_PAUSE_MS = 90_000;  // 对局中这么久没有任何真人操作，回到大厅
const PHONE_EMPTY_CLOSE_MS = 10 * 60_000; // 所有手机断开这么久，关闭房间
const CREATE_PER_IP = 6;                // 每个来源 10 分钟内最多开 6 个手机房间，防脚本占满房间
const CREATE_WINDOW_MS = 10 * 60_000;
const PHONE_LOBBY_EMPTY_CLOSE_MS = 2 * 60_000; // 还没开过局、人全走了的房间，2 分钟就关
const CODE_ALPHABET = 'ACDEFHJKMNPRTUVWXY';   // 去掉容易认错的 B/8、O/0、I/1、S/5、G/6

/** @type {Map<string, Room>} */
const rooms = new Map();
let connections = 0;

/**
 * @typedef {{ code: string, hostKey: string, host: import('ws').WebSocket | null,
 *   players: Map<string, { ws: import('ws').WebSocket | null, name: string, token: string }>,
 *   lastActive: number, hostGoneAt: number }} Room
 */

function newCode() {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  return '';
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function cleanName(raw) {
  const name = String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim();
  return [...name].slice(0, 8).join('') || '玩家';
}

function closeRoom(room, reason) {
  for (const p of room.players.values()) {
    send(p.ws, { t: 'closed', reason });
    p.ws?.close(4000, 'room closed');
  }
  rooms.delete(room.code);
}

/* ---------------- 手机房间：服务端运行玩法 ---------------- */
function phoneRoster(room) {
  const A = room.arena;
  return {
    t: 'roster', code: room.code, mode: 'phone', phase: A.phase, round: A.round, owner: room.owner,
    bots: room.bots, canStart: A.canStart() ? 1 : 0, champion: A.championId, winPoints: A.winPoints(), game: A.mode,
    players: A.roster().map((p) => ({ ...p, seat: room.players.has(p.id) })),
  };
}
function broadcast(room, msg) {
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) if (p.ws && p.ws.readyState === 1) p.ws.send(data);
}
function pushRoster(room) { if (room.game) pushTurn(room); else broadcast(room, phoneRoster(room)); }
// 回合制玩法逐个发送：公共部分一样，私密部分（自己的词、答案）只发给本人。消息类型就是 kind
function pushTurn(room) {
  const s = room.game.publicState();
  for (const [id, p] of room.players) send(p.ws, { t: room.kind, code: room.code, owner: room.owner, s, me: room.game.privateState(id) });
}
function turnCommand(room, ws, msg) {
  const err = room.game.command(ws.playerId, msg, ws.playerId === room.owner);
  if (err) return send(ws, { t: `${room.kind}-err`, c: msg.c, reason: err });
  if (msg.c === 'start') room.started = true;
  pushTurn(room);
}
// 画图猜词的笔画：校验后转发给除画的人以外的所有人，不重发整份状态
function drawInk(room, ws, msg) {
  const op = room.game.ink(ws.playerId, msg);
  if (!op) return;
  const data = JSON.stringify({ t: 'ink', n: room.game.board().n, ...op });
  for (const [id, p] of room.players) if (id !== ws.playerId && p.ws && p.ws.readyState === 1) p.ws.send(data);
}
function phoneCommand(room, id, msg) {
  const A = room.arena;
  if (msg.c === 'start' && (A.phase === 'lobby' || A.phase === 'champion')) {
    A.bots = room.bots;
    if (A.phase === 'champion') A.backToLobby();
    if (A.startMatch()) { room.started = true; room.lastHumanInput = Date.now(); room.pending = []; }
  } else if (msg.c === 'lobby' && id === room.owner && A.phase !== 'lobby') {
    A.backToLobby();
  } else if (msg.c === 'game' && id === room.owner && A.phase === 'lobby') {
    A.setMode(String(msg.game || ''));
  } else if (msg.c === 'bots' && id === room.owner) {
    room.bots = !!msg.on;
  } else return;
  pushRoster(room);
}
const createLog = new Map();   // ip -> 最近开房时间
function createAllowed(ip) {
  if (DEV_STATIC) return true;   // 本机自动化检查会连续开很多房间
  const now = Date.now();
  const list = (createLog.get(ip) || []).filter((t) => now - t < CREATE_WINDOW_MS);
  if (list.length >= CREATE_PER_IP) { createLog.set(ip, list); return false; }
  list.push(now);
  createLog.set(ip, list);
  return true;
}
function createPhoneRoom(ws, msg) {
  if (!createAllowed(ws.ip)) return send(ws, { t: 'error', reason: 'too-many' });
  const active = [...rooms.values()].filter((r) => r.mode === 'phone').length;
  if (rooms.size >= MAX_ROOMS || active >= MAX_PHONE_ROOMS) return send(ws, { t: 'error', reason: 'busy' });
  const code = newCode();
  if (!code) return send(ws, { t: 'error', reason: 'busy' });
  // kind 缺省为擂台，兼容旧页面
  const kind = Object.hasOwn(TURN_GAMES, msg.kind) ? msg.kind : 'arena';
  const room = { mode: 'phone', kind, code, hostKey: '', host: null, players: new Map(), lastActive: Date.now(), hostGoneAt: 0,
    arena: kind === 'arena' ? createArena({ cfg: DEV_ARENA_CFG }) : null,
    game: kind === 'arena' ? null : TURN_GAMES[kind](),
    owner: '', bots: true, started: false, pending: [], ticks: 0, lastHumanInput: Date.now(), emptySince: 0 };
  rooms.set(code, room);
  joinRoom(ws, room, msg);
}
function leavePhone(room, id) {
  room.players.delete(id);
  room.game?.leave(id);
  const p = room.arena?.players.get(id);
  if (p) { if (room.arena.phase === 'lobby') room.arena.removePlayer(id); else { p.left = true; p.online = false; } }
  if (room.owner === id) room.owner = room.players.keys().next().value || '';
  if (!room.players.size) { rooms.delete(room.code); return; }
  pushRoster(room);
}

let lastTick = Date.now();
const ticker = setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  for (const room of rooms.values()) {
    if (room.mode !== 'phone') continue;
    const A = room.arena;
    const online = [...room.players.values()].some((p) => p.ws);
    room.emptySince = online ? 0 : room.emptySince || now;
    if (room.game) {
      // 回合制：只按截止时间推进；空房间由 sweep 回收
      if (++room.ticks % 6 === 0 && room.game.tick()) pushTurn(room);
      continue;
    }
    if (A.phase === 'lobby' || A.phase === 'champion') continue;
    // 没人在线或长时间没人操作就停止模拟，避免空转
    if ((room.emptySince && now - room.emptySince > PHONE_EMPTY_PAUSE_MS) || now - room.lastHumanInput > PHONE_IDLE_PAUSE_MS) {
      A.backToLobby();
      pushRoster(room);
      continue;
    }
    const before = A.phase;
    const ev = A.update(dt);
    if (ev.length) room.pending.push(...ev);
    if (++room.ticks % SNAP_EVERY === 0 || before !== A.phase) {
      broadcast(room, { t: 'snap', s: A.snapshot(), ev: room.pending });
      room.pending = [];
    }
    if (before !== A.phase || ev.some((e) => e.e === 'round' || e.e === 'champion' || e.e === 'roundEnd')) pushRoster(room);
  }
}, TICK_MS);

function rateLimited(ws) {
  const now = Date.now();
  if (now - ws.rateStart >= 1000) {
    ws.rateStart = now;
    ws.rateCount = 0;
  }
  return ++ws.rateCount > (ws.role === 'host' ? HOST_RATE_PER_SEC : RATE_PER_SEC);
}

function onHostMessage(ws, msg) {
  if (msg.t === 'host') {
    // 刷新页面时凭 hostKey 取回原房间，玩家不必重新扫码。
    const existing = typeof msg.code === 'string' ? rooms.get(msg.code.toUpperCase()) : null;
    if (existing && typeof msg.key === 'string' && msg.key === existing.hostKey) {
      if (existing.host && existing.host !== ws) existing.host.close(4001, 'replaced');
      existing.host = ws;
      existing.hostGoneAt = 0;
      ws.room = existing;
      ws.role = 'host';
      send(ws, { t: 'room', code: existing.code, key: existing.hostKey, resumed: true,
        players: [...existing.players].map(([id, p]) => ({ id, name: p.name, online: !!p.ws })) });
      for (const p of existing.players.values()) send(p.ws, { t: 'host-back' });
      return;
    }
    if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', reason: 'busy' });
    const code = newCode();
    if (!code) return send(ws, { t: 'error', reason: 'busy' });
    const room = { code, hostKey: randomBytes(12).toString('hex'), host: ws,
      players: new Map(), lastActive: Date.now(), hostGoneAt: 0 };
    rooms.set(code, room);
    ws.room = room;
    ws.role = 'host';
    return send(ws, { t: 'room', code, key: room.hostKey, resumed: false, players: [] });
  }
  const room = ws.room;
  if (!room || ws.role !== 'host') return;
  if (msg.t === 'to' && typeof msg.id === 'string' && msg.m && typeof msg.m === 'object') {
    send(room.players.get(msg.id)?.ws, msg.m);
  } else if (msg.t === 'all' && msg.m && typeof msg.m === 'object') {
    for (const p of room.players.values()) send(p.ws, msg.m);
  } else if (msg.t === 'kick' && typeof msg.id === 'string') {
    const p = room.players.get(msg.id);
    if (p) {
      send(p.ws, { t: 'closed', reason: 'kicked' });
      p.ws?.close(4002, 'kicked');
      room.players.delete(msg.id);
    }
  } else if (msg.t === 'close') {
    closeRoom(room, 'host-closed');
  }
}

function joinRoom(ws, room, msg) {
  const token = typeof msg.token === 'string' && /^[a-f0-9]{24}$/.test(msg.token) ? msg.token : '';
  // 同一部手机（同一 token）重连时回到原座位。
  let id = '';
  for (const [pid, p] of room.players) if (token && p.token === token) id = pid;
  const name = cleanName(msg.name);
  if (!id) {
    if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', reason: 'full' });
    id = randomBytes(4).toString('hex');
    room.players.set(id, { ws, name, token: token || randomBytes(12).toString('hex') });
    if (room.game) room.game.addPlayer(id, name);
    else if (room.mode === 'phone') room.arena.addPlayer(id, name, 'pad');
  } else {
    const p = room.players.get(id);
    if (p.ws && p.ws !== ws) p.ws.close(4001, 'replaced');
    p.ws = ws;
    p.name = name;
  }
  ws.room = room;
  ws.role = 'pad';
  ws.playerId = id;
  if (room.mode === 'phone') {
    if (!room.owner) room.owner = id;
    room.game?.setOnline(id, true, name);
    const ap = room.arena?.players.get(id);
    if (ap) { ap.online = true; ap.name = name; }
    send(ws, { t: 'joined', id, token: room.players.get(id).token, code: room.code, mode: 'phone', kind: room.kind, hostOnline: true });
    pushRoster(room);
    // 画图猜词：中途加入或重连时补发当前这张画
    if (room.game?.board) send(ws, { t: 'board', ...room.game.board() });
    return;
  }
  send(ws, { t: 'joined', id, token: room.players.get(id).token, code: room.code, mode: 'screen', hostOnline: !!room.host });
  send(room.host, { t: 'join', id, name });
}

function onPadMessage(ws, msg) {
  if (msg.t === 'create' && !ws.room) return createPhoneRoom(ws, msg);
  if (msg.t === 'join') {
    const room = typeof msg.code === 'string' ? rooms.get(msg.code.trim().toUpperCase()) : null;
    if (!room) return send(ws, { t: 'error', reason: 'no-room' });
    return joinRoom(ws, room, msg);
  }
  const room = ws.room;
  if (!room || ws.role !== 'pad') return;
  if (msg.t === 'in') {
    // 只转发数值，不透传任意字段。
    const x = Math.max(-100, Math.min(100, Math.round(Number(msg.x) || 0)));
    const y = Math.max(-100, Math.min(100, Math.round(Number(msg.y) || 0)));
    const b = msg.b ? 1 : 0;
    if (room.game) return;
    if (room.mode === 'phone') {
      room.arena.setInput(ws.playerId, x / 100, y / 100, b);
      if (x || y || b) room.lastHumanInput = Date.now();
    } else send(room.host, { t: 'in', id: ws.playerId, x, y, b });
  } else if (msg.t === 'ink') {
    if (room.kind === 'draw') drawInk(room, ws, msg);
  } else if (msg.t === 'cmd' && typeof msg.c === 'string') {
    if (room.game) turnCommand(room, ws, msg);
    else if (room.mode === 'phone') phoneCommand(room, ws.playerId, msg);
    else if (['start', 'ready'].includes(msg.c)) send(room.host, { t: 'cmd', id: ws.playerId, c: msg.c });
  } else if (msg.t === 'leave') {
    if (room.mode === 'phone') leavePhone(room, ws.playerId);
    else {
      room.players.delete(ws.playerId);
      send(room.host, { t: 'leave', id: ws.playerId });
    }
    ws.room = null;
    ws.close(1000, 'left');
  }
}

async function serveStatic(req, res) {
  // 仅本机/局域网试玩时使用；线上由 nginx 提供静态页面，本服务只负责 WebSocket。
  const url = new URL(req.url, 'http://local');
  let path = decodeURIComponent(url.pathname).replace(/^(\/blog)?\/games/, '');
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const file = normalize(join(DEV_STATIC, path));
  if (!file.startsWith(DEV_STATIC)) return res.writeHead(403).end();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}

const server = createServer((req, res) => {
  if (req.url === '/party-health') {
    return res.writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ ok: true, rooms: rooms.size, phoneRooms: [...rooms.values()].filter((r) => r.mode === 'phone').length, spyRooms: [...rooms.values()].filter((r) => r.kind === 'spy').length, drawRooms: [...rooms.values()].filter((r) => r.kind === 'draw').length, quizRooms: [...rooms.values()].filter((r) => r.kind === 'quiz').length, connections }));
  }
  if (DEV_STATIC) return serveStatic(req, res);
  res.writeHead(404).end();
});

const wss = new WebSocketServer({
  server,
  path: WS_PATH,
  maxPayload: MAX_PAYLOAD,
  perMessageDeflate: false,
  verifyClient: ({ origin }) => {
    if (connections >= MAX_CONNECTIONS) return false;
    if (DEV_STATIC) return true;
    return ALLOWED_ORIGINS.includes(origin);
  },
});

wss.on('connection', (ws, req) => {
  connections++;
  // 线上只经本机 nginx 访问（容器只映射 127.0.0.1），X-Real-IP 由 nginx 写入
  ws.ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '');
  ws.isAlive = true;
  ws.rateStart = Date.now();
  ws.rateCount = 0;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (data, isBinary) => {
    if (isBinary || rateLimited(ws)) return;
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    if (ws.room) ws.room.lastActive = Date.now();
    if (msg.t === 'ping') return send(ws, { t: 'pong', n: msg.n });
    if (msg.t === 'host' || ws.role === 'host') { if (ws.role !== 'pad') onHostMessage(ws, msg); }
    else onPadMessage(ws, msg);
  });
  ws.on('close', () => {
    connections--;
    const room = ws.room;
    if (!room) return;
    if (ws.role === 'host' && room.host === ws) {
      room.host = null;
      room.hostGoneAt = Date.now();
      for (const p of room.players.values()) send(p.ws, { t: 'host-gone' });
    } else if (ws.role === 'pad') {
      const p = room.players.get(ws.playerId);
      if (p && p.ws === ws) {
        p.ws = null;
        if (room.game) {
          room.game.setOnline(ws.playerId, false);
          pushRoster(room);
        } else if (room.mode === 'phone') {
          const ap = room.arena.players.get(ws.playerId);
          if (ap) ap.online = false;
          pushRoster(room);
        } else send(room.host, { t: 'offline', id: ws.playerId });
      }
    }
  });
});

const sweep = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [ip, list] of createLog) if (!list.some((t) => now - t < CREATE_WINDOW_MS)) createLog.delete(ip);
  for (const room of rooms.values()) {
    if (room.mode === 'phone') {
      const limit = room.started ? PHONE_EMPTY_CLOSE_MS : PHONE_LOBBY_EMPTY_CLOSE_MS;
      if (room.emptySince && now - room.emptySince > limit) closeRoom(room, 'idle');
      continue;
    }
    if (room.hostGoneAt && now - room.hostGoneAt > HOST_GRACE_MS) closeRoom(room, 'host-gone');
    else if (now - room.lastActive > ROOM_IDLE_MS) {
      room.host?.close(4003, 'idle');
      closeRoom(room, 'idle');
    }
  }
}, HEARTBEAT_MS);

function shutdown() {
  clearInterval(sweep);
  clearInterval(ticker);
  for (const ws of wss.clients) ws.close(1001, 'server restart');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

server.listen(PORT, HOST, () => {
  console.log(`party relay listening on ${HOST}:${PORT}${WS_PATH}${DEV_STATIC ? ` (dev static: ${DEV_STATIC})` : ''}`);
});
