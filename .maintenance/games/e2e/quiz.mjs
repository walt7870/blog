// 博客知识抢答：开房、一个人也能开局、好友用链接加入、房主选专题和题数并同步、擂台页跳转、
// 作答后锁定、别人只看到“已答”、刷新回座位恢复自己的选择、中途加入下一题开始答、
// 全部答完提前公布（答案、讲解、原文链接）、逐帧检查公布前收不到答案/讲解/出处/别人的选择、
// 整局结束的排名和回看、再来一局、各尺寸无溢出、无脚本错误。
// 本机运行时中继需带 QUIZ_CFG='{"ANSWER_MS":8000,"REVEAL_MS":1500}' 才能较快打完；
// 不带就是正式计时（每题 15 秒，公布停 8 秒）。线上运行加 LIVE=1，会逐个请求原文链接。
import { existsSync } from 'node:fs';
import { BASE, OUT, launch, phone, check, errors } from './lib.mjs';

const LIVE = !!process.env.LIVE;
const REPO = new URL('../../../', import.meta.url).pathname;
const browser = await launch();
const frames = new Map();   // 名字 -> 收到的全部文本帧
async function player(name, size) {
  const p = await phone(browser, name, size);
  frames.set(name, []);
  p.on('websocket', (ws) => ws.on('framereceived', (f) => frames.get(name).push(String(f.payload))));
  p.tag = name;
  return p;
}
const phase = (p) => p.evaluate(() => document.querySelector('#panel').dataset.phase);
const waitPhase = (p, ph, timeout = 30000) => p.waitForFunction((x) => document.querySelector('#panel').dataset.phase === x, ph, { timeout });
const qText = (p) => p.textContent('#qText');

const a = await player('阿强');
await a.goto(BASE + 'quiz.html');
await a.screenshot({ path: OUT + 'quiz-landing.png' });
await a.fill('#nameInput', '阿强');
await a.click('#createBtn');
await a.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const code = (await a.textContent('#roomCode')).trim();
const url = a.url();
check('开房后地址带房间码', new URL(url).searchParams.get('room') === code, url);
check('邀请文案指向知识抢答页面', (await a.inputValue('#inviteText')).includes('quiz.html?room=' + code));
check('一个人也能开始', !(await a.isDisabled('#roomStart')));
{
  const qrUrl = await a.getAttribute('#roomQrImg', 'data-url');
  const src = await a.getAttribute('#roomQrImg', 'src');
  check('大厅二维码编码的就是邀请链接（只带房间码）', qrUrl === new URL('quiz.html?room=' + code, url).href && /^data:image\//.test(src || ''), qrUrl);
  if (LIVE) check('线上二维码是 https 地址', qrUrl.startsWith('https://'), qrUrl);
  const decoded = await a.evaluate(async () => {
    if (!('BarcodeDetector' in window)) return null;
    const img = document.getElementById('roomQrImg'); await img.decode();
    return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(img))[0]?.rawValue || '';
  });
  if (decoded !== null) check('二维码扫出来是邀请链接', decoded === qrUrl, decoded);
  await a.click('#roomQr');
  check('点二维码放大', await a.isVisible('#qrSheetImg') && (await a.getAttribute('#qrSheetImg', 'data-url')) === qrUrl);
  await a.click('#qrSheetClose');
  check('放大层可关闭', await a.isHidden('#qrSheet'));
}

const others = [];
for (const n of ['小美', '大熊']) {
  const p = await player(n);
  await p.goto(url);
  await p.fill('#nameInput', n);
  await p.click('#joinBtn');
  await p.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
  others.push(p);
}
const all = [a, ...others];
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li').length === 3);
check('房主看到 3 人', true);
check('非房主看不到开始按钮', await others[0].isHidden('#roomStart'));
check('非房主不能选专题', await others[0].isDisabled('#catTiles .cat'));
await a.click('#catTiles .cat:has-text("推理部署")');
await a.click('#countTiles .cat:has-text("5 题")');
await others[0].waitForFunction(() => document.querySelector('#catTiles .cat[aria-checked="true"]')?.textContent.startsWith('推理部署')
  && document.querySelector('#countTiles .cat[aria-checked="true"]')?.textContent === '5 题');
check('房主选的专题和题数同步给所有人', true);
await a.screenshot({ path: OUT + 'quiz-lobby-390.png', fullPage: true });

