// 派对游戏房间中继。
// 大屏页面（host）运行全部玩法，手机页面（pad）只发送摇杆与按键状态。
// 本服务只按房间码在两者之间转发消息，房间只存在内存里，不保存任何账号或成绩。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomInt } from 'node:crypto';
import { extname, join, normalize, resolve } from 'node:path';
import { WebSocketServer } from 'ws';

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

function onPadMessage(ws, msg) {
  if (msg.t === 'join') {
    const room = typeof msg.code === 'string' ? rooms.get(msg.code.trim().toUpperCase()) : null;
    if (!room) return send(ws, { t: 'error', reason: 'no-room' });
    const token = typeof msg.token === 'string' && /^[a-f0-9]{24}$/.test(msg.token) ? msg.token : '';
    // 同一部手机（同一 token）重连时回到原座位。
    let id = '';
    for (const [pid, p] of room.players) if (token && p.token === token) id = pid;
    const name = cleanName(msg.name);
    if (!id) {
      if (room.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', reason: 'full' });
      id = randomBytes(4).toString('hex');
      room.players.set(id, { ws, name, token: token || randomBytes(12).toString('hex') });
    } else {
      const p = room.players.get(id);
      if (p.ws && p.ws !== ws) p.ws.close(4001, 'replaced');
      p.ws = ws;
      p.name = name;
    }
    ws.room = room;
    ws.role = 'pad';
    ws.playerId = id;
    send(ws, { t: 'joined', id, token: room.players.get(id).token, code: room.code, hostOnline: !!room.host });
    send(room.host, { t: 'join', id, name });
    return;
  }
  const room = ws.room;
  if (!room || ws.role !== 'pad') return;
  if (msg.t === 'in') {
    // 只转发数值，不透传任意字段。
    const x = Math.max(-100, Math.min(100, Math.round(Number(msg.x) || 0)));
    const y = Math.max(-100, Math.min(100, Math.round(Number(msg.y) || 0)));
    send(room.host, { t: 'in', id: ws.playerId, x, y, b: msg.b ? 1 : 0 });
  } else if (msg.t === 'cmd' && ['start', 'ready'].includes(msg.c)) {
    send(room.host, { t: 'cmd', id: ws.playerId, c: msg.c });
  } else if (msg.t === 'leave') {
    room.players.delete(ws.playerId);
    send(room.host, { t: 'leave', id: ws.playerId });
    ws.room = null;
    ws.close(1000, 'left');
  }
}

async function serveStatic(req, res) {
  // 仅本机/局域网试玩时使用；线上由 nginx 提供静态页面，本服务只负责 WebSocket。
  const url = new URL(req.url, 'http://local');
  let path = decodeURIComponent(url.pathname).replace(/^\/blog\/games/, '');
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
      .end(JSON.stringify({ ok: true, rooms: rooms.size, connections }));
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

wss.on('connection', (ws) => {
  connections++;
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
    if (msg.t === 'host' || ws.role === 'host') onHostMessage(ws, msg);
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
        send(room.host, { t: 'offline', id: ws.playerId });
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
  for (const room of rooms.values()) {
    if (room.hostGoneAt && now - room.hostGoneAt > HOST_GRACE_MS) closeRoom(room, 'host-gone');
    else if (now - room.lastActive > ROOM_IDLE_MS) {
      room.host?.close(4003, 'idle');
      closeRoom(room, 'idle');
    }
  }
}, HEARTBEAT_MS);

function shutdown() {
  clearInterval(sweep);
  for (const ws of wss.clients) ws.close(1001, 'server restart');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

server.listen(PORT, HOST, () => {
  console.log(`party relay listening on ${HOST}:${PORT}${WS_PATH}${DEV_STATIC ? ` (dev static: ${DEV_STATIC})` : ''}`);
});
