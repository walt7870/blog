// 生成游戏卡片预览图（previews/party.webp）和分享方图（previews/party-share.png）。
// 用本机静态服务打开大屏页、摆一个撞击瞬间，再从画布截取。用法：GAMES_DIR=<games 目录> node make-previews.mjs
import { writeFileSync } from 'node:fs';
import { launch } from './lib.mjs';

const STATIC = process.env.STATIC_BASE || 'http://127.0.0.1:18961/';
const DIR = process.env.GAMES_DIR;
if (!DIR) throw new Error('需要 GAMES_DIR');
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage();
await page.goto(STATIC + 'party.html');
await page.evaluate(() => { document.getElementById('bots').checked = true; document.getElementById('sound').checked = false; document.getElementById('sound').dispatchEvent(new Event('change')); });
await page.click('#keyP1');
await page.click('#keyP2');
await page.click('#startBtn');
await page.waitForFunction(() => window.__party.game.phase === 'play', null, { timeout: 30000 });
await page.waitForTimeout(900);
await page.evaluate(() => {
  const P = window.__party;
  P.CFG.ACC = 0; P.CFG.DRAG = 60;
  const ps = [...P.players.values()];
  const set = (p, o) => Object.assign(p, { vx: 0, vy: 0, input: { x: 0, y: 0, b: 0 } }, o);
  set(ps[0], { x: -120, y: 40, face: 0, dashT: 99, dashMass: 3 });
  set(ps[1], { x: -60, y: 34, face: Math.PI });
  set(ps[2], { x: 150, y: -40, face: Math.PI, charging: true, charge: 0.45 });
  if (ps[3]) set(ps[3], { x: 60, y: 140, face: -2 });
  P.game.star = { x: 40, y: -100, t: 1 };
  P.game.cfg.CHARGE_T = 99;
});
// 冲刺拖影要攒几帧；再发一次撞击事件让火花和冲击环出现
for (let i = 0; i < 12; i++) {
  await page.evaluate(() => { const p = [...window.__party.players.values()][0]; p.x += 5; });
  await page.waitForTimeout(16);
}
await page.evaluate(() => {
  const P = window.__party;
  const ps = [...P.players.values()];
  P.render.handle([{ e: 'hit', tier: 'large', a: ps[0].id, b: ps[1].id, x: ps[0].x + 26, y: ps[0].y - 2, nx: 1, ny: -0.1, impact: 900 }], P.game.view());
});
// 白闪按帧衰减（每帧最多 0.05 秒），无头浏览器帧率低，按帧数等它退掉，火花和冲击环还在
await page.evaluate(() => new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
async function grab(w, h, cropFrac, cy) {
  const data = await page.evaluate(({ w, h, cropFrac, cy }) => {
    const src = document.getElementById('stage');
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const sh = src.height * cropFrac, sw = sh * w / h;
    g.drawImage(src, (src.width - sw) / 2, src.height * cy - sh / 2, sw, sh, 0, 0, w, h);
    if (w === h) {
      // 分享方图加标题
      const grd = g.createLinearGradient(0, h * 0.55, 0, h);
      grd.addColorStop(0, '#05081200'); grd.addColorStop(1, '#050812ee');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.font = '900 96px "PingFang SC", sans-serif';
      g.lineWidth = 14; g.strokeStyle = '#0b1026'; g.strokeText('弹弹擂台', w / 2, h - 120);
      g.fillStyle = '#ffd23f'; g.fillText('弹弹擂台', w / 2, h - 120);
      g.font = '800 34px "PingFang SC", sans-serif';
      g.lineWidth = 8; g.strokeText('来把我撞下冰台！', w / 2, h - 58);
      g.fillStyle = '#ffffff'; g.fillText('来把我撞下冰台！', w / 2, h - 58);
    }
    return c.toDataURL(w === h ? 'image/png' : 'image/webp', 0.85);
  }, { w, h, cropFrac, cy });
  return Buffer.from(data.split(',')[1], 'base64');
}
writeFileSync(DIR + '/previews/party.webp', await grab(1280, 336, 0.34, 0.53));
writeFileSync(DIR + '/previews/party-share.png', await grab(600, 600, 0.92, 0.55));
await browser.close();
console.log('已生成预览图');