// 擂台页打开抢答房间码会跳到抢答页
const stray = await player('路人');
await stray.goto(BASE + `pad.html?room=${code}`);
await stray.fill('#nameInput', '路人');
await stray.click('#joinBtn');
await stray.waitForURL(/quiz\.html\?room=/, { timeout: 8000 });
check('擂台页加入抢答房间会跳到抢答页', stray.url().includes('quiz.html?room=' + code));
await stray.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
await stray.click('#roomLeave');
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li').length === 3);

const t0 = Date.now();
await a.click('#roomStart');
await Promise.all(all.map((p) => p.waitForSelector('#gameView:not([hidden])', { timeout: 8000 })));
await waitPhase(a, 'question');
check('开局后所有人看到同一道题和 4 个选项', new Set(await Promise.all(all.map(qText))).size === 1 && (await a.$$('#optBox .opt')).length === 4);
check('题目标出专题', (await a.textContent('#qCat')) === '推理部署');
await a.screenshot({ path: OUT + 'quiz-question-390.png' });

// 阿强先答：自己的按钮锁定，别人只看到“已答”
await a.click('#optBox .opt >> nth=1');
await a.waitForSelector('#optBox .opt.mine');
check('作答后锁定，不能改', (await a.$$eval('#optBox .opt', (bs) => bs.every((b) => b.disabled))));
await others[0].waitForFunction(() => [...document.querySelectorAll('#seatList .seat')].some((s) => s.textContent.includes('阿强') && s.textContent.includes('已答')));
check('其他人看到阿强已答', true);
check('其他人看不到阿强选了哪个', (await others[0].$$('#optBox .opt.mine')).length === 0);

// 刷新回座位：恢复自己的选择
await a.reload();
await a.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
await a.waitForSelector('#optBox .opt.mine', { timeout: 5000 }).catch(() => {});
check('刷新后恢复自己已选的答案', (await a.$$eval('#optBox .opt', (bs) => bs.findIndex((b) => b.classList.contains('mine')))) === 1);

// 中途加入：这一题只能看
const late = await player('晚到');
await late.goto(url);
await late.fill('#nameInput', '晚到');
await late.click('#joinBtn');
await late.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
check('中途加入的人这一题不能答', (await late.textContent('#panelTitle')).includes('先看着') && await late.$$eval('#optBox .opt', (bs) => bs.every((b) => b.disabled)));

