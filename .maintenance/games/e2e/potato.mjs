// 烫手山芋：大屏切换玩法、炸弹传递与爆炸、打到冠军；手机房间房主切换玩法、好友同步、手机画面显示炸弹
import { BASE, OUT, launch, phone, check, errors } from './lib.mjs';

const browser = await launch();
// 大屏：键盘 1P + 电脑玩家，烫手山芋
const host = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
host.on('pageerror', (e) => errors.push('host: ' + e.message));
await host.goto(BASE + 'party.html');
await host.click('.mode-tile[data-mode="potato"]');
check('大屏切到烫手山芋并显示对应规则', await host.isVisible('#rulesPotato') && !(await host.isVisible('#rulesSumo')));
await host.screenshot({ path: OUT + 'potato-lobby-1440.png' });
await host.setViewportSize({ width: 390, height: 844 });
await host.waitForTimeout(300);
check('390 宽大屏页无横向溢出', await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await host.locator('.modes').first().screenshot({ path: OUT + 'potato-lobby-390-modes.png' });
await host.screenshot({ path: OUT + 'potato-lobby-390.png' });
await host.setViewportSize({ width: 1440, height: 900 });
await host.evaluate(() => { const C = window.__party.CFG; C.POTATO_WIN = 4; });
await host.click('#keyP1');
await host.click('#startBtn');
await host.waitForFunction(() => window.__party.game.phase === 'play', null, { timeout: 30000 });
await host.waitForFunction(() => window.__party.game.bomb && window.__party.game.bomb.holder, null, { timeout: 5000 });
check('开局后炸弹落在一人手里', true, await host.evaluate(() => window.__party.game.bomb.holder));
// 统计事件
await host.evaluate(() => {
  const P = window.__party; P.seen = { pass: 0, boom: 0 };
  const orig = P.render.handle;
  P.render.handle = (ev, v) => { for (const e of ev) if (P.seen[e.e] != null) P.seen[e.e]++; return orig(ev, v); };
});
// 确定性检查：把持有者放到另一个人身上，应当正好传一次
const passed = await host.evaluate(async () => {
  const P = window.__party, A = P.game;
  const h = A.players.get(A.bomb.holder);
  const o = [...A.players.values()].find((p) => p !== h && p.alive && !p.falling);
  const before = P.seen.pass;
  for (const p of A.players.values()) { p.vx = p.vy = 0; }
  o.x = 0; o.y = 0; h.x = -40; h.y = 0; h.vx = 200;
  await new Promise((r) => setTimeout(r, 400));
  return { n: P.seen.pass - before, holder: A.bomb && A.bomb.holder, target: o.id };
});
check('持有者碰到别人正好传一次', passed.n === 1 && passed.holder === passed.target, JSON.stringify(passed));
await host.waitForTimeout(1500);
await host.screenshot({ path: OUT + 'potato-play-1440.png' });
await host.waitForFunction(() => window.__party.seen.boom > 0, null, { timeout: 60000 });
const seen = await host.evaluate(() => window.__party.seen);
check('炸弹会传递也会爆炸', seen.boom > 0, JSON.stringify(seen));
await host.waitForFunction(() => window.__party.game.phase === 'champion', null, { timeout: 240000 });
check('烫手山芋打到冠军', true, await host.textContent('#championName'));
await host.click('#lobbyBtn').catch(() => {});
await host.waitForTimeout(300);
check('回大厅后仍是烫手山芋', await host.evaluate(() => window.__party.game.mode === 'potato'));

// 手机房间
const a = await phone(browser, '房主');
await a.goto(BASE + 'pad.html');
await a.fill('#nameInput', '阿强');
await a.click('#createBtn');
await a.waitForSelector('#roomView:not([hidden])');
await a.click('#roomView .mode-tile[data-mode="potato"]');
const b = await phone(browser, '好友');
await b.goto(a.url());
await b.fill('#nameInput', '小美');
await b.click('#joinBtn');
await b.waitForSelector('#roomView:not([hidden])');
await b.waitForFunction(() => document.querySelector('#roomView .mode-tile[data-mode="potato"]').getAttribute('aria-checked') === 'true');
check('好友看到房主选的玩法且不能改', await b.evaluate(() => document.querySelector('#roomView .mode-tile[data-mode="sumo"]').disabled), await b.textContent('#modeHint'));
await b.screenshot({ path: OUT + 'potato-phone-room.png' });
await b.click('#roomView .mode-tile[data-mode="sumo"]', { force: true }).catch(() => {});
await b.evaluate(() => send({ t: 'cmd', c: 'game', game: 'sumo' }));
await b.waitForTimeout(500);
check('非房主发切换指令无效', await a.evaluate(() => state.roster.game === 'potato'));
await a.click('#roomStart');
await b.waitForSelector('#padView:not([hidden])', { timeout: 8000 });
await b.waitForFunction(() => { const v = interpolated(performance.now()); return v && v.bomb && v.bomb.holder; }, null, { timeout: 10000 });
check('手机画面收到炸弹状态', true);
await b.waitForTimeout(1500);
await b.screenshot({ path: OUT + 'potato-phone-play.png' });
check('页面无脚本错误', errors.length === 0, errors.join(' | '));
await browser.close();
