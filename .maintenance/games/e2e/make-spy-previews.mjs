// 生成词语卧底的卡片预览图（previews/spy.webp）和分享方图（previews/spy-share.png）。
// 画面：一排玩家手里的词，其中一张不一样。用法：GAMES_DIR=<games 目录> node make-spy-previews.mjs
import { writeFileSync } from 'node:fs';
import { launch } from './lib.mjs';

const DIR = process.env.GAMES_DIR;
if (!DIR) throw new Error('需要 GAMES_DIR');

const css = `
  * { box-sizing: border-box; margin: 0; }
  body { width: var(--w); height: var(--h); overflow: hidden; font-family: "PingFang SC", sans-serif; color: #f2f5ff;
    background: radial-gradient(900px 500px at 70% -20%, #3b2a8a, transparent 60%), radial-gradient(700px 500px at -10% 120%, #0f6c8a88, transparent 60%), #070a16;
    display: grid; place-items: center; }
  .row { display: flex; gap: var(--gap); align-items: flex-end; }
  .p { display: grid; justify-items: center; gap: 10px; }
  .card { width: var(--cw); height: calc(var(--cw) * 1.28); border-radius: 18px; display: grid; place-items: center;
    background: linear-gradient(160deg, #1d2652, #121a3a); border: 2px solid #ffffff26; box-shadow: 0 14px 30px #0008;
    font-weight: 900; font-size: calc(var(--cw) * 0.3); letter-spacing: .04em; }
  .card.odd { border-color: #ff5d73; color: #ff9aa9; transform: translateY(-14px) rotate(3deg); box-shadow: 0 0 0 4px #ff5d7333, 0 18px 36px #0009; }
  .dot { width: calc(var(--cw) * .26); height: calc(var(--cw) * .26); border-radius: 50%; box-shadow: inset 0 -4px 0 #0003; }
  .q { position: absolute; font-weight: 900; color: #ff5d73; font-size: calc(var(--cw) * .5); }
  .title { position: absolute; left: 0; right: 0; text-align: center; }
  .title b { display: block; color: #ffd23f; font-size: 92px; font-weight: 900; line-height: 1.1; }
  .title span { font-size: 32px; font-weight: 800; }
`;
const COLORS = ['#ffd23f', '#3ec7ff', '#ff5d73', '#7cf29c', '#b78cff'];
function scene(words, odd, w, h, cw, gap, title) {
  const cards = words.map((t, i) => `<div class="p"><div class="card${i === odd ? ' odd' : ''}">${t}</div><span class="dot" style="background:${COLORS[i % 5]}"></span></div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px;--cw:${cw}px;--gap:${gap}px}${css}</style></head>
  <body><div class="row" style="${title ? 'margin-top:-150px' : ''}">${cards}</div>${title ? `<div class="title" style="bottom:56px"><b>词语卧底</b><span>谁拿到了不一样的词？</span></div>` : ''}</body></html>`;
}

const browser = await launch();
async function shot(html, w, h, type) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await page.setContent(html);
  const buf = await page.screenshot({ type: type === 'png' ? 'png' : 'jpeg', quality: type === 'png' ? undefined : 90 });
  if (type === 'png') return buf;
  // 转 webp：用页面里的画布编码
  return Buffer.from((await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.85);
  }, buf.toString('base64'))).split(',')[1], 'base64');
}
writeFileSync(DIR + '/previews/spy.webp', await shot(scene(['牛奶', '牛奶', '豆浆', '牛奶', '牛奶'], 2, 1280, 520, 170, 44, false), 1280, 520, 'webp'));
writeFileSync(DIR + '/previews/spy-share.png', await shot(scene(['牛奶', '豆浆', '牛奶'], 1, 600, 600, 130, 26, true), 600, 600, 'png'));
await browser.close();
console.log('已生成词语卧底预览图');
