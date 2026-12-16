/* 可选的统一登录：用统一登录账号登录后，游戏自动用你的账号名。
 * 不登录完全不受影响。登录入口 /login/sso 由服务器交给统一登录校验，回来后
 * /login/sso 页面把账号名写进本站 localStorage；这里只负责显示状态和复核。
 * 站点不是正式域名（例如镜像站）时什么都不做。
 * 原“服务台”登录已随服务台下线，旧令牌在这里清掉。 */
(() => {
  if (location.origin !== "https://blog.niuwancheng.cn") return;
  const KEY = "sso.session", NAME_KEY = "party.pad.name", BACK = "sso.back";
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 隐私模式：不登录就是了 */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* 同上 */ } },
  };
  const session = () => {
    try { const v = JSON.parse(ls.get(KEY)); return v && v.via === "aid" && v.name ? v : null; } catch { return null; }
  };
  if (ls.get(KEY) && !session()) ls.del(KEY);

  function login() {
    try { sessionStorage.setItem(BACK, location.pathname + location.search); } catch { /* 回不去就回游戏首页 */ }
    location.assign("/login/sso");
  }
  // 只结束本站的显示状态；统一登录本身在账号页管理
  function logout() { ls.del(KEY); }

  window.SSO = { login, logout, user: () => session() };

  // 已登录且还没起过昵称：直接用账号名（游戏脚本稍后读取）
  const current = session();
  if (current && !ls.get(NAME_KEY)) ls.set(NAME_KEY, current.name.slice(0, 8));

  function mount() {
    const input = document.getElementById("nameInput");
    if (!input) return;
    const note = document.createElement("p");
    note.className = "sso-note";
    note.style.cssText = "margin:6px 0 0;font-size:12px;opacity:.75;line-height:1.6";
    const button = (text, run) => {
      const el = document.createElement("button");
      el.type = "button"; el.textContent = text;
      el.style.cssText = "all:unset;cursor:pointer;text-decoration:underline;color:inherit;font:inherit;padding:2px 0";
      el.addEventListener("click", run);
      return el;
    };
    const render = () => {
      const user = session();
      note.replaceChildren();
      if (user) {
        note.append(`已用统一登录：${user.name} `, button("退出", () => { logout(); render(); }));
      } else {
        note.append("有统一登录账号？", button("登录后用你的名字", login));
      }
    };
    render();
    (input.closest("label") || input).after(note);
    // 会话过期、账号停用或权限收回后，别再显示已登录
    if (session()) fetch("/login/whoami", { cache: "no-store", credentials: "same-origin" })
      .then((r) => { if (r.ok && !r.headers.get("X-Auth-Name")) { ls.del(KEY); render(); } })
      .catch(() => {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
