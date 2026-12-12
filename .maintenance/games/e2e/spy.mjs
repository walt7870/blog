// 词语卧底：开房、好友用链接加入、房主选词库、4 人开局、每人只看到自己的词、
// 任何手机在公布前收不到别人的词（逐帧检查 WebSocket）、不能说出自己的词、刷新回座位拿回词、
// 中途加入的人观战、投票出局公布身份、整局结束公布双方的词和分数、擂台与卧底房间码互相跳转。
// 本机运行时中继需带 SPY_CFG='{"SPEAK_MS":8000,"VOTE_MS":8000,"REVEAL_MS":1500}' 才能较快打完。
import { BASE, OUT, launch, phone, check, errors } from './lib.mjs';

const browser = await launch();
const frames = new Map();   // 名字 -> 收到的全部文本帧
async function player(name, size) {
  const p = await phone(browser, name, size);
  frames.set(name, []);
  p.on('websocket', (ws) => ws.on('framereceived', (f) => frames.get(name).push(String(f.payload))));
  p.tag = name;
  return p;
}

const a = await player('阿强');
await a.goto(BASE + 'spy.html');
await a.screenshot({ path: OUT + 'spy-landing.png' });
await a.fill('#nameInput', '阿强');
await a.click('#createBtn');
await a.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const code = (await a.textContent('#roomCode')).trim();
const url = a.url();
check('开房后地址带房间码', new URL(url).searchParams.get('room') === code, url);
check('邀请文案指向词语卧底页面', (await a.inputValue('#inviteText')).includes('spy.html?room=' + code));
check('人不够时开始按钮不可用', await a.isDisabled('#roomStart'));

const others = [];
for (const n of ['小美', '大熊', '阿珍']) {
  const p = await player(n);
  await p.goto(url);
  await p.fill('#nameInput', n);
  await p.click('#joinBtn');
  await p.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
  others.push(p);
}
const all = [a, ...others];
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li:not(.empty)').length === 4);
check('房主看到 4 人', true);
check('非房主看不到开始按钮', await others[0].isHidden('#roomStart'));
check('非房主不能选词库', await others[0].isDisabled('.cat'));
await a.click('.cat:has-text("吃的")');
await others[0].waitForFunction(() => document.querySelector('.cat[aria-checked="true"]')?.textContent === '吃的');
check('房主选的词库同步给所有人', true);
await a.screenshot({ path: OUT + 'spy-lobby-390.png', fullPage: true });

// 擂台页打开卧底房间码会跳到卧底页
const stray = await player('路人');
await stray.goto(BASE + `pad.html?room=${code}`);
await stray.fill('#nameInput', '路人');
await stray.click('#joinBtn');
await stray.waitForURL(/spy\.html\?room=/, { timeout: 8000 });
check('擂台页加入卧底房间会跳到卧底页', stray.url().includes('spy.html?room=' + code));
await stray.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
await stray.click('#roomLeave');
await a.waitForFunction(() => document.querySelectorAll('#roomRoster li:not(.empty)').length === 4);

await a.click('#roomStart');
await Promise.all(all.map((p) => p.waitForSelector('#gameView:not([hidden])', { timeout: 8000 })));
check('开局后词默认遮住', (await a.textContent('#wordText')) === '••••');
const words = {};
for (const p of all) { await p.click('#wordCard'); words[p.tag] = (await p.textContent('#wordText')).trim(); }
const counts = {};
for (const w of Object.values(words)) counts[w] = (counts[w] || 0) + 1;
const civ = Object.keys(counts).find((w) => counts[w] === 3), spyWord = Object.keys(counts).find((w) => counts[w] === 1);
check('3 人同词、1 人不同', !!civ && !!spyWord, JSON.stringify(words));
const spyName = Object.keys(words).find((n) => words[n] === spyWord);
await a.screenshot({ path: OUT + 'spy-word-390.png' });

// 刷新回座位：拿回自己的词
const reloader = others[1];
await reloader.reload();
await reloader.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
await reloader.click('#wordCard');
check('刷新后回到原座位并拿回自己的词', (await reloader.textContent('#wordText')).trim() === words[reloader.tag]);

