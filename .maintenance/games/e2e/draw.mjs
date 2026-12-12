// 画图猜词：开房、好友用链接加入、开局只有画的人拿到候选词、画的人作画别人实时看到、
// 猜错大家都看到、猜中不广播原话、没猜中的手机在公布前收不到答案（逐帧检查 WebSocket）、
// 刷新回座位补回画面、中途加入能猜、所有人猜中提前结束、整局结束计分与再来一局、擂台页跳转、各尺寸不溢出。
// 线上直接设 BASE=https://www.niuwancheng.cn/blog/games/ 运行（约 2 分钟）。
// 本机运行时中继需带 DRAW_CFG='{"CHOOSE_MS":6000,"DRAW_MS":20000,"REVEAL_MS":1500,"OFFLINE_SKIP_MS":4000}'。
import { BASE, OUT, launch, phone, check, errors } from './lib.mjs';

// 线上是正式计时（每张 80 秒），等公布答案要放宽
const LIVE = BASE.startsWith('https');
const browser = await launch();
const frames = new Map();   // 名字 -> 收到的文本帧
async function player(name, size) {
  const p = await phone(browser, name, size);
  frames.set(name, []);
  p.on('websocket', (ws) => ws.on('framereceived', (f) => frames.get(name).push(String(f.payload))));
  p.tag = name;
  return p;
}
const state = (p) => p.evaluate(() => {
  const f = document.getElementById('topRound').textContent;
  return { round: f, word: document.getElementById('wordMain').textContent, tools: !document.getElementById('tools').hidden,
    guess: !document.getElementById('guessForm').hidden, pick: !document.getElementById('pickBox').hidden };
});
// 画板上非纸色像素数（隔 3 个取样）
const ink = (p) => p.evaluate(() => {
  const c = document.getElementById('board');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 16) if (Math.abs(d[i] - 251) + Math.abs(d[i + 1] - 248) + Math.abs(d[i + 2] - 241) > 40) n++;
  return n;
});
async function scribble(p, seed = 0) {
  const box = await p.locator('#board').boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  for (let k = 0; k < 2; k++) {
    await p.mouse.move(...at(0.2 + 0.1 * seed, 0.3 + 0.3 * k));
    await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(...at(0.2 + 0.05 * i, 0.3 + 0.3 * k + 0.02 * Math.sin(i)), { steps: 2 });
    await p.mouse.up();
  }
  await p.waitForTimeout(200);
}

const a = await player('阿强');
await a.goto(BASE + 'draw.html');
await a.screenshot({ path: OUT + 'draw-landing.png' });
await a.fill('#nameInput', '阿强');
await a.click('#createBtn');
await a.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const code = (await a.textContent('#roomCode')).trim();
check('开房后地址带房间码', new URL(a.url()).searchParams.get('room') === code, a.url());
check('邀请文案指向画图猜词页面', (await a.inputValue('#inviteText')).includes('draw.html?room=' + code));
check('一个人时开始按钮不可用', await a.isDisabled('#roomStart'));

const b = await player('小美');
await b.goto(BASE + 'draw.html?room=' + code);
await b.fill('#nameInput', '小美');
await b.click('#joinBtn');
const c = await player('大熊');
await c.goto(BASE + 'draw.html?room=' + code);
await c.fill('#nameInput', '大熊');
await c.click('#joinBtn');
for (const p of [b, c]) await p.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li:not(.empty)').length === 3);
check('三人进入大厅', true);
await a.click('#catTiles button:nth-child(4)');   // 选一个词库
await a.waitForFunction(() => document.querySelector('#catTiles button:nth-child(4)').getAttribute('aria-checked') === 'true');
check('非房主不能改词库', await b.isDisabled('#catTiles button:nth-child(2)'));
await a.screenshot({ path: OUT + 'draw-lobby.png' });

