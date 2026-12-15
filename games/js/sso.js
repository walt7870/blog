/* 可选的统一登录：用服务台账号登录后，游戏自动用你的名字。
 * 不登录完全不受影响。令牌只代表显示名，存在本站 localStorage；
 * 站点不在登记名单里（例如镜像站）时什么都不做。 */
(() => {
  const CFG = window.SSO_CONFIG || {
    console: "https://console.niuwancheng.cn", client: "blog", origins: ["https://www.niuwancheng.cn"],
    callback: "/blog/games/login.html",
  };
  if (!CFG.origins.includes(location.origin)) return;
  const KEY = "sso.session", PENDING = "sso.pending", NAME_KEY = "party.pad.name";
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 隐私模式：不登录就是了 */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* 同上 */ } },
  };
  const session = () => {
    try { const v = JSON.parse(ls.get(KEY)); return v && v.token && v.exp > Date.now() ? v : null; } catch { return null; }
  };
  const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const random = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
  const callbackUrl = () => location.origin + CFG.callback;
  const api = (path, options = {}) => fetch(CFG.console + path, options);

  async function login() {
    const verifier = random(48), state = random(16);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    try { sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state, back: location.pathname + location.search })); }
    catch { return; }
    const query = new URLSearchParams({ client: CFG.client, redirect: callbackUrl(), state, challenge: b64url(digest) });
    location.assign(`${CFG.console}/authorize?${query}`);
  }

  /** 回跳页调用：用授权码换令牌，然后回到登录前的页面。返回 "" 表示成功，否则是要给人看的原因。 */
  async function finish() {
    const params = new URLSearchParams(location.search);
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(PENDING)); sessionStorage.removeItem(PENDING); } catch { /* 下面统一处理 */ }
    const back = pending && /^\/blog\/games\/[\w./-]*(\?[\w=&.-]*)?$/.test(pending.back) ? pending.back : "/blog/games/";
    if (params.get("error")) return { back, error: "" };  // 在服务台点了“暂不登录”：静静回去
    if (!pending || !params.get("code") || params.get("state") !== pending.state) {
      return { back, error: "登录请求已失效，请回到游戏页重新登录" };
    }
    try {
      const response = await api("/api/sso/token", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: CFG.client, code: params.get("code"), verifier: pending.verifier, redirect: callbackUrl() }),
      });
      const body = await response.json();
      if (!response.ok) return { back, error: body.error || "登录没有成功，请稍后再试" };
      ls.set(KEY, JSON.stringify({ token: body.token, name: body.name, exp: Date.now() + body.expiresIn * 1000 }));
      ls.set(NAME_KEY, body.name.slice(0, 8));
      return { back, error: "" };
    } catch {
      return { back, error: "连不上登录服务，请稍后再试" };
    }
  }

  async function logout() {
    const current = session();
    ls.del(KEY);
    if (current) api("/api/sso/logout", { method: "POST", headers: { Authorization: `Bearer ${current.token}`, "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
  }

  window.SSO = { login, logout, finish, user: () => session() };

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
        note.append(`已用账号登录：${user.name} `, button("退出", () => { logout(); render(); }));
      } else {
        note.append("有服务台账号？", button("登录后用你的名字", login));
      }
    };
    render();
    (input.closest("label") || input).after(note);
    // 令牌被收回或账号停用后，别再显示已登录
    const user = session();
    if (user) api("/api/sso/userinfo", { headers: { Authorization: `Bearer ${user.token}` } })
      .then((r) => { if (r.status === 401) { ls.del(KEY); render(); } })
      .catch(() => {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
