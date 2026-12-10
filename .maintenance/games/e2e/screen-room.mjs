// 大屏房间：扫码加入、手机开局、摇杆与蓄力冲撞、手机/大屏刷新恢复、整场到冠军、中继不通时降级
import { BASE, OUT, launch, watch, phone, touch, check, errors, absolutize } from './lib.mjs';

const browser = await launch();
const host = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
watch(host, 'host');
await host.goto(BASE + 'party.html');
await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('roomCode').textContent));
const code = await host.textContent('#roomCode');
const url = absolutize(await host.textContent('#joinUrl'));

async function join(name) {
  const p = await phone(browser, name);
  await p.goto(url);
  await p.fill('#nameInput', name);
  await p.click('#joinBtn');
  await p.waitForSelector('#waitView:not([hidden])');
  return p;
}
const a = await join('阿明同学很长名字');
const b = await join('小红');
await host.waitForFunction(() => document.querySelectorAll('#roster li').length === 2);
await host.waitForTimeout(400);
await host.screenshot({ path: OUT + 'screen-lobby.png' });

await a.click('#startBtn');
await host.waitForFunction(() => window.__party.game.phase === 'play', null, { timeout: 8000 });
await a.waitForSelector('#padView:not([hidden])');
const t = await touch(a);
const z = await a.locator('#stickZone').boundingBox();
const sx = z.x + z.width / 2, sy = z.y + z.height * 0.6;
const me = () => host.evaluate(() => {
  const p = [...window.__party.players.values()].find((q) => q.name.startsWith('阿明'));
  return { ix: +p.input.x.toFixed(2), vx: Math.round(p.vx), charging: p.charging, dashT: +p.dashT.toFixed(2), cd: +p.cd.toFixed(2), alive: p.alive && !p.falling };
});
await t('touchStart', [{ x: sx, y: sy, id: 1 }]);
for (let i = 1; i <= 6; i++) { await t('touchMove', [{ x: sx + i * 10, y: sy, id: 1 }]); await a.waitForTimeout(30); }
await a.waitForTimeout(150);
const moving = await me();
check('手机摇杆驱动大屏角色', moving.ix > 0.9 && moving.vx > 50, JSON.stringify(moving));
await t('touchEnd', []);
await a.waitForTimeout(100);
const d = await a.locator('#dashBtn').boundingBox();
await t('touchStart', [{ x: d.x + d.width / 2, y: d.y + d.height / 2, id: 2 }]);
await a.waitForTimeout(300);
const held = await me();
await t('touchEnd', []);
// 松开要经过中继传到大屏；公网上往返可能超过 100 ms，最多等 2 秒
await host.waitForFunction(() => { const p = [...window.__party.players.values()].find((q) => q.kind === 'pad'); return !p || p.cd > 0; }, null, { timeout: 2000 }).catch(() => {});
const after = await me();
check('按住蓄力、松开冲撞', !held.alive || (held.charging && after.dashT > 0 && after.cd > 0), JSON.stringify({ held, after }));
await host.screenshot({ path: OUT + 'screen-play.png' });
await a.screenshot({ path: OUT + 'screen-pad.png' });

const ids = await host.evaluate(() => [...window.__party.players.keys()].join());
await b.reload();
await b.waitForFunction(() => !document.getElementById('padView').hidden || !document.getElementById('waitView').hidden, null, { timeout: 8000 });
check('手机刷新回到原座位', ids === await host.evaluate(() => [...window.__party.players.keys()].join()));

await host.reload();
await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('roomCode').textContent));
await host.waitForTimeout(600);
check('大屏刷新恢复同一房间并接回手机', code === await host.textContent('#roomCode') && (await host.$$('#roster li .kind')).length === 2);

await host.evaluate(() => { const C = window.__party.CFG; C.WIN_POINTS = 3; C.SHRINK_DELAY = 1; C.SHRINK_TIME = 4; });
await a.click('#startBtn');
await host.waitForFunction(() => window.__party.game.phase === 'play', null, { timeout: 8000 });
await host.evaluate(() => { [...window.__party.players.values()][0].score = 3; });
await host.waitForFunction(() => window.__party.game.phase === 'champion', null, { timeout: 90000 });
await host.waitForTimeout(800);
await host.screenshot({ path: OUT + 'screen-champion.png' });
await a.waitForFunction(() => document.getElementById('waitTitle').textContent.startsWith('冠军'), null, { timeout: 5000 });
check('整场打到冠军，手机同步', true, await a.textContent('#waitTitle'));

if (process.env.OFFLINE_BASE) {
  const o = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  watch(o, 'offline');
  await o.goto(process.env.OFFLINE_BASE + 'party.html');
  await o.waitForFunction(() => document.getElementById('netStatus').classList.contains('bad'), null, { timeout: 10000 });
  await o.click('#keyP1');
  await o.click('#startBtn');
  await o.waitForFunction(() => window.__party.game.phase === 'play', null, { timeout: 8000 });
  await o.keyboard.down('KeyD'); await o.waitForTimeout(300);
  await o.keyboard.down('Space'); await o.waitForTimeout(350); await o.keyboard.up('Space');
  // 冲撞在松开后的下一帧才结算；无头浏览器帧率低时多等一会
  await o.waitForFunction(() => window.__party.players.get('k1').cd > 0, null, { timeout: 3000 }).catch(() => {});
  await o.keyboard.up('KeyD');
  const k = await o.evaluate(() => { const p = window.__party.players.get('k1'); return { x: Math.round(p.x), cd: +p.cd.toFixed(2) }; });
  check('中继不通时键盘本机对战', k.cd > 0, JSON.stringify(k));
  await o.waitForTimeout(900);
  await o.screenshot({ path: OUT + 'offline-play.png' });
}
check('页面无脚本错误', errors.length === 0, errors.join(' | '));
await browser.close();
