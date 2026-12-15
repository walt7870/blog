// 原“服务台”登录的回跳页。服务台已下线，登录改走统一登录（/login/sso），这里只把人送回游戏。
(() => {
  let back = "index.html";
  try {
    const pending = JSON.parse(sessionStorage.getItem("sso.pending"));
    sessionStorage.removeItem("sso.pending");
    if (pending && /^\/blog\/games\/[\w./-]*(\?[\w=&.-]*)?$/.test(pending.back)) back = pending.back;
  } catch { /* 用默认 */ }
  location.replace(back);
})();
