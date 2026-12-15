// 手机房间：开房、地址带房间码、好友用链接加入、开房人离线时好友照常开局、回来回到原座位、
// 服务器模拟驱动画面、每台手机每秒收到的字节数、微信内的邀请引导、整场到冠军。
// 本机运行时中继需带 ARENA_CFG='{"WIN_POINTS":4,"SHRINK_DELAY":2,"SHRINK_TIME":5}' 才能较快打完一整场。
import { BASE, OUT, launch, phone, touch, check, errors } from './lib.mjs';

const browser = await launch();
const WX_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN';

const a = await phone(browser, '房主', { width: 390, height: 844 }, { userAgent: WX_UA });
await a.goto(BASE + 'pad.html');
await a.screenshot({ path: OUT + 'phone-landing.png' });
await a.fill('#nameInput', '房主阿强');
await a.click('#createBtn');
await a.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const code = await a.textContent('#roomCode');
const url = a.url();
check('开房后地址带房间码', new URL(url).searchParams.get('room') === code, url);
check('地址里没有座位令牌', !/token|key/i.test(url));
const invite = await a.inputValue('#inviteText');
check('邀请文案含房间码与链接', invite.includes(code) && invite.includes('pad.html?room=' + code), invite);
check('微信内邀请按钮文案', (await a.textContent('#inviteBtn')) === '发给微信好友');
await a.click('#inviteBtn');
check('微信内点邀请出现右上角引导', await a.isVisible('#wxGuide'));
await a.screenshot({ path: OUT + 'phone-wx-guide.png' });
await a.click('#wxClose');
check('页面标题带邀请信息', (await a.title()).includes(code), await a.title());
await a.screenshot({ path: OUT + 'phone-room.png' });

// 好友：新设备、没有昵称，从链接打开
const b = await phone(browser, '好友');
await b.goto(url);
check('好友打开链接看到加入页', (await b.textContent('#formTitle')).includes(code));
await b.screenshot({ path: OUT + 'phone-invited.png' });
await b.fill('#nameInput', '小美');
await b.click('#joinBtn');
await b.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li').length === 2);
check('两边名单都是 2 人', (await b.$$('#roomRoster li')).length === 2);

// 开房人切去微信（断网模拟进后台），好友照常开局
const aId = await a.evaluate(() => [...document.querySelectorAll('#roomRoster li')].length);
await a.context().setOffline(true);
await b.waitForTimeout(1200);
await b.click('#roomStart');
await b.waitForSelector('#padView:not([hidden])', { timeout: 8000 });
await b.waitForTimeout(3600);   // 倒计时
// 统计好友每秒收到的字节
const cdp = await b.context().newCDPSession(b);
await cdp.send('Network.enable');
let bytes = 0, frames = 0;
cdp.on('Network.webSocketFrameReceived', (e) => { bytes += e.response.payloadData.length; frames++; });
const t = await touch(b);
const z = await b.locator('#stickZone').boundingBox();
const sx = z.x + z.width / 2, sy = z.y + z.height / 2;
await t('touchStart', [{ x: sx, y: sy, id: 1 }]);
for (let i = 1; i <= 6; i++) { await t('touchMove', [{ x: sx, y: sy - i * 10, id: 1 }]); await b.waitForTimeout(30); }
await b.waitForTimeout(2000);
await t('touchEnd', []);
const perSec = Math.round(bytes / 2.2), fps = Math.round(frames / 2.2);
check('服务器模拟推送快照', fps >= 15, `${fps} 条/秒，约 ${(perSec / 1024).toFixed(1)} KB/秒`);
await b.screenshot({ path: OUT + 'phone-play.png' });
await b.setViewportSize({ width: 844, height: 390 });
await b.waitForTimeout(500);
await b.screenshot({ path: OUT + 'phone-play-landscape.png' });
const overflow = await b.evaluate(() => { const r = document.getElementById('dashBtn').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight; });
check('横屏时按钮在屏内', overflow);
await b.setViewportSize({ width: 390, height: 844 });

// 开房人回来
await a.context().setOffline(false);
await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await a.waitForSelector('#padView:not([hidden])', { timeout: 15000 });
await b.waitForTimeout(800);
const seats = await b.evaluate(() => [...roster.values()].filter((p) => p.kind !== 'bot').length);
const ownerBack = await a.evaluate(() => document.getElementById('meName').textContent);
check('开房人回来回到原座位、没有多出新座位', seats === 2 && ownerBack === '房主阿强', `名单 ${seats} 人`);

// 一直打到冠军：两个真人不再补电脑玩家，让房主一直往外推、自己滑下台，好友每局得分（测试中缩短了对局）
check('两个真人对战不补电脑玩家', await b.evaluate(() => [...roster.values()].every((p) => p.kind !== 'bot')));
await a.evaluate(() => { window.__push = setInterval(() => { input.x = 1; input.y = 0; sendInput(true); }, 100); });
await b.waitForSelector('#waitView:not([hidden])', { timeout: 120000 });
await a.evaluate(() => { clearInterval(window.__push); input.x = 0; sendInput(true); });
const title = await b.textContent('#waitTitle');
check('整场打到冠军并显示排名', title.startsWith('冠军') && (await b.$$('#waitBoard li')).length >= 2, title);
await b.screenshot({ path: OUT + 'phone-champion.png' });
await a.waitForSelector('#waitView:not([hidden])', { timeout: 5000 });
await a.click('#startBtn');
await b.waitForSelector('#padView:not([hidden])', { timeout: 8000 });
check('冠军页点再来一场重新开局', true);

// 好友退出，自己开个新房间：画面里的「你」要指向新座位，不残留上个房间的画面
await b.waitForTimeout(500);
await b.evaluate(() => { document.getElementById('padView').hidden = true; document.getElementById('roomLeave').click(); });
await b.waitForSelector('#joinForm:not([hidden])');
check('退出后地址去掉房间码', !new URL(b.url()).searchParams.get('room'));
await b.click('#createBtn');
await b.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const code2 = await b.textContent('#roomCode');
await b.click('#roomStart');
await b.waitForSelector('#padView:not([hidden])', { timeout: 8000 });
await b.waitForTimeout(1500);
const me2 = await b.evaluate(() => ({ id: state.id, view: meView && meView.id, n: interpolated(performance.now()).players.length }));
check('换房后「你」指向新座位', code2 !== code && me2.view === me2.id && me2.n === 3, JSON.stringify(me2));

check('页面无脚本错误', errors.length === 0, errors.join(' | '));
await browser.close();
