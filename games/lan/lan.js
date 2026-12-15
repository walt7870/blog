// 两台手机不经服务器直连的连通性小样。
// 原理：浏览器之间用 WebRTC 数据通道直连；本来要靠服务器交换的「连接信息」改成互扫两次二维码。
// 不配 STUN/TURN，只用局域网地址（host 候选），所以两台手机要在同一个热点或 WiFi 下，不需要外网。
// 二维码里只放重建连接描述必需的几项（ufrag、pwd、证书指纹、DTLS 角色、局域网地址），对方按模板还原成 SDP。
"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const T0 = performance.now();
  const logLines = [];
  function log(msg) {
    const line = `${((performance.now() - T0) / 1000).toFixed(1).padStart(5)}s  ${msg}`;
    logLines.push(line);
    $("log").textContent = logLines.join("\n");
  }

  /* ---------------- 页面切换 ---------------- */
  const VIEWS = ["homeView", "showView", "scanView", "linkView"];
  function setView(id) {
    for (const v of VIEWS) $(v).hidden = v !== id;
    scrollTo({ top: 0 });
  }

  const isWx = /MicroMessenger/i.test(navigator.userAgent);
  if (isWx) $("wxBanner").hidden = false;

  function browserName(ua = navigator.userAgent) {
    const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : "其他系统";
    const br = /MicroMessenger/.test(ua) ? "微信" : /EdgA?\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "其他浏览器";
    const ver = (ua.match(/(?:OS |Android |Chrome\/|Version\/)([\d._]+)/) || [])[1] || "";
    return `${os} ${br}${ver ? " " + ver.replace(/_/g, ".") : ""}`;
  }

  /* ---------------- 离线副本 ---------------- */
  let offlineState = "未检查";
  function pill(state, text) {
    $("offlinePill").dataset.state = state;
    $("offlinePill").textContent = text;
    offlineState = text;
  }
  async function checkOffline() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      pill("bad", isWx ? "微信里不能存到本机，断网后会打不开。请换 Safari 或 Chrome。" : "这个浏览器不能存到本机，断网后会打不开。请换 Safari 或 Chrome。");
      return;
    }
    try {
      await navigator.serviceWorker.register("sw.js", { scope: "./" });
    } catch (e) {
      pill("bad", "没能存到本机，断网后会打不开。联网刷新一次再看。");
      log(`离线缓存注册失败：${e.name}`);
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    for (let i = 0; i < 20; i++) {
      const st = await new Promise((res) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => res(e.data);
        (reg.active || navigator.serviceWorker.controller)?.postMessage("status", [ch.port2]);
        setTimeout(() => res(null), 1500);
      });
      if (st?.ready) {
        pill("ok", "已存到本机：断网后也能打开本页");
        log(`离线副本就绪 ${st.version}`);
        return;
      }
      pill("wait", "正在存到本机，先别断网…");
      await new Promise((r) => setTimeout(r, 1000));
    }
    pill("bad", "还没存完。保持联网，刷新一次再看。");
  }
  checkOffline();

  /* ---------------- 连接码：打包与还原 ---------------- */
  const SETUP = { actpass: "x", active: "a", passive: "p" };
  const SETUP_BACK = { x: "actpass", a: "active", p: "passive" };
  const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

  function hostCandidates(sdp) {
    const out = [];
    for (const m of sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)) out.push(`${m[1]}/${m[2]}`);
    return [...new Set(out)].slice(0, 8);
  }
  function pack(sdp, role) {
    const get = (k) => (sdp.match(new RegExp(`^a=${k}:(.+?)\\s*$`, "m")) || [])[1];
    const fp = (sdp.match(/^a=fingerprint:sha-256 ([0-9A-Fa-f:]+)/m) || [])[1];
    const setup = SETUP[get("setup")];
    const ufrag = get("ice-ufrag"), pwd = get("ice-pwd");
    if (!fp || !setup || !ufrag || !pwd) throw new Error("连接描述缺字段");
    const fpBytes = fp.split(":").map((h) => parseInt(h, 16));
    return ["1", role, ufrag, pwd, b64u(fpBytes), setup, hostCandidates(sdp).join(",")].join("~");
  }
  function unpack(text) {
    let s = String(text || "").trim();
    const at = s.indexOf("#j=");
    if (at >= 0) s = s.slice(at + 3);
    const f = s.split("~");
    if (f.length !== 7 || f[0] !== "1" || !/^[oa]$/.test(f[1]) || !SETUP_BACK[f[5]]) return null;
    try {
      return { role: f[1], ufrag: f[2], pwd: f[3], fp: unb64u(f[4]), setup: SETUP_BACK[f[5]], cands: f[6] ? f[6].split(",") : [] };
    } catch { return null; }
  }
  function toSdp(c) {
    const fp = [...c.fp].map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
    const lines = [
      "v=0",
      `o=- ${Math.floor(Math.random() * 1e15)} 2 IN IP4 127.0.0.1`,
      "s=-",
      "t=0 0",
      "a=group:BUNDLE 0",
      "a=msid-semantic: WMS",
      "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
      "c=IN IP4 0.0.0.0",
      ...c.cands.map((x, i) => {
        const cut = x.lastIndexOf("/");
        return `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${x.slice(0, cut)} ${x.slice(cut + 1)} typ host generation 0`;
      }),
      `a=ice-ufrag:${c.ufrag}`,
      `a=ice-pwd:${c.pwd}`,
      "a=ice-options:trickle",
      `a=fingerprint:sha-256 ${fp}`,
      `a=setup:${c.setup}`,
      "a=mid:0",
      "a=sctp-port:5000",
      "a=max-message-size:262144",
    ];
    return { type: c.role === "o" ? "offer" : "answer", sdp: lines.join("\r\n") + "\r\n" };
  }
  function describeCands(list) {
    if (!list.length) return "无";
    return list.map((x) => {
      const addr = x.slice(0, x.lastIndexOf("/"));
      return addr.endsWith(".local") ? "隐藏地址(mDNS)" : addr.includes(":") ? `IPv6 ${addr}` : `IPv4 ${addr}`;
    }).join("，");
  }

  /* ---------------- 二维码 ---------------- */
  function codeUrl(payload) { return `${location.origin}${location.pathname}#j=${payload}`; }
  function showCode(payload, opts) {
    const url = codeUrl(payload);
    const qr = qrcode(0, "L");
    qr.addData(url);
    qr.make();
    $("qrImg").src = qr.createDataURL(6, 2);
    $("qrImg").dataset.url = url;
    $("codeOut").value = url;
    $("showStep").textContent = opts.step;
    $("showTitle").textContent = opts.title;
    $("showHint").textContent = opts.hint;
    $("showNext").hidden = !opts.next;
    setView("showView");
  }
  $("copyBtn").addEventListener("click", () => copyText($("codeOut").value, $("copyBtn")));

  /* ---------------- 扫码 ---------------- */
  let stream = null, scanTimer = 0, detector = null, scanExpect = "", scanCb = null;
  const canvas = document.createElement("canvas");
  const scanMsg = (t) => { $("scanMsg").textContent = t; };

  function loadJsQR() {
    if (window.jsQR) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "../js/vendor/jsqr.js";
      s.onload = () => res();
      s.onerror = () => rej(new Error("jsqr"));
      document.head.append(s);
    });
  }
  async function getCamera() {
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  }
  function stopCamera() {
    clearTimeout(scanTimer);
    scanTimer = 0;
    if (stream) for (const t of stream.getTracks()) t.stop();
    stream = null;
    $("cam").srcObject = null;
  }
  async function startScan(expect, opts, cb) {
    scanExpect = expect;
    scanCb = cb;
    $("scanStep").textContent = opts.step;
    $("scanTitle").textContent = opts.title;
    $("codeIn").value = "";
    $("pasteBox").open = false;
    setView("scanView");
    scanMsg("正在打开摄像头…");
    if (!navigator.mediaDevices?.getUserMedia) {
      scanMsg("这个浏览器不能用摄像头扫码。换 Safari 或 Chrome，或用下面的粘贴。");
      $("pasteBox").open = true;
      return;
    }
    try {
      stream = await getCamera();
    } catch (e) {
      log(`摄像头打不开：${e.name}`);
      scanMsg(e.name === "NotAllowedError" ? "没有拿到摄像头权限。在浏览器设置里允许后重试，或用下面的粘贴。" : "摄像头打不开，可以用下面的粘贴。");
      $("pasteBox").open = true;
      return;
    }
    if (scanCb !== cb) return stopCamera(); // 等权限时已经取消了
    $("cam").srcObject = stream;
    await $("cam").play().catch(() => {});
    scanMsg("把对方屏幕上的二维码放进框里");
    detector = null;
    if ("BarcodeDetector" in window) {
      try {
        const formats = await BarcodeDetector.getSupportedFormats?.();
        if (!formats || formats.includes("qr_code")) detector = new BarcodeDetector({ formats: ["qr_code"] });
      } catch { detector = null; }
    }
    if (!detector) {
      try { await loadJsQR(); } catch { scanMsg("扫码组件没加载出来，用下面的粘贴。"); $("pasteBox").open = true; return; }
    }
    log(`开始扫码（${detector ? "系统识别" : "jsQR"}）`);
    tick();
  }
  async function decodeFrame() {
    const v = $("cam");
    if (v.readyState < 2 || !v.videoWidth) return null;
    if (detector) {
      try {
        const r = await detector.detect(v);
        if (r[0]) return r[0].rawValue;
        return null;
      } catch { detector = null; await loadJsQR().catch(() => {}); }
    }
    if (!window.jsQR) return null;
    const side = Math.min(v.videoWidth, v.videoHeight);
    const size = Math.min(side, 640);
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    const r = window.jsQR(img.data, size, size, { inversionAttempts: "dontInvert" });
    return r ? r.data : null;
  }
  async function tick() {
    if (!stream) return;
    const text = await decodeFrame();
    if (text && accept(text)) return;
    if (stream) scanTimer = setTimeout(tick, 120);
  }
  function accept(text) {
    const c = unpack(text);
    if (!c) { scanMsg("这不是本页的连接码，换一个再扫。"); return false; }
    if (c.role !== scanExpect) {
      scanMsg(scanExpect === "o" ? "这是加入方的码。请扫「开局」那台手机上的码。" : "这是你自己这边的开局码。请扫对方点「我扫码加入」后出示的新码。");
      return false;
    }
    stopCamera();
    const cb = scanCb;
    scanCb = null;
    cb(c);
    return true;
  }
  $("pasteBtn").addEventListener("click", () => {
    if (!accept($("codeIn").value)) $("pasteBox").open = true;
  });

  /* ---------------- 直连 ---------------- */
  let pc = null, ctl = null, fast = null, role = "", openAt = 0, failTimer = 0, statsTimer = 0, pingTimer = 0;
  let myCands = [], peerCands = [], peerInfo = "", pathText = "", lastState = "";
  const pings = new Map(); // id -> 发出时间
  let pingId = 0, rtts = [], lost = 0, got = 0;
  const me = { x: null, y: null }, peer = { x: null, y: null };

  function closePeer() {
    clearTimeout(failTimer); clearInterval(statsTimer); clearInterval(pingTimer);
    failTimer = statsTimer = pingTimer = 0;
    if (pc) { pc.onconnectionstatechange = pc.oniceconnectionstatechange = null; try { pc.close(); } catch { /* 已关 */ } }
    pc = ctl = fast = null;
    openAt = 0;
    pings.clear(); rtts = []; lost = got = 0; pingId = 0;
    peer.x = peer.y = me.x = me.y = null;
    pathText = peerInfo = lastState = "";
  }
  function newPeer() {
    closePeer();
    pc = new RTCPeerConnection({ iceServers: [] });
    ctl = pc.createDataChannel("ctl", { negotiated: true, id: 0 });
    fast = pc.createDataChannel("fast", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    pc.oniceconnectionstatechange = () => log(`ICE：${pc.iceConnectionState}`);
    pc.onconnectionstatechange = () => onState(pc.connectionState);
    ctl.onopen = onOpen;
    ctl.onmessage = (e) => onMsg(e.data);
    fast.onmessage = (e) => onMsg(e.data);
    ctl.onclose = () => { if (openAt) onState("closed"); };
  }
  function gathered(ms = 4000) {
    return new Promise((res) => {
      if (pc.iceGatheringState === "complete") return res();
      const p = pc;
      const done = () => { if (p.iceGatheringState === "complete") { stop(); res(); } };
      const t = setTimeout(() => { stop(); log("收集地址超时，用已有的"); res(); }, ms);
      function stop() { clearTimeout(t); p.removeEventListener("icegatheringstatechange", done); }
      p.addEventListener("icegatheringstatechange", done);
    });
  }
  async function localCode(kind) {
    const desc = kind === "o" ? await pc.createOffer() : await pc.createAnswer();
    await pc.setLocalDescription(desc);
    await gathered();
    const sdp = pc.localDescription.sdp;
    myCands = hostCandidates(sdp);
    log(`本机地址：${describeCands(myCands)}`);
    if (!myCands.length) throw Object.assign(new Error("没有局域网地址"), { code: "nocand" });
    return pack(sdp, kind);
  }

  function busy(btn, on, text) {
    btn.disabled = on;
    if (text) btn.textContent = text;
  }

  // 开局方：出示开局码 → 扫对方的应答码 → 等连上
  async function host() {
    role = "开局方";
    busy($("hostBtn"), true, "正在准备…");
    log("我来开局");
    // 先拿摄像头权限：后面要扫码，iOS Safari 授权后才给出真实局域网地址，直连更容易成功
    let primed = null;
    try { primed = await getCamera(); log("摄像头已授权"); } catch (e) { log(`摄像头未授权：${e.name}`); }
    try {
      newPeer();
      const code = await localCode("o");
      showCode(code, {
        step: "第 1 步，共 2 步",
        title: "让对方扫这个码",
        hint: "对方在本页点「我扫码加入」，用页面里的扫码框扫。扫完对方会出示一个新码，再点下面的按钮去扫它。",
        next: true,
      });
    } catch (e) {
      failEarly(e);
    } finally {
      if (primed) for (const t of primed.getTracks()) t.stop();
      busy($("hostBtn"), false, "我来开局");
    }
  }
  $("hostBtn").addEventListener("click", host);
  $("showNext").addEventListener("click", () => {
    startScan("a", { step: "第 2 步，共 2 步", title: "扫对方出示的新二维码" }, async (c) => {
      peerCands = c.cands;
      log(`收到应答码，对方地址：${describeCands(c.cands)}`);
      showLinking("正在连接…", "两台手机正在直接握手，一般几秒内完成。");
      try {
        await pc.setRemoteDescription(toSdp(c));
        failTimer = setTimeout(() => { if (!openAt) fail("15 秒内没连上"); }, 15000);
      } catch (e) {
        log(`应答码用不了：${e.message}`);
        fail("对方的码用不了");
      }
    });
  });

  // 加入方：扫开局码 → 出示应答码 → 等开局方扫
  async function join(c) {
    role = "加入方";
    peerCands = c.cands;
    log(`收到开局码，对方地址：${describeCands(c.cands)}`);
    try {
      newPeer();
      await pc.setRemoteDescription(toSdp(c));
      const code = await localCode("a");
      showCode(code, {
        step: "第 2 步，共 2 步",
        title: "让开局方扫这个码",
        hint: "开局方点「对方已出示二维码，去扫」，扫完两台手机会自动连上，这一页会跳到测试结果。",
        next: false,
      });
    } catch (e) {
      failEarly(e);
    }
  }
  $("joinBtn").addEventListener("click", () => {
    log("我扫码加入");
    startScan("o", { step: "第 1 步，共 2 步", title: "扫开局那台手机上的二维码" }, join);
  });

  // 用系统相机扫到开局码会直接打开本页并带上 #j=…，直接进入加入流程
  (() => {
    const c = location.hash.startsWith("#j=") ? unpack(location.hash) : null;
    history.replaceState(null, "", location.pathname + location.search);
    if (c?.role === "o") { log("从链接带入开局码"); join(c); }
  })();

  function failEarly(e) {
    log(`准备失败：${e.code || e.name}：${e.message}`);
    showLinking("", "");
    setVerdict("bad", e.code === "nocand" ? "这台手机没有连上任何网络" : "这个浏览器建不了直连",
      e.code === "nocand" ? "先连上同一个热点或 WiFi（不需要有外网），再点「重新配对」。" : "换 Safari 或 Chrome 再试，把诊断信息发给我。");
  }

  /* ---------------- 连接状态与测试 ---------------- */
  function setVerdict(state, text, hint) {
    $("verdict").dataset.state = state;
    $("verdict").textContent = text;
    $("verdictHint").textContent = hint || "";
  }
  function showLinking(text, hint) {
    setVerdict("wait", text || "正在连接…", hint);
    $("stats").hidden = true;
    $("padWrap").hidden = true;
    $("copyMsg").textContent = "";
    setView("linkView");
  }
  function fail(why) {
    log(`失败：${why}`);
    setVerdict("bad", `没连上（${why}）`,
      "常见原因：两台手机不在同一个热点或 WiFi；安卓热点禁止设备互访；浏览器隐藏了本机地址。可以换另一台手机开局再试，并把诊断信息发给我。");
    $("stats").hidden = true;
    $("padWrap").hidden = true;
    setView("linkView");
  }
  function onState(s) {
    if (s === lastState) return;
    lastState = s;
    log(`连接：${s}`);
    if (s === "connecting" && !openAt && !$("showView").hidden && role === "加入方") showLinking("正在连接…", "开局方已经扫到，正在握手。");
    if (s === "disconnected" && openAt) setVerdict("wait", "信号断了，正在等恢复…", "两台手机靠近一点，或检查热点是否还开着。");
    if (s === "connected" && openAt) setVerdict("ok", "连上了：两台手机直接互通", "");
    if ((s === "failed" || s === "closed") && openAt) setVerdict("bad", "连接断了", "点「重新配对」再试一次。");
    if (s === "failed" && !openAt) fail("握手失败");
  }
  function send(ch, obj) {
    if (ch && ch.readyState === "open") { try { ch.send(JSON.stringify(obj)); } catch { /* 通道关闭中 */ } }
  }
  function onOpen() {
    openAt = performance.now();
    clearTimeout(failTimer);
    log("数据通道已打开");
    setVerdict("ok", "连上了：两台手机直接互通", "下面的延迟和丢包是实时测的。");
    $("stats").hidden = false;
    $("padWrap").hidden = false;
    setView("linkView");
    send(ctl, { t: "hi", ua: browserName() });
    pingTimer = setInterval(ping, 250);
    readPath();
    statsTimer = setInterval(readPath, 3000);
    requestAnimationFrame(draw);
  }
  function ping() {
    const now = performance.now();
    for (const [id, at] of pings) if (now - at > 1500) { pings.delete(id); lost++; }
    pings.set(++pingId, now);
    send(fast, { t: "p", i: pingId });
    const total = lost + got;
    $("rtt").textContent = rtts.length ? `${median(rtts).toFixed(0)} ms` : "–";
    $("loss").textContent = total ? `${((lost / total) * 100).toFixed(1)}%` : "–";
  }
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  function onMsg(data) {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.t === "p") send(fast, { t: "q", i: m.i });
    else if (m.t === "q") {
      const at = pings.get(m.i);
      if (at === undefined) return;
      pings.delete(m.i);
      got++;
      rtts.push(performance.now() - at);
      if (rtts.length > 40) rtts.shift();
    } else if (m.t === "m") { peer.x = m.x; peer.y = m.y; }
    else if (m.t === "hi") { peerInfo = String(m.ua || "").slice(0, 60); log(`对方：${peerInfo}`); }
  }
  async function readPath() {
    if (!pc) return;
    try {
      const st = await pc.getStats();
      let pair = null;
      st.forEach((r) => { if (r.type === "transport" && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); });
      if (!pair) st.forEach((r) => { if (r.type === "candidate-pair" && r.state === "succeeded" && (r.nominated || !pair)) pair = r; });
      if (!pair) return;
      const l = st.get(pair.localCandidateId), r = st.get(pair.remoteCandidateId);
      const addr = (c) => (c && (c.address || c.ip)) || "";
      const both = l?.candidateType === "host" && (r?.candidateType === "host" || r?.candidateType === "prflx");
      const ends = addr(l) && addr(r) ? `${addr(l)} ↔ ${addr(r)}` : "地址被浏览器隐藏";
      const text = `${both ? "局域网直连" : `${l?.candidateType}↔${r?.candidateType}`}（${ends}）`;
      if (text !== pathText) { pathText = text; log(`线路：${text}`); }
      $("path").textContent = pathText;
    } catch { /* 部分浏览器没有 getStats 细节 */ }
  }

  /* ---------------- 拖点测试 ---------------- */
  const pad = $("pad");
  let sendQueued = false;
  function setMe(e) {
    const r = pad.getBoundingClientRect();
    me.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    me.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    if (!sendQueued) { sendQueued = true; requestAnimationFrame(() => { sendQueued = false; send(fast, { t: "m", x: me.x, y: me.y }); }); }
  }
  pad.addEventListener("pointerdown", (e) => { pad.setPointerCapture(e.pointerId); setMe(e); });
  pad.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") setMe(e); });
  const up = () => { me.x = me.y = null; send(ctl, { t: "m", x: null, y: null }); };
  pad.addEventListener("pointerup", up);
  pad.addEventListener("pointercancel", up);
  function draw() {
    if (!openAt || $("padWrap").hidden) return;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const w = Math.round(pad.clientWidth * dpr);
    if (pad.width !== w) { pad.width = pad.height = w; }
    const ctx = pad.getContext("2d");
    ctx.clearRect(0, 0, w, w);
    ctx.strokeStyle = "#ffffff14";
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const p = Math.round((w * i) / 6) + 0.5;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, w); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
    const dot = (o, color) => {
      if (o.x === null || o.x === undefined) return;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(o.x * w, o.y * w, 16 * dpr, 0, Math.PI * 2); ctx.fill();
    };
    dot(peer, "#ff5d73");
    dot(me, "#ffd23f");
    requestAnimationFrame(draw);
  }

  /* ---------------- 诊断信息 ---------------- */
  function diagText() {
    return [
      `离线联机连通性测试 ${new Date().toLocaleString("zh-CN", { hour12: false })}`,
      `本机：${browserName()}${matchMedia("(display-mode: standalone)").matches ? "（主屏幕打开）" : ""}`,
      `对方：${peerInfo || "未知"}`,
      `角色：${role || "未开始"}`,
      `离线副本：${offlineState}`,
      `结果：${$("verdict").textContent}`,
      `延迟：${$("rtt").textContent}  丢包：${$("loss").textContent}`,
      `线路：${pathText || "未建立"}`,
      `本机地址：${describeCands(myCands)}`,
      `对方地址：${describeCands(peerCands)}`,
      "--- 记录 ---",
      ...logLines,
    ].join("\n");
  }
  async function copyText(text, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.append(ta);
      ta.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    const old = btn.textContent;
    btn.textContent = ok ? "已复制" : "复制失败，请长按选中";
    setTimeout(() => { btn.textContent = old; }, 1600);
    return ok;
  }
  $("copyDiag").addEventListener("click", async () => {
    const ok = await copyText(diagText(), $("copyDiag"));
    $("copyMsg").textContent = ok ? "诊断信息已复制，直接粘贴发给我。" : "没能自动复制：展开下面的「连接记录」长按选中。";
  });

  /* ---------------- 取消与重来 ---------------- */
  function reset() {
    stopCamera();
    scanCb = null;
    closePeer();
    role = "";
    myCands = []; peerCands = [];
    log("重新开始");
    setView("homeView");
  }
  $("again").addEventListener("click", reset);
  $("showCancel").addEventListener("click", reset);
  $("scanCancel").addEventListener("click", reset);

  // 调试与自动测试用
  window.__lan = { pack, unpack, toSdp, diagText, state: () => ({ open: !!openAt, rtt: rtts.length ? median(rtts) : null, path: pathText, got, lost, peer: { ...peer } }) };
})();
