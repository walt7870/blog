// 生成画图猜词的卡片预览图（previews/draw.webp）和分享方图（previews/draw-share.png）。
// 画面：纸色画板上一只手绘小猫，旁边是大家的猜测。用法：GAMES_DIR=<games 目录> node make-draw-previews.mjs
import { writeFileSync } from 'node:fs';
import { launch } from './lib.mjs';

const DIR = process.env.GAMES_DIR;
if (!DIR) throw new Error('需要 GAMES_DIR');

// 手绘感的小猫：故意不完全对称、线条略抖
const cat = `<svg viewBox="0 0 300 300" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M70 120 L86 52 L128 96 Q150 90 174 96 L214 50 L230 122 Q246 170 214 214 Q180 246 150 246 Q112 248 86 216 Q56 178 70 120Z" stroke="#1f2430" stroke-width="9"/>
  <path d="M112 150 q8 -12 16 0" stroke="#1f2430" stroke-width="9"/>
  <path d="M172 150 q8 -12 16 0" stroke="#1f2430" stroke-width="9"/>
  <path d="M142 178 l8 8 l8 -8" stroke="#e5484d" stroke-width="8"/>
  <path d="M150 186 q-10 16 -24 10 M150 186 q10 16 24 10" stroke="#1f2430" stroke-width="6"/>
  <path d="M100 182 L40 172 M100 194 L44 204 M200 182 L262 170 M200 194 L258 206" stroke="#1f2430" stroke-width="5"/>
  <path d="M96 62 L104 90 M206 62 L198 90" stroke="#f76b15" stroke-width="6"/>
</svg>`;
const css = `
  * { box-sizing: border-box; margin: 0; }
  body { width: var(--w); height: var(--h); overflow: hidden; font-family: "PingFang SC", sans-serif; color: #f2f5ff;
    background: radial-gradient(900px 500px at 70% -20%, #3b2a8a, transparent 60%), radial-gradient(700px 500px at -10% 120%, #0f6c8a88, transparent 60%), #070a16;
    display: grid; place-items: center; }
  .wrap { display: flex; align-items: center; gap: var(--gap); }
  .paper { width: var(--pw); height: var(--pw); border-radius: 22px; background: #fbf8f1; display: grid; place-items: center;
    box-shadow: 0 0 0 4px #ffd23f, 0 20px 40px #000a; transform: rotate(-3deg); }
  .paper svg { width: 82%; }
  .feed { display: grid; gap: 14px; }
  .b { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-radius: 16px; background: #ffffff12; font-size: var(--fs); font-weight: 700; white-space: nowrap; }
  .b i { width: calc(var(--fs) * .7); height: calc(var(--fs) * .7); border-radius: 50%; display: inline-block; }
  .b.ok { background: #7cf29c26; color: #7cf29c; font-weight: 900; }
  .cells { display: flex; gap: 10px; margin-top: 6px; }
  .cells span { width: calc(var(--fs) * 1.6); height: calc(var(--fs) * 1.6); border-radius: 10px; background: #ffffff10; border-bottom: 4px solid #ffffff55; display: grid; place-items: center; font-size: var(--fs); font-weight: 900; }
  .cells span.on { color: #ffd23f; border-color: #ffd23f; }
  .title { text-align: center; margin-top: 30px; }
  .title b { display: block; color: #ffd23f; font-size: 84px; font-weight: 900; line-height: 1.1; }
  .title span { font-size: 30px; font-weight: 800; }
`;
const bubbles = (fs) => `<div class="feed" style="--fs:${fs}px">
  <div class="cells"><span></span><span class="on">猫</span></div>
  <div class="b"><i style="background:#3ec7ff"></i>老虎？</div>
  <div class="b"><i style="background:#ff5d73"></i>狐狸</div>
  <div class="b ok"><i style="background:#7cf29c"></i>阿珍 猜中了！</div></div>`;
const wide = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:1280px;--h:520px;--pw:380px;--gap:90px}${css}</style></head>
  <body><div class="wrap"><div class="paper">${cat}</div>${bubbles(34)}</div></body></html>`;
const square = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:600px;--h:600px;--pw:300px;--gap:0px}${css}</style></head>
  <body><div><div class="paper" style="margin:0 auto">${cat}</div><div class="title"><b>画图猜词</b><span>你画我猜，微信拉好友一起玩</span></div></div></body></html>`;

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
writeFileSync(DIR + '/previews/draw.webp', await shot(wide, 1280, 520, 'webp'));
writeFileSync(DIR + '/previews/draw-share.png', await shot(square, 600, 600, 'png'));
await browser.close();
console.log('已生成画图猜词预览图');
