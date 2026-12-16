// 个人主页与系统说明页的少量交互。没有脚本时内容、链接和全部安装步骤照常可见（标签页退化为依次显示）。
(() => {
  const body = document.body;
  const lang = body.dataset.lang || 'zh';

  // ---- 深浅色切换：与博客共用 VitePress 的偏好键，两边切换结果一致
  const KEY = 'vitepress-theme-appearance';
  const button = document.querySelector('.theme');
  if (button) {
    const sync = () => {
      const dark = document.documentElement.classList.contains('dark');
      button.setAttribute('aria-pressed', String(dark));
      button.title = dark ? body.dataset.toLight : body.dataset.toDark;
    };
    button.addEventListener('click', () => {
      const dark = !document.documentElement.classList.contains('dark');
      document.documentElement.classList.toggle('dark', dark);
      try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* 只在本页生效 */ }
      sync();
    });
    sync();
  }

  // ---- 语言：显式选择写入 cookie nwc_lang（全站各子域共用，一年）
  const setLang = (code) => {
    const host = location.hostname;
    const domain = /(^|\.)niuwancheng\.cn$/.test(host) ? '; Domain=.niuwancheng.cn' : '';
    document.cookie = `nwc_lang=${code}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${location.protocol === 'https:' ? '; Secure' : ''}`;
  };
  const getLang = () => (document.cookie.match(/(?:^|; )nwc_lang=([a-z]{2})/) || [])[1];
  document.querySelectorAll('a[data-lang]').forEach((a) => a.addEventListener('click', () => {
    setLang(a.dataset.lang);
    // 切换时保留当前位置的锚点
    if (location.hash && !a.hash) a.hash = location.hash;
  }));
  // 根路径：没有选过语言、浏览器语言与本页不同时，提示切换（不自动跳转）
  const offers = [...document.querySelectorAll('.offer[data-offer]')];
  if (offers.length && !getLang()) {
    const pref = ((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase();
    const want = pref.startsWith('zh') ? 'zh' : 'en';
    const offer = want !== lang && offers.find((o) => o.dataset.offer === want);
    if (offer) {
      offer.hidden = false;
      offer.querySelector('.offer-x').addEventListener('click', (e) => { setLang(e.currentTarget.dataset.stay); offer.hidden = true; });
    }
  }

  // ---- 平台识别：给推荐的卡片描边并标“推荐”，默认打开对应平台的步骤
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const plat = /Android/i.test(ua) ? 'android'
    : /iPhone|iPad|iPod/.test(ua) || touchMac ? 'ios'
    : /Windows/.test(ua) ? 'windows'
    : /Macintosh|Mac OS X/.test(ua) ? 'mac'
    : /Linux|X11|CrOS/.test(ua) ? 'linux' : '';
  const matches = (el) => plat && (el.dataset.ua || '').split(' ').includes(plat);
  const recCard = [...document.querySelectorAll('.plat[data-ua]')].find(matches);
  if (recCard) { recCard.classList.add('is-rec'); recCard.querySelector('.rec').hidden = false; }

  // ---- 应用内浏览器（微信、QQ、飞书、钉钉、微博等）提示用系统浏览器打开
  const inapp = document.getElementById('inapp');
  if (inapp && /MicroMessenger|QQ\/|MQQBrowser.*QQ|Lark|Feishu|DingTalk|Weibo|AlipayClient/i.test(ua)) inapp.hidden = false;

  // ---- 步骤标签页：默认选当前平台；地址带 #install-xxx 或点卡片的“安装步骤”时切到对应标签
  const list = document.querySelector('.tabs[role=tablist]');
  if (list) {
    const tabs = [...list.querySelectorAll('[role=tab]')];
    document.querySelector('.tab-panels').classList.add('is-tabs');
    const show = (id, focus) => {
      let ok = false;
      tabs.forEach((b) => {
        const on = b.dataset.tab === id;
        if (on) ok = true;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
        document.getElementById('install-' + b.dataset.tab).hidden = !on;
      });
      return ok;
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => { show(b.dataset.tab); history.replaceState(null, '', '#install-' + b.dataset.tab); });
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        show(tabs[(i + d + tabs.length) % tabs.length].dataset.tab, true);
      });
    });
    const fromHash = () => {
      const m = /^#install-([a-z0-9-]+)$/.exec(location.hash);
      if (m && show(m[1])) { document.getElementById('install').scrollIntoView(); return true; }
      return false;
    };
    if (!fromHash()) {
      const byUa = tabs.find(matches);
      const id = (byUa && byUa.dataset.tab) || (recCard && recCard.dataset.tab);
      if (!id || !show(id)) show(tabs[0].dataset.tab);
    }
    window.addEventListener('hashchange', fromHash);
  }

  // ---- 复制命令：不支持剪贴板时改为选中文本
  document.querySelectorAll('button.copy[data-copy]').forEach((btn) => {
    const label = btn.querySelector('span');
    const orig = label.textContent;
    btn.addEventListener('click', async () => {
      const code = document.getElementById(btn.dataset.copy);
      const done = (text) => { label.textContent = text; setTimeout(() => { label.textContent = orig; }, 2000); };
      try {
        await navigator.clipboard.writeText(code.textContent);
        done(body.dataset.copied);
      } catch {
        const r = document.createRange();
        r.selectNodeContents(code);
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        done(body.dataset.copyFail);
      }
    });
  });
})();
