// 博客知识抢答规则模拟：随机人数、作答、掉线、离开、中途加入，检查每局都能结束、
// 作答中的公共状态不带答案/讲解/出处、别人的选择，分数与对错记录一致。
// 用法：node .maintenance/games/e2e/quiz-sim.mjs [局数]
import { readFileSync } from 'node:fs';
import { createQuiz } from '../../../games-server/quiz-core.mjs';

const bank = JSON.parse(readFileSync(new URL('../../../games-server/quiz-questions.json', import.meta.url)));
const GAMES = Number(process.argv[2] || 2000);
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
let clock = 0;
const now = () => clock;
let fails = 0, leaks = 0, stuck = 0, earlyReveals = 0;
const fail = (m) => { if (fails++ < 10) console.error(m); };

for (let gi = 0; gi < GAMES; gi++) {
  const q = createQuiz({ bank, rand, now });
  const n = 1 + Math.floor(rand() * 8);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  for (const id of ids) q.addPlayer(id, id);
  const owner = ids[0];
  q.command(owner, { c: 'cat', cat: ['all', ...Object.keys(bank)][Math.floor(rand() * 5)] }, true);
  q.command(owner, { c: 'count', n: [5, 10, 15][Math.floor(rand() * 3)] }, true);
  if (q.command(ids[1] || owner, { c: 'start' }, false) !== (ids[1] ? 'owner' : 'owner')) fail('非房主能开局');
  if (q.command(owner, { c: 'start' }, true)) { fail('开局失败'); continue; }
  const g = q._debug();
  const srcs = new Set(g.list.map((x) => bank[x.c].items[x.i].src));
  if (srcs.size < Math.min(g.total, 10)) fail(`同一局文章太集中 ${srcs.size}/${g.total}`);
  let steps = 0, lastIdx = -1;
  const expect = new Map();   // id -> 预期总分
  while (q.phase !== 'over' && steps++ < 5000) {
    const s = q.publicState();
    if (s.phase === 'question') {
      if (s.question && ('a' in s.question || 'why' in s.question || 'src' in s.question || 't' in s.question)) leaks++;
      if (s.players.some((p) => 'ok' in p || 'gain' in p)) leaks++;
      if (s.idx !== lastIdx) {
        lastIdx = s.idx;
        // 随机事件：掉线 / 回来 / 离开 / 新人加入
        for (const id of ids) {
          const r = rand();
          if (r < 0.04) q.setOnline(id, false);
          else if (r < 0.1) q.setOnline(id, true);
          else if (r < 0.11 && id !== owner) q.leave(id);
        }
        if (rand() < 0.05 && ids.length < 8) { const id = `p${ids.length}`; ids.push(id); q.addPlayer(id, id); }
      }
      const cur = g.cur;
      for (const id of ids) {
        const p = q.players.get(id);
        if (!p || !p.online || rand() < 0.5) continue;
        const pick = Math.floor(rand() * 4);
        const before = g.answers.has(id);
        const err = q.command(id, { c: 'ans', i: pick }, false);
        if (!p.inGame && err !== 'out') fail('未参赛的人能作答');
        if (p.inGame && before && err !== 'done' && err !== 'phase') fail('同一题能答两次');
        if (!err && !before) {
          if (q.privateState(id).pick !== pick && q.phase === 'question') fail('私密状态没记下自己的选择');
          for (const other of ids) if (other !== id && q.privateState(other).pick === pick && !g.answers.has(other)) fail('别人的私密状态带了我的选择');
        }
        if (q.phase !== 'question') break;
      }
      if (q.phase === 'reveal') earlyReveals++;
      else clock = g.deadline;
      // 公布前记下预期得分
    }
    if (q.phase === 'reveal') {
      const s = q.publicState();
      if (s.question.a !== g.cur.ans || typeof s.question.why !== 'string' || !s.question.src) fail('公布时缺答案或讲解');
      for (const p of s.players) if (p.inGame) expect.set(p.id, (expect.get(p.id) || 0) + (p.gain || 0));
      clock = g.deadline;
    }
    q.tick();
  }
  if (q.phase !== 'over') { stuck++; continue; }
  const s = q.publicState();
  if (s.history.length !== g.total) fail(`回看题数 ${s.history.length} ≠ ${g.total}`);
  for (const p of s.players) {
    if (!p.inGame || p.left) continue;   // 中途离开的人不再记分
    if ((expect.get(p.id) || 0) !== p.score) fail(`${p.id} 分数 ${p.score} 与逐题累计 ${expect.get(p.id)} 不一致`);
    const marks = q.privateState(p.id).marks;
    if (marks.length !== g.total) fail(`${p.id} 对错记录 ${marks.length} 题`);
    if (marks.filter((m) => m === 1).length !== p.right) fail(`${p.id} 答对数不一致`);
  }
  // 再开一局：题目不重复，直到题库用完
  const used1 = new Set(g.list.map((x) => `${x.c}:${x.i}`));
  for (const id of ids) q.setOnline(id, true);
  if (q.command(owner, { c: 'start' }, true)) { fail('再来一局失败'); continue; }
  const again = q._debug().list.map((x) => `${x.c}:${x.i}`);
  const pool = s.cat === 'all' ? 85 : bank[s.cat].items.length;
  if (pool - used1.size >= again.length && again.some((k) => used1.has(k))) fail('再来一局出了重复题');
}
console.log(`模拟 ${GAMES} 局：失败 ${fails}，卡住 ${stuck}，泄露 ${leaks}，提前公布 ${earlyReveals} 次`);
process.exit(fails || stuck || leaks ? 1 : 0);