await a.click('#roomStart');
const all = [a, b, c];
for (const p of all) await p.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
await a.waitForTimeout(300);
const sts = await Promise.all(all.map(state));
const di = sts.findIndex((s) => s.pick);
check('只有一个人拿到候选词', sts.filter((s) => s.pick).length === 1, JSON.stringify(sts.map((s) => s.pick)));
const drawer = all[di], guessers = all.filter((_, i) => i !== di);
const opts = await drawer.$$eval('#pickBox .pick b', (els) => els.map((e) => e.textContent));
check('候选词有 3 个', opts.length === 3, opts.join(','));
const leakedOpts = guessers.some((g) => frames.get(g.tag).some((f) => opts.some((w) => f.includes(`"w":"${w}"`))));
check('别人收不到候选词', !leakedOpts);
await drawer.screenshot({ path: OUT + 'draw-choose.png' });

await drawer.click('#pickBox .pick:first-child');
await drawer.waitForSelector('#tools:not([hidden])', { timeout: 5000 });
const word = opts[0];
check('画的人看到答案', (await drawer.textContent('#wordMain')).includes(word));
const cells = await guessers[0].$$eval('#wordMain .cell', (e) => e.length);
check('猜的人只看到字数格', cells === [...word].length && !(await guessers[0].textContent('#wordMain')).includes(word), `${cells} 格`);

await scribble(drawer);
await guessers[0].waitForFunction(() => true);
await guessers[0].waitForTimeout(400);
const seen = await ink(guessers[0]);
check('别人实时看到画', seen > 50, `${seen} 个取样点`);
check('画的人自己的画板有墨迹', (await ink(drawer)) > 50);
check('画完立刻能撤销', await drawer.isEnabled('#undoBtn'));
await drawer.click('#undoBtn');
await guessers[1].waitForTimeout(400);
const afterUndo = await ink(guessers[1]);
check('撤销同步到别人', afterUndo < seen && afterUndo > 0, `${seen} → ${afterUndo}`);
await drawer.screenshot({ path: OUT + 'draw-drawer.png' });

// 猜错：大家都能看到；猜中：只广播“猜中了”
await guessers[1].fill('#guessInput', '房子');
await guessers[1].press('#guessInput', 'Enter');
await drawer.waitForFunction(() => document.getElementById('feed').textContent.includes('房子'), null, { timeout: 4000 });
check('猜错的话大家都看得到', true);
await guessers[0].fill('#guessInput', `是${word}吧`);
await guessers[0].press('#guessInput', 'Enter');
await guessers[0].waitForFunction((w) => document.getElementById('wordMain').textContent.includes(w), word, { timeout: 4000 });
check('猜中的人看到答案', true);
await guessers[1].waitForFunction(() => document.getElementById('feed').textContent.includes('猜中了'), null, { timeout: 4000 });
check('别人看到“猜中了”但看不到原话', !(await guessers[1].textContent('#feed')).includes(word));
check('猜中后输入框收起', await guessers[0].isHidden('#guessForm'));
await guessers[0].screenshot({ path: OUT + 'draw-solved.png' });
await guessers[1].screenshot({ path: OUT + 'draw-guesser.png' });

// 刷新回座，补回画面
await guessers[1].reload();
await guessers[1].waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
await guessers[1].waitForTimeout(500);
check('刷新后回到对局并补回画面', (await ink(guessers[1])) > 0 && !(await guessers[1].isHidden('#guessForm')));

// 中途加入：能猜
const d = await player('阿珍');
await d.goto(BASE + 'draw.html?room=' + code);
await d.fill('#nameInput', '阿珍');
await d.click('#joinBtn');
await d.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
await d.waitForTimeout(400);
check('中途加入能看到画并参与猜', (await ink(d)) > 0 && !(await d.isHidden('#guessForm')));

// 第一张：剩下的人不猜中，等时间到公布答案
const late = guessers[1];
await late.waitForFunction(() => /答案是/.test(document.getElementById('overTitle').textContent) && !document.getElementById('overlay').hidden, null, { timeout: LIVE ? 100000 : 25000 });
const lateFrames = frames.get(late.tag);
const revealAt = lateFrames.findIndex((f) => f.includes('"phase":"reveal"'));
const early = lateFrames.slice(0, revealAt).filter((f) => f.includes(word));
check('没猜中的手机公布前收不到答案', revealAt > 0 && early.length === 0, `公布前 ${revealAt} 帧，含答案 ${early.length} 帧`);
const dFrames = frames.get('阿珍');
check('中途加入的手机公布前也收不到答案', dFrames.slice(0, dFrames.findIndex((f) => f.includes('"phase":"reveal"'))).every((f) => !f.includes(word)));
await late.screenshot({ path: OUT + 'draw-reveal.png' });