// 中途加入：观战
const late = await player('晚到');
await late.goto(url);
await late.fill('#nameInput', '晚到');
await late.click('#joinBtn');
await late.waitForSelector('#gameView:not([hidden])', { timeout: 8000 });
check('中途加入的人观战、看不到词', (await late.textContent('#panelTitle')).includes('已经开始') && await late.isHidden('#wordCard'));

async function speakRound(first) {
  for (let k = 0; k < 12; k++) {
    let spoke = false;
    for (const p of all) {
      if (!(await p.isVisible('#sayForm'))) continue;
      if (first) {
        await p.fill('#sayInput', '我觉得是' + words[p.tag]);
        await p.click('#sayBtn');
        await p.waitForFunction(() => document.querySelector('#panelError').textContent.includes('不能直接出现'));
        check('描述里带自己的词会被拒绝', true);
        await p.screenshot({ path: OUT + 'spy-speak-390.png' });
        first = false;
      }
      await p.fill('#sayInput', p.tag + '的描述' + k);
      await p.click('#sayBtn');
      spoke = true;
      await p.waitForTimeout(200);
    }
    if (await a.evaluate(() => document.querySelector('#panel').dataset.phase === 'vote')) return true;
    if (!spoke) await a.waitForTimeout(250);
  }
  return false;
}
check('第一轮所有人描述完进入投票', await speakRound(true));
check('描述列表出现 4 条', (await a.$$('#sayList .say')).length === 4);
await a.screenshot({ path: OUT + 'spy-vote-390.png', fullPage: true });
// 平民都投卧底，卧底投第一个平民
for (const p of all) {
  const target = p.tag === spyName ? Object.keys(words).find((n) => n !== spyName) : spyName;
  await p.click(`.vote-btn:has-text("${target}")`);
}
await a.waitForFunction(() => document.querySelector('#panel').dataset.phase === 'reveal', null, { timeout: 8000 });
check('投票后公布出局者身份', (await a.textContent('#panelTitle')).includes(spyName) && (await a.textContent('#panelText')).includes('卧底'));
await a.screenshot({ path: OUT + 'spy-reveal-390.png' });
await a.waitForFunction(() => document.querySelector('#panel').dataset.phase === 'over', null, { timeout: 8000 });
const overText = await a.textContent('#panelText');
check('结束公布双方的词', overText.includes(civ) && overText.includes(spyWord), overText);
check('平民赢', (await a.textContent('#panelTitle')).includes('平民赢'));
await a.screenshot({ path: OUT + 'spy-over-390.png', fullPage: true });

// 逐帧检查：公布前没有任何人收到别人的词
let leaks = 0;
for (const [n, list] of frames) {
  const mine = words[n];
  for (const f of list) {
    let m; try { m = JSON.parse(f); } catch { continue; }
    if (m.t !== 'spy' || m.s.phase === 'over') continue;
    for (const w of [civ, spyWord]) if (w !== mine && f.includes(w)) leaks++;
  }
}
check('公布前任何手机都收不到别人的词', leaks === 0, `泄露 ${leaks} 帧`);

// 再来一局：晚到的人加入
await a.click('.over-acts .btn.primary');
await late.waitForSelector('#wordCard:not([hidden])', { timeout: 8000 });
check('再来一局时观战的人加入', true);

// 宽屏、横屏、最窄
for (const [w, h, n] of [[1440, 900, '1440'], [844, 390, '844x390'], [320, 640, '320']]) {
  await a.setViewportSize({ width: w, height: h });
  await a.waitForTimeout(300);
  const of = await a.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('#gameView *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1));
  check(`${n} 无横向溢出`, !of);
  await a.screenshot({ path: OUT + `spy-game-${n}.png` });
}

// 擂台房间码在卧底页打开会跳回擂台页
const arena = await player('擂台');
await arena.goto(BASE + 'pad.html');
await arena.fill('#nameInput', '擂台主');
await arena.click('#createBtn');
await arena.waitForSelector('#roomView:not([hidden])', { timeout: 8000 });
const acode = (await arena.textContent('#roomCode')).trim();
const x = await player('串门');
await x.goto(BASE + `spy.html?room=${acode}`);
await x.fill('#nameInput', '串门');
await x.click('#joinBtn');
await x.waitForURL(/pad\.html\?room=/, { timeout: 8000 });
check('卧底页加入擂台房间会跳到擂台页', x.url().includes('pad.html?room=' + acode));

check('页面无脚本错误', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