// 剩下两人答完立即公布
const firstQ = await qText(a);
for (const p of others) await p.click('#optBox .opt >> nth=0');
await waitPhase(a, 'reveal', 6000);
check('所有人答完提前公布', Date.now() - t0 < 14000, `${Date.now() - t0} ms`);
check('公布时标出正确答案', (await a.$$('#optBox .opt.right')).length === 1);
const why = (await a.textContent('#panelText')).trim();
check('公布时给出讲解', why.length > 8, why);
const href = await a.getAttribute('#srcLink', 'href');
check('原文链接指向博客文章', /^\/blog\/docs\/.+(\.html|\/)$/.test(href || ''), href);
const md = REPO + href.replace(/^\/blog\//, '').replace(/\.html$/, '.md').replace(/\/$/, '/index.md');
check('原文链接对应的文章存在', existsSync(md), md);
const right = await a.$$eval('#optBox .opt', (bs) => bs.findIndex((b) => b.classList.contains('right')));
const title = await a.textContent('#panelTitle');
check('阿强的对错提示与正确答案一致', right === 1 ? title.startsWith('答对了 +') : title === '答错了', title);
await a.screenshot({ path: OUT + 'quiz-reveal-390.png', fullPage: true });

// 后面几题：晚到的人从第 2 题开始答；所有人随机作答，最后一题故意不答
const linkSet = new Set([href]);
for (let k = 2; k <= 5; k++) {
  await waitPhase(a, 'question', 20000);
  await a.waitForFunction((t) => document.querySelector('#qText').textContent !== t, firstQ);
  if (k === 2) check('晚到的人下一题可以答', !(await late.isDisabled('#optBox .opt >> nth=0')));
  for (const p of [...all, late]) if (k < 5 || p !== late) await p.click(`#optBox .opt >> nth=${(k + p.tag.length) % 4}`).catch(() => {});
  if (k === 5) {
    await waitPhase(a, 'reveal', 25000);
    check('不答的人超时后照样公布', (await late.textContent('#panelTitle')) === '没来得及作答');
  } else await waitPhase(a, 'reveal', 6000);
  linkSet.add(await a.getAttribute('#srcLink', 'href'));
}
await waitPhase(a, 'over', 20000);
await a.screenshot({ path: OUT + 'quiz-over-390.png', fullPage: true });
const rows = await a.$$eval('.score-list li', (ls) => ls.map((l) => ({ name: l.querySelector('.nm').textContent, score: Number(l.querySelector('b').textContent) })));
check('结束时列出 4 人排名并按分数排序', rows.length === 4 && rows.every((r, i) => !i || rows[i - 1].score >= r.score), JSON.stringify(rows));
check('回看列出 5 道题和原文链接', (await a.$$('#reviewList li')).length === 5 && (await a.$$('#reviewList a')).length === 5);
check('同一局题目出自不同文章', linkSet.size === 5, [...linkSet].join(' '));
const marks = await late.$$eval('#reviewList .mk', (ms) => ms.map((m) => m.textContent));
check('晚到的人第 1 题记为未参加、最后一题记为未答', marks[0] === '–' && marks[4] === '–', marks.join(''));

// 逐帧检查：公布前没有答案、讲解、出处、别人的选择
let leaks = 0, qFrames = 0;
for (const [, list] of frames) {
  for (const f of list) {
    let m; try { m = JSON.parse(f); } catch { continue; }
    if (m.t !== 'quiz' || m.s.phase !== 'question') continue;
    qFrames++;
    const q = m.s.question || {};
    if (Object.keys(q).some((k) => !['cat', 'q', 'o'].includes(k))) leaks++;
    if (m.s.players.some((p) => 'ok' in p || 'gain' in p || 'pick' in p)) leaks++;
    if (Object.keys(m.me || {}).some((k) => !['pick', 'marks'].includes(k))) leaks++;
  }
}
check('公布前任何手机都收不到答案、讲解、出处和别人的选择', leaks === 0 && qFrames > 10, `检查 ${qFrames} 帧，泄露 ${leaks}`);

if (LIVE) {
  let bad = [];
  const links = await a.$$eval('#reviewList a', (as) => as.map((x) => x.href));
  for (const l of links) { const r = await fetch(l); if (r.status !== 200) bad.push(`${r.status} ${l}`); }
  check('线上原文链接都能打开', bad.length === 0, bad.join(' '));
}

// 宽屏、横屏、最窄（结束页最长）
for (const [w, h, n] of [[1440, 900, '1440'], [844, 390, '844x390'], [320, 640, '320']]) {
  await a.setViewportSize({ width: w, height: h });
  await a.waitForTimeout(300);
  const of = await a.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('#gameView *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1));
  check(`${n} 无横向溢出`, !of);
  await a.screenshot({ path: OUT + `quiz-over-${n}.png` });
}
await a.setViewportSize({ width: 390, height: 844 });

// 再来一局：题目不和上一局重复
await a.click('.over-acts .btn.primary');
await waitPhase(late, 'question', 8000);
const newQ = await qText(a);
check('再来一局，晚到的人也参加', !(await late.isDisabled('#optBox .opt >> nth=0')));
for (const [w, h, n] of [[844, 390, '844x390'], [320, 640, '320']]) {
  await a.setViewportSize({ width: w, height: h });
  await a.waitForTimeout(200);
  const of = await a.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('#gameView *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1));
  check(`答题中 ${n} 无横向溢出`, !of);
  await a.screenshot({ path: OUT + `quiz-question-${n}.png` });
}
check('新一局换了题', newQ !== firstQ);

// 抢答页打开擂台房间码会跳到擂台页
const arena = await player('擂台');
await arena.goto(BASE + 'pad.html');
await arena.fill('#nameInput', '擂台主');
await arena.click('#createBtn');
await arena.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const acode = (await arena.textContent('#roomCode')).trim();
const x = await player('串门');
await x.goto(BASE + `quiz.html?room=${acode}`);
await x.fill('#nameInput', '串门');
await x.click('#joinBtn');
await x.waitForURL(/pad\.html\?room=/, { timeout: 8000 });
check('抢答页加入擂台房间会跳到擂台页', x.url().includes('pad.html?room=' + acode));

check('页面无脚本错误', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