// 之后每一张：画的人选词，所有人猜中提前结束
const players = [a, b, c, d];
let turns = 1, early2 = false;
while (turns < 3) {
  await a.waitForFunction(() => !document.getElementById('overBox').hidden || (/选/.test(document.getElementById('overTitle').textContent) && !document.getElementById('overlay').hidden), null, { timeout: 10000 });
  if (await a.isVisible('#overBox')) break;
  const st = await Promise.all(players.map(state));
  const k = st.findIndex((s) => s.pick);
  if (k < 0) { await a.waitForTimeout(300); continue; }
  const dr = players[k];
  check(`第 ${turns + 1} 张换了人画`, dr !== drawer || turns > 1);
  const w = (await dr.$$eval('#pickBox .pick b', (els) => els.map((e) => e.textContent)))[1];
  await dr.click('#pickBox .pick:nth-child(2)');
  await dr.waitForSelector('#tools:not([hidden])', { timeout: 5000 });
  await scribble(dr, 1);
  const t0 = Date.now();
  for (const g of players.filter((p) => p !== dr && !p.isClosed())) {
    if (await g.isHidden('#guessForm')) continue;
    await g.fill('#guessInput', w);
    await g.press('#guessInput', 'Enter');
  }
  await a.waitForFunction(() => /答案是/.test(document.getElementById('overTitle').textContent) && !document.getElementById('overlay').hidden, null, { timeout: 10000 });
  if (Date.now() - t0 < 8000) early2 = true;
  turns++;
}
check('所有人猜中提前结束', early2);
await a.waitForSelector('#overBox:not([hidden])', { timeout: 15000 });
const rows = await a.$$eval('#overBox .score-list li', (els) => els.map((e) => e.textContent));
check('整局结束显示计分', rows.length === 4, rows.join(' | '));
const scored = await a.$$eval('#overBox .score-list li b', (els) => els.map((e) => Number(e.textContent)));
check('有人得分', scored.some((n) => n > 0), scored.join(','));
check('非房主看不到再来一局', !(await b.locator('#overBox button').count()));
await a.screenshot({ path: OUT + 'draw-over.png' });
await a.click('#overBox .btn.primary');
await a.waitForFunction(() => /选/.test(document.getElementById('overTitle').textContent) && !document.getElementById('overlay').hidden, null, { timeout: 5000 });
check('再来一局', true);

// 尺寸：390 竖屏工具与画板都在一屏内；320 和横屏不溢出
async function layout(p) {
  return p.evaluate(() => {
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    const over = [...document.querySelectorAll('#gameView *')].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > vw + 1; });
    const st = document.getElementById('stage').getBoundingClientRect();
    return { over, stage: Math.round(st.width), bottom: Math.round(st.bottom), vh };
  });
}
for (const [name, size] of [['320', { width: 320, height: 640 }], ['横屏', { width: 844, height: 390 }], ['1440', { width: 1440, height: 900 }]]) {
  const p = await player('看' + name, size);
  await p.goto(BASE + 'draw.html?room=' + code);
  await p.fill('#nameInput', '看' + name);
  await p.click('#joinBtn');
  await p.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
  await p.waitForTimeout(300);
  const L = await layout(p);
  check(`${name} 无横向溢出、画板在一屏内`, !L.over && L.bottom <= L.vh && L.stage >= 180, JSON.stringify(L));
  await p.screenshot({ path: OUT + `draw-${name}.png` });
  p.once('dialog', (dlg) => dlg.accept());
  await p.click('#gameLeave');
  await p.waitForSelector('#joinForm:not([hidden])', { timeout: 3000 });
  await p.context().close();
}

// 擂台页输入画图猜词房间码会跳过来
const e = await player('跳转');
await e.goto(BASE + 'pad.html');
await e.fill('#nameInput', '跳转');
await e.fill('#codeInput', code);
await e.click('#joinBtn');
await e.waitForURL(/draw\.html\?room=/, { timeout: 8000 });
check('擂台页加入画图房间会跳到画图页', true);

check('页面无脚本错误', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
