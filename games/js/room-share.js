// 手机房间共用：房间二维码和移动端的小处理。
// 大厅房间码下面放一张小二维码，点开全屏给对面的人扫；对局顶栏的「邀请」按钮打开同一张。
// 二维码只编码邀请地址（?room=房间码），不带座位令牌。用 <img> 而不是 <canvas>，微信里长按才能识别和转发。
"use strict";

window.RoomShare = (() => {
  const $ = (id) => document.getElementById(id);
  let url = "", code = "", label = "", lastFocus = null;

  function dataUrl(cell) {
    if (typeof qrcode !== "function") return "";
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createDataURL(cell, 4);
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  // 大厅：插在房间码卡片里
  function mountLobby() {
    const head = document.querySelector("#roomView .room-head");
    if (!head || $("roomQr")) return;
    const b = el("button", "room-qr");
    b.type = "button";
    b.id = "roomQr";
    const img = el("img");
    img.id = "roomQrImg";
    img.width = 104; img.height = 104;
    img.alt = "";
    const txt = el("span", "room-qr-text");
    txt.append(el("b", "", "当面扫码加入"), el("small", "", "微信扫一扫或相机对准，打开就进这个房间"), el("em", "", "点开放大"));
    b.append(img, txt);
    b.addEventListener("click", open);
    head.append(b);
  }

  // 对局：顶栏「退出」左边放一个二维码按钮
  function mountGame() {
    const leave = $("gameLeave");
    if (!leave || $("gameInvite")) return;
    const b = el("button", "icon-btn qr-btn");
    b.type = "button";
    b.id = "gameInvite";
    b.setAttribute("aria-label", "邀请好友扫码加入");
    b.title = "邀请好友扫码加入";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><path d="M14.5 14.5h2.5v2.5M20.5 14.5v.01M14.5 20.5h6M18 17.5v3"/></svg>';
    b.addEventListener("click", open);
    leave.before(b);
  }

  function mountSheet() {
    if ($("qrSheet")) return;
    const sheet = el("div", "qr-sheet");
    sheet.id = "qrSheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "qrSheetTitle");
    const card = el("div", "qr-card");
    const eyebrow = el("p", "eyebrow");
    eyebrow.id = "qrSheetLabel";
    const h = el("h2", "qr-title");
    h.id = "qrSheetTitle";
    const plate = el("div", "qr-plate");
    const img = el("img");
    img.id = "qrSheetImg";
    img.alt = "";
    plate.append(img);
    const tip = el("p", "qr-tip", "让朋友用微信「扫一扫」或手机相机对准这里。微信里长按二维码，还能转发给不在身边的人。");
    const close = el("button", "btn primary", "好了");
    close.type = "button";
    close.id = "qrSheetClose";
    close.addEventListener("click", hide);
    card.append(eyebrow, h, plate, tip, close);
    sheet.append(card);
    sheet.addEventListener("click", (e) => { if (e.target === sheet) hide(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) hide(); });
    document.body.append(sheet);
  }

  function fill() {
    const small = $("roomQrImg"), big = $("qrSheetImg");
    const src = url ? dataUrl(8) : "";
    for (const img of [small, big]) {
      if (!img) continue;
      if (src) { img.src = src; img.dataset.url = url; img.alt = `房间 ${code} 的二维码`; }
      else img.removeAttribute("src");
    }
    const box = $("roomQr");
    if (box) box.hidden = !src;
    const btn = $("gameInvite");
    if (btn) btn.hidden = !src;
    if ($("qrSheetTitle")) {
      $("qrSheetTitle").replaceChildren("扫码加入房间 ", el("b", "", code));
      $("qrSheetLabel").textContent = label;
    }
  }

  function set(nextCode, nextUrl, nextLabel) {
    code = nextCode; url = nextUrl; label = nextLabel || label;
    mountLobby(); mountGame(); mountSheet();
    fill();
  }

  function open() {
    if (!url) return;
    const sheet = $("qrSheet");
    lastFocus = document.activeElement;
    sheet.hidden = false;
    $("qrSheetClose").focus();
  }
  function hide() {
    $("qrSheet").hidden = true;
    lastFocus?.focus?.();
  }

  // 触屏上不自动聚焦昵称框：一进页面就弹键盘、亮一圈焦点框
  const coarse = matchMedia("(pointer: coarse)").matches;
  function focusFirst(node) { if (!coarse) node?.focus(); }

  // 输入框获得焦点后，等键盘弹起再把它滚到可见处
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!coarse || !(t instanceof HTMLInputElement) || !t.closest(".spy-game")) return;
    setTimeout(() => t.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
  });

  return { set, open, hide, focusFirst };
})();
