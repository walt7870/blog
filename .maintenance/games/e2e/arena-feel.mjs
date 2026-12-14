// 弹弹擂台手感量化：不开浏览器，直接跑 arena-core.js。
// 用法：node arena-feel.mjs            输出当前参数下的各项指标
// 指标：推满摇杆 0.3s/1s 的速度与位移、松手后滑行距离、全速反向所需时间、
//       蓄满冲撞把静止对手撞出多远、电脑玩家对局里自己滑下台的比例和回合时长。
// arena-core.js 是浏览器和服务器共用的脚本，加载后挂在 globalThis.ArenaCore 上
await import('../../../games/js/arena-core.js');
const { createArena } = globalThis.ArenaCore;

const DT = 1 / 60;
function arena(cfg = {}, mode = 'sumo') {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const A = createArena({ cfg, random });
  A.bots = false;
  A.setMode(mode);
  return A;
}
// 两个手机玩家，跳过倒计时，放到指定位置
function duel(cfg) {
  const A = arena({ R0: 5000, SHRINK_DELAY: 999, ...cfg });
  A.addPlayer('a', 'A', 'pad'); A.addPlayer('b', 'B', 'pad');
  A.startMatch();
  while (A.phase !== 'play') A.update(DT);
  const a = A.players.get('a'), b = A.players.get('b');
  Object.assign(a, { x: 0, y: 0, vx: 0, vy: 0 });
  Object.assign(b, { x: 0, y: 3000, vx: 0, vy: 0 });
  const run = (sec, ia = [0, 0, 0], ib = [0, 0, 0]) => {
    for (let t = 0; t < sec; t += DT) { A.setInput('a', ...ia); A.setInput('b', ...ib); A.update(DT); }
  };
  return { A, a, b, run };
}
const sp = (p) => Math.hypot(p.vx, p.vy);
const f0 = (v) => Math.round(v);

export function measure(cfg = {}) {
  const out = {};
  for (const [label, sec] of [['推 0.3s', 0.3], ['推 1s', 1]]) {
    const { a, run } = duel(cfg);
    run(sec, [1, 0, 0]);
    const pushed = a.x, v = sp(a);
    let t = 0;
    while (sp(a) > 5 && t < 6) { run(DT); t += DT; }
    out[label] = { 速度: f0(v), 推行距离: f0(pushed), 松手滑行: f0(a.x - pushed), 停下用时: +t.toFixed(2) };
  }
  {
    const { a, run } = duel(cfg);
    run(0.5, [0.35, 0, 0]);
    out['轻推 35% 0.5s 速度'] = f0(sp(a));
  }
  {
    const { a, run } = duel(cfg);
    run(1.5, [1, 0, 0]);
    let t = 0;
    while (a.vx > 0 && t < 5) { run(DT, [-1, 0, 0]); t += DT; }
    out['全速反向到停'] = +t.toFixed(2);
  }
  {
    // 朝右推一下再松手：眼睛（face）还朝不朝右
    const { a, run } = duel(cfg);
    run(0.4, [0, 1, 0]);          // 先往下滑
    run(0.15, [1, 0, 0]);         // 拨向右边瞄准
    run(0.3);                      // 松手
    out['拨向右后松手的朝向(度)'] = f0((a.face * 180) / Math.PI);
  }
  {
    const { a, b, run } = duel(cfg);
    Object.assign(b, { x: 150, y: 0 });
    run(0.75, [0, 0, 1]);           // 原地蓄满
    a.face = 0;
    run(DT, [1, 0, 0]);             // 朝右松手冲撞
    run(4);
    out['蓄满冲撞把对手撞出'] = f0(b.x - 150);
  }
  return out;
}

export function league(cfg = {}, mode = 'sumo', rounds = 300) {
  const A = arena(cfg, mode);
  // 全是电脑玩家：放开人数检查，startMatch 会补 3 个电脑玩家
  A.bots = true;
  A.canStart = () => true;
  A.startMatch();
  let self = 0, ko = 0, booms = 0, falls = 0, n = 0, len = 0, cur = 0;
  while (n < rounds) {
    const ev = A.update(DT);
    if (A.phase === 'play') cur += DT;
    for (const e of ev) {
      if (e.e === 'ko') { if (e.by) ko++; else self++; }
      if (e.e === 'boom') booms++;
      if (e.e === 'fall') falls++;
      if (e.e === 'roundEnd') { n++; len += cur; cur = 0; }
      if (e.e === 'champion') { A.backToLobby(); A.startMatch(); }
    }
  }
  return mode === 'potato'
    ? { 回合: n, 平均回合秒: +(len / n).toFixed(1), 爆炸: booms, 被撞下台: falls }
    : { 回合: n, 平均回合秒: +(len / n).toFixed(1), 撞落: ko, 自己滑落: self, 自己滑落占比: +(self / (ko + self)).toFixed(2) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // CFG='{"RUN_MAX":1e9,...}' 可以临时覆盖参数做对比
  const cfg = process.env.CFG ? JSON.parse(process.env.CFG) : {};
  console.log(JSON.stringify(measure(cfg)));
  console.log('相扑（缩台照常）', JSON.stringify(league(cfg)));
  console.log('山芋', JSON.stringify(league(cfg, 'potato', 150)));
}
