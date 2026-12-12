// 生成博客知识抢答的卡片预览图（previews/quiz.webp）和分享方图（previews/quiz-share.png）。
// 画面：一道真题的四个选项，正确的那个亮起，旁边是几位玩家这题的得分。
// 用法：GAMES_DIR=<games 目录> node make-quiz-previews.mjs
import { writeFileSync } from 'node:fs';
import { launch } from './lib.mjs';

const DIR = process.env.GAMES_DIR;
if (!DIR) throw new Error('需要 GAMES_DIR');

const css = `
  * { box-sizing: border-box; margin: 0; }
  body { width: var(--w); height: var(--h); overflow: hidden; font-family: "PingFang SC", sans-serif; color: #f2f5ff;
    background: radial-gradient(900px 500px at 75% -20%, #3b2a8a, transparent 60%), radial-gradient(700px 500px at -10% 120%, #0f6c8a88, transparent 60%), #070a16;
    display: grid; place-items: center; }
  .wrap { display: flex; gap: 32px; align-items: center; }
  .q { width: var(--qw); display: grid; gap: 14px; }
  .cat { color: #9aa3c7; font-size: 20px; letter-spacing: .1em; }
  .qt { font-size: var(--qs); font-weight: 900; line-height: 1.3; }
  .opts { display: grid; grid-template-columns: var(--cols); gap: 12px; }
  .o { display: flex; align-items: center; gap: 12px; padding: 16px 18px; border-radius: 16px; border: 2px solid #ffffff22;
    background: #ffffff0d; font-size: var(--os); font-weight: 800; opacity: .55; }
  .o i { font: 800 16px ui-monospace, monospace; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: #ffffff1a; font-style: normal; }
  .o.ok { opacity: 1; border-color: #7cf29c; background: #7cf29c1f; box-shadow: 0 0 0 5px #7cf29c1a; }
  .o.ok i { background: #7cf29c; color: #0b1026; }
  .board { display: grid; gap: 12px; }
  .p { display: flex; align-items: center; gap: 12px; padding: 12px 18px 12px 12px; border-radius: 999px; background: #ffffff10; font-size: 22px; font-weight: 800; min-width: 180px; }
  .p span { width: 30px; height: 30px; border-radius: 50%; box-shadow: inset 0 -4px 0 #0003; }
  .p b { margin-left: auto; color: #7cf29c; font-family: ui-monospace, monospace; }
  .p.x b { color: #ff9aa9; }
  .title { text-align: center; margin-bottom: 26px; }
  .title b { display: block; color: #ffd23f; font-size: 64px; font-weight: 900; line-height: 1.1; }
  .title span { font-size: 24px; font-weight: 800; color: #c8cff0; }
`;
const Q = { cat: '推理部署', q: '前缀缓存命中后，主要改善哪个指标？', o: ['TPOT', 'TTFT', '回答准确率', '权重显存占用'], ok: 1 };
const PLAYERS = [['#ffd23f', '阿强', '+142'], ['#3ec7ff', '小美', '+131'], ['#ff5d73', '大熊', '×'], ['#7cf29c', '阿珍', '+108']];
function scene({ w, h, qw, qs, os, cols, board, title }) {
  const opts = Q.o.map((t, i) => `<div class="o${i === Q.ok ? ' ok' : ''}"><i>${'ABCD'[i]}</i>${t}</div>`).join('');
  const ps = PLAYERS.map(([c, n, g]) => `<div class="p${g === '×' ? ' x' : ''}"><span style="background:${c}"></span>${n}<b>${g}</b></div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px;--qw:${qw}px;--qs:${qs}px;--os:${os}px;--cols:${cols}}${css}</style></head>
  <body><div>${title ? '<div class="title"><b>知识抢答</b><span>题目出自博客文章</span></div>' : ''}
  <div class="wrap"><div class="q"><p class="cat">${Q.cat}</p><p class="qt">${Q.q}</p><div class="opts">${opts}</div></div>${board ? `<div class="board">${ps}</div>` : ''}</div></div></body></html>`;
}

const browser = await launch();
async function shot(html, w, h, type) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await page.setContent(html);
  const buf = await page.screenshot({ type: type === 'png' ? 'png' : 'jpeg', quality: type === 'png' ? undefined : 90 });
  if (type === 'png') return buf;
  return Buffer.from((await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.85);
  }, buf.toString('base64'))).split(',')[1], 'base64');
}
writeFileSync(DIR + '/previews/quiz.webp', await shot(scene({ w: 1280, h: 520, qw: 580, qs: 30, os: 22, cols: '1fr 1fr', board: true }), 1280, 520, 'webp'));
writeFileSync(DIR + '/previews/quiz-share.png', await shot(scene({ w: 600, h: 600, qw: 520, qs: 27, os: 22, cols: '1fr 1fr', board: false, title: true }), 600, 600, 'png'));
await browser.close();
console.log('已生成知识抢答预览图');
