// 离线联机试验页（games/lan/）：两个浏览器不经服务器直连。
// 用假摄像头拿到授权，连接码走「复制粘贴」；另外检查二维码能被 jsQR 读回、断网能打开、缓存不接管别的页面。
// 用法：BASE=http://127.0.0.1:18962/blog/games/ node .maintenance/games/e2e/lan.mjs
import { BASE, OUT, launch, phone, check, errors } from './lib.mjs';

const URL_ = BASE + 'lan/index.html';
const browser = await launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const a = await phone(browser, 'A', { width: 390, height: 844 }, { permissions: ['camera'] });
const b = await phone(browser, 'B', { width: 360, height: 640 }, { permissions: ['camera'] });

await a.goto(URL_);
await b.goto(URL_);
await a.waitForFunction(() => document.getElementById('offlinePill').dataset.state === 'ok', null, { timeout: 15000 });
check('离线副本就绪', true, await a.textContent('#offlinePill'));

// 编码还原：自己打包的码能还原成浏览器认的描述
const codec = await a.evaluate(async () => {
  const pc = new RTCPeerConnection({ iceServers: [] });
  pc.createDataChannel('x', { negotiated: true, id: 0 });
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((r) => setTimeout(r, 1500));
  const packed = window.__lan.pack(pc.localDescription.sdp, 'o');
  const back = window.__lan.toSdp(window.__lan.unpack(packed));
  const pc2 = new RTCPeerConnection({ iceServers: [] });
  pc2.createDataChannel('x', { negotiated: true, id: 0 });
  let err = '';
  try { await pc2.setRemoteDescription(back); } catch (e) { err = e.message; }
  pc.close(); pc2.close();
  return { len: packed.length, err };
});
check('连接码可还原', !codec.err, `码长 ${codec.len} 字符 ${codec.err}`);

// A 开局
await a.click('#hostBtn');
await a.waitForSelector('#showView:not([hidden])', { timeout: 10000 });
const offer = await a.inputValue('#codeOut');
check('开局码是本页地址加 #j=', offer.startsWith(URL_.replace(/index\.html$/, '')) && offer.includes('#j=1~o~'), offer.slice(0, 80) + '…');

// 二维码能被扫码库读回
const decoded = await a.evaluate(async () => {
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = '../js/vendor/jsqr.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
  const img = document.getElementById('qrImg');
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const r = window.jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return { data: r?.data || '', size: img.naturalWidth };
});
check('二维码能读回开局码', decoded.data === offer, `${decoded.size}px`);
await a.screenshot({ path: OUT + 'lan-host-qr.png', fullPage: true });

// B 扫码（粘贴）加入
await b.click('#joinBtn');
await b.waitForSelector('#scanView:not([hidden])');
await b.waitForFunction(() => /放进框里|粘贴/.test(document.getElementById('scanMsg').textContent), null, { timeout: 8000 });
await b.screenshot({ path: OUT + 'lan-scan.png', fullPage: true });
// 先粘错：粘 A 的码给 A 自己的角色检查放在后面；这里粘一段乱码
await b.evaluate(() => { document.getElementById('pasteBox').open = true; });
await b.fill('#codeIn', 'hello');
await b.click('#pasteBtn');
check('乱码被拒', /不是本页的连接码/.test(await b.textContent('#scanMsg')));
await b.fill('#codeIn', offer);
await b.click('#pasteBtn');
await b.waitForSelector('#showView:not([hidden])', { timeout: 10000 });
const answer = await b.inputValue('#codeOut');
check('加入方出示应答码', answer.includes('#j=1~a~'));
check('加入方没有「去扫」按钮', await b.isHidden('#showNext'));
await b.screenshot({ path: OUT + 'lan-guest-qr.png', fullPage: true });

// A 扫应答码：先拿自己的开局码试，应被拒
await a.click('#showNext');
await a.waitForSelector('#scanView:not([hidden])');
await a.waitForFunction(() => /放进框里|粘贴/.test(document.getElementById('scanMsg').textContent), null, { timeout: 8000 });
await a.evaluate(() => { document.getElementById('pasteBox').open = true; });
await a.fill('#codeIn', offer);
await a.click('#pasteBtn');
check('扫到自己的开局码被拒', /自己这边的开局码/.test(await a.textContent('#scanMsg')));
const t0 = Date.now();
await a.fill('#codeIn', answer);
await a.click('#pasteBtn');
await a.waitForFunction(() => window.__lan.state().open, null, { timeout: 15000 });
await b.waitForFunction(() => window.__lan.state().open, null, { timeout: 15000 });
check('两边数据通道打开', true, `${Date.now() - t0} ms`);
check('加入方自动跳到结果页', await b.isVisible('#linkView'));

// 延迟与拖点
await a.waitForTimeout(2500);
const sa = await a.evaluate(() => window.__lan.state());
check('A 测到延迟', sa.rtt !== null && sa.rtt < 100, `${sa.rtt?.toFixed(1)} ms，收 ${sa.got} 丢 ${sa.lost}`);
check('线路是局域网直连', /局域网直连/.test(sa.path), sa.path);
const box = await a.locator('#pad').boundingBox();
await a.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.75);
await a.mouse.down();
await a.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 4 });
await b.waitForFunction(() => window.__lan.state().peer.x !== null, null, { timeout: 3000 });
const pb = await b.evaluate(() => window.__lan.state().peer);
check('对方看到我的点', Math.abs(pb.x - 0.3) < 0.05 && Math.abs(pb.y - 0.7) < 0.05, `${pb.x.toFixed(2)}, ${pb.y.toFixed(2)}`);
await a.mouse.up();
await a.screenshot({ path: OUT + 'lan-linked.png', fullPage: true });
await b.screenshot({ path: OUT + 'lan-linked-b.png', fullPage: true });
const diag = await a.evaluate(() => window.__lan.diagText());
check('诊断信息包含对方浏览器和线路', /对方：\S/.test(diag) && /线路：局域网直连/.test(diag));

// 断网：本页能从本机副本打开；其他游戏页不被接管
await a.context().setOffline(true);
await a.reload();
check('断网后本页还能打开', (await a.title()).includes('两台手机直连'));
const other = await a.evaluate(() => fetch('../party.html').then(() => 'ok', () => 'fail'));
check('断网时别的页面不从本页缓存取', other === 'fail');
await a.context().setOffline(false);
const pad = await b.context().newPage();
await pad.goto(BASE + 'pad.html');
const ctrl = await pad.evaluate(() => !!navigator.serviceWorker?.controller);
check('手机房间页不受离线缓存接管', !ctrl);

// 断开：A 关页面，B 显示断了
await a.close();
await b.waitForFunction(() => /断/.test(document.getElementById('verdict').textContent), null, { timeout: 20000 }).then(
  () => check('对方离开后提示断开', true, '“' + '' + '”'),
  () => check('对方离开后提示断开', false),
);

check('页面无报错', errors.length === 0, errors.join(' | '));
await browser.close();
