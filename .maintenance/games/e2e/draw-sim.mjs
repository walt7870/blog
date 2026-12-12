// 画图猜词规则模拟：假时钟 + 随机操作，检查每局都能结束、答案不提前出现在公共状态或别人的私有状态里。
// 用法：node draw-sim.mjs [局数]
import { readFileSync } from 'node:fs';
import { createDraw } from '../../../games-server/draw-core.mjs';

const words = JSON.parse(readFileSync(new URL('../../../games-server/draw-words.json', import.meta.url)));
const GAMES = Number(process.argv[2] || 2000);
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const ri = (n) => Math.floor(rand() * n);

let bad = 0, stuck = 0, leaks = 0, turnsTotal = 0, solvedTotal = 0, maxMin = 0;
const fail = (msg, extra) => { if (bad++ < 10) console.log('失败', msg, extra ?? ''); };

for (let gi = 0; gi < GAMES; gi++) {
  let t = 0;
  const D = createDraw({ words, rand, now: () => t });
  const n = 2 + ri(7);
  const ids = Array.from({ length: n }, (_, i) => 'p' + i);
  for (const id of ids) D.addPlayer(id, id);
  D.command('p0', { c: 'laps', n: 1 + ri(3) }, true);
  if (D.command('p0', { c: 'start' }, true)) { fail('开局失败'); continue; }
  const t0 = t;
  let steps = 0, lastTurn = 0;
  while (D.phase !== 'over' && steps++ < 20000) {
    t += 100 + ri(900);
    const s = D.publicState();
    const g = D._debug();
    // 泄漏检查：作画阶段公共状态 JSON 里不能有完整答案；非画的人、未猜中的人私有状态里没有答案
    if (g.phase === 'draw' && g.word) {
      const pub = JSON.stringify({ ...s, chat: s.chat.filter((m) => m.tn === s.turnNo) });
      if (pub.includes(g.word)) { leaks++; fail('公共状态含答案', g.word); }
      for (const id of ids) {
        const me = D.privateState(id);
        const should = id === g.drawer || g.solved.has(id);
        if (!should && me.word) { leaks++; fail('私有状态泄漏', id); }
        if (should && me.word !== g.word) fail('应有答案却没有', id);
      }
    }
    if (g.phase === 'choose') {
      for (const id of ids) if (id !== g.drawer && D.privateState(id).options.length) { leaks++; fail('候选词泄漏'); }
    }
    if (s.turnNo !== lastTurn) { lastTurn = s.turnNo; turnsTotal++; }
    const id = ids[ri(n)];
    const r = rand();
    if (r < 0.02) D.setOnline(id, false);
    else if (r < 0.06) D.setOnline(id, true);
    else if (r < 0.065) D.leave(id);
    else if (g.phase === 'choose' && id === g.drawer && r < 0.5) D.command(id, { c: 'pick', i: ri(3) }, id === 'p0');
    else if (g.phase === 'draw' && id === g.drawer) {
      D.ink(id, { o: rand() < 0.3 ? 's' : 'a', c: ri(9), w: ri(3), p: Array.from({ length: 2 * (1 + ri(20)) }, () => ri(1001)) });
      if (rand() < 0.05) D.ink(id, { o: 'u' });
    } else if (g.phase === 'draw') {
      const right = rand() < 0.08;
      D.command(id, { c: 'guess', text: right ? '是' + g.word + '吗' : ['房子', '小狗', '不知道', g.word.slice(0, 1)][ri(4)] }, id === 'p0');
    }
    // 猜中的话不能出现在公共消息里
    for (const m of D.publicState().chat) if (m.k === 'ok' && m.text) { leaks++; fail('猜中内容被广播'); }
    D.tick();
  }
  if (D.phase !== 'over') { stuck++; fail('卡住', D._debug().phase); continue; }
  solvedTotal += [...D.players.values()].reduce((a, p) => a + p.score, 0);
  maxMin = Math.max(maxMin, (t - t0) / 60000);
  // 非法笔画：非画的人、越界、超长
  const D2 = createDraw({ words, rand, now: () => t });
  D2.addPlayer('a', 'a'); D2.addPlayer('b', 'b');
  D2.command('a', { c: 'start' }, true);
  const gd = D2._debug();
  D2.command(gd.drawer, { c: 'pick', i: 0 }, false);
  const other = gd.drawer === 'a' ? 'b' : 'a';
  if (D2.ink(other, { o: 's', p: [1, 2] })) fail('非画的人能画');
  if (D2.ink(gd.drawer, { o: 's', p: new Array(400).fill(5) })) fail('超长笔画被接受');
  const ok = D2.ink(gd.drawer, { o: 's', c: 99, w: -3, p: [5000, -20] });
  if (!ok || ok.c !== 8 || ok.w !== 0 || ok.p[0] !== 1000 || ok.p[1] !== 0) fail('笔画未裁剪', ok);
}

console.log(`${GAMES} 局：失败 ${bad}，卡住 ${stuck}，泄漏 ${leaks}，平均每局 ${(turnsTotal / GAMES).toFixed(1)} 笔，最长 ${maxMin.toFixed(1)} 分钟（假时钟）`);
process.exit(bad ? 1 : 0);
