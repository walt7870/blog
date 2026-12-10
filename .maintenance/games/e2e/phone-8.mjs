// 8 部手机同一个手机房间：满员提示、开局、每台手机每秒收到的数据量
import { BASE, OUT, launch, phone, touch, check, errors } from './lib.mjs';

const browser = await launch();
const pads = [];
const owner = await phone(browser, 'p0');
await owner.goto(BASE + 'pad.html');
await owner.fill('#nameInput', '一号玩家名字特别');
await owner.click('#createBtn');
await owner.waitForSelector('#roomView:not([hidden])');
const url = owner.url();
pads.push(owner);
for (let i = 1; i < 8; i++) {
  const p = await phone(browser, 'p' + i);
  await p.goto(url);
  await p.fill('#nameInput', '玩家' + i);
  await p.click('#joinBtn');
  await p.waitForSelector('#roomView:not([hidden])');
  pads.push(p);
}
await owner.waitForFunction(() => document.querySelectorAll('#roomRoster li').length === 8);
await owner.screenshot({ path: OUT + 'phone8-room.png' });
const ninth = await phone(browser, 'p9');
await ninth.goto(url);
await ninth.fill('#nameInput', '九');
await ninth.click('#joinBtn');
await ninth.waitForFunction(() => document.getElementById('formError').textContent.length > 0);
check('第 9 人提示满员', (await ninth.textContent('#formError')).includes('满'));
await owner.click('#roomStart');
await pads[3].waitForSelector('#padView:not([hidden])', { timeout: 8000 });
await pads[3].waitForTimeout(3500);
const cdp = await pads[3].context().newCDPSession(pads[3]);
await cdp.send('Network.enable');
let bytes = 0;
cdp.on('Network.webSocketFrameReceived', (e) => { bytes += e.response.payloadData.length; });
// 每台手机都乱推摇杆、按冲撞
await Promise.all(pads.map(async (p, i) => {
  const t = await touch(p);
  const z = await p.locator('#stickZone').boundingBox();
  const d = await p.locator('#dashBtn').boundingBox();
  const sx = z.x + z.width / 2, sy = z.y + z.height / 2;
  const ang = (i / 8) * Math.PI * 2 + Math.PI;
  await t('touchStart', [{ x: sx, y: sy, id: 1 }]);
  await t('touchMove', [{ x: sx + Math.cos(ang) * 50, y: sy + Math.sin(ang) * 50, id: 1 }]);
  await p.waitForTimeout(600);
  await t('touchMove', [{ x: sx + Math.cos(ang) * 50, y: sy + Math.sin(ang) * 50, id: 1 }, { x: d.x + d.width / 2, y: d.y + d.height / 2, id: 2 }]);
  await p.waitForTimeout(400);
  await t('touchEnd', []);
}));
await pads[3].waitForTimeout(1000);
const kbs = bytes / 2.0 / 1024;
check('8 人房间每台手机下行', kbs < 25, `${kbs.toFixed(1)} KB/秒`);
await pads[3].screenshot({ path: OUT + 'phone8-play.png' });
check('页面无脚本错误', errors.length === 0, errors.join(' | '));
await browser.close();
