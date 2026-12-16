// 生成个人主页（www.niuwancheng.cn/）与系统说明页（/apps/<id>/），输出到 .vitepress/dist/site/。
// 这些页面不经 VitePress（站点 base 是 /blog/，根路径无法水合），是独立静态页；
// 文章数、最近更新、能力与项目都在构建时从博客源码读取，不手写。
// nginx 侧的路由见 .maintenance/nginx/www-home.locations。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { topicGroups } from '../.vitepress/topics.ts';
import { aiCapabilities, coreCapabilities } from '../.vitepress/theme/components/portfolio/capabilities.ts';
import { projects } from '../.vitepress/theme/components/portfolio/projects.ts';
import { systems, accessText } from '../site/systems.mjs';

const ROOT = resolve('.');
const SRC = join(ROOT, 'site');
const OUT = join(ROOT, '.vitepress/dist/site');
const ORIGIN = 'https://www.niuwancheng.cn';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ext = (href) => /^https?:/.test(href);
const linkAttrs = (href) => `href="${esc(href)}"`;

// ---------------------------------------------------------------- 文章数据（与博客首页 home.data.ts 同口径）
const hidden = /^\/docs\/(superpowers|tmp)\//;
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    return d.isDirectory() ? walk(p) : d.name.endsWith('.md') ? [p] : [];
  });
}
function frontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return fm;
}
function commitTimes() {
  const times = new Map();
  try {
    const log = execFileSync('git', ['log', '--format=%x00%ct', '--name-only', '--', 'docs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let time = 0;
    for (const line of log.split('\n')) {
      if (line.startsWith('\0')) time = Number(line.slice(1));
      else if (line.endsWith('.md') && !times.has(line)) times.set(line, time);
    }
  } catch { /* 没有 git 历史时只是没有“最近更新” */ }
  return times;
}
const day = (s) => new Date(s * 1000 + 8 * 3600 * 1000).toISOString().slice(0, 10);
const times = commitTimes();
const pages = walk(join(ROOT, 'docs')).map((file) => {
  const rel = relative(ROOT, file).split('\\').join('/');
  const src = readFileSync(file, 'utf8');
  const fm = frontmatter(src);
  const url = '/' + rel.replace(/\.md$/, '').replace(/(^|\/)index$/, '$1');
  const heading = src.replace(/^---[\s\S]*?---/, '').match(/^#\s+(.+)$/m)?.[1];
  const title = String(fm.title || heading || rel.split('/').at(-1).replace(/\.md$/, '')).replace(/\s*[·|]\s*稻草小站\s*$/, '').trim();
  return { url, title, time: times.get(rel) || 0, search: fm.search };
}).filter((p) => !hidden.test(p.url) && p.search !== 'false');
const allTopics = topicGroups.flatMap((g) => g.topics);
const topicOf = (url) => allTopics.filter((t) => url.startsWith(t.link)).sort((a, b) => b.link.length - a.link.length)[0];
const dated = pages.filter((p) => p.time).sort((a, b) => b.time - a.time || a.url.localeCompare(b.url));
const latest = dated.slice(0, 7).map((p) => ({ ...p, date: day(p.time), topic: topicOf(p.url)?.text || (p.url.startsWith('/docs/reading/') ? '阅读笔记' : '技术笔记') }));
if (pages.length < 50) throw new Error(`文章只统计到 ${pages.length} 篇，检查 docs/ 是否完整`);

// ---------------------------------------------------------------- 静态资源（带内容哈希，便于长缓存）
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'shots'), { recursive: true });
const hashed = {};
for (const name of ['site.css', 'site.js']) {
  const body = readFileSync(join(SRC, name));
  const h = createHash('sha256').update(body).digest('hex').slice(0, 10);
  writeFileSync(join(OUT, name), body);
  hashed[name] = `/site/${name}?v=${h}`;
}
cpSync(join(SRC, 'shots'), join(OUT, 'shots'), { recursive: true });
cpSync(join(SRC, 'sso-done.html'), join(OUT, 'sso-done.html'));
cpSync(join(SRC, 'whoami.json'), join(OUT, 'whoami.json'));

// ---------------------------------------------------------------- 公共片段
const icon = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  sun: '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
};
const themeBoot = `(()=>{try{const s=localStorage.getItem("vitepress-theme-appearance")||"auto";document.documentElement.classList.toggle("dark",s==="dark"||(s==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches))}catch{}})()`;

function layout({ title, description, path, body, current }) {
  const nav = [
    ['/#abilities', '能力'], ['/#systems', '系统', 'apps'], ['/blog/', '博客'], ['/blog/projects/', '项目'], ['/blog/games/', '游戏'],
  ].map(([href, text, key]) => `<a href="${href}"${key && key === current ? ' aria-current="page"' : ''}>${text}</a>`).join('');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${ORIGIN}${path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${ORIGIN}${path}">
<meta property="og:image" content="${ORIGIN}/blog/logo.png">
<meta name="theme-color" content="#08130f">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="${hashed['site.css']}">
<script>${themeBoot}</script>
<script defer src="${hashed['site.js']}"></script>
</head>
<body>
<a class="skip" href="#main">跳到正文</a>
<header class="top"><div class="wrap top-in">
  <a class="brand" href="/"><img src="/blog/logo.png" alt="" width="28" height="28"><span>稻草小站</span></a>
  <nav class="nav" aria-label="主导航">${nav}</nav>
  <button class="theme" type="button" aria-label="切换深浅色">${icon.sun}${icon.moon}</button>
</div></header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap foot-in">
  <span>稻草小站 · <a href="https://beian.miit.gov.cn/" rel="noopener">粤ICP备2026008222号-1</a></span>
  <nav aria-label="页脚">
    <a href="/blog/">博客</a><a href="/blog/profile/">个人概览</a><a href="/apps/">全部系统</a><a href="/resume/sso">在线简历（需授权）</a><a href="https://sso.niuwancheng.cn/account">统一登录账号</a>
  </nav>
</div></footer>
</body>
</html>
`;
}

// 系统图标：Lucide（ISC 许可，https://lucide.dev）线性图标的路径数据，内联输出，不引入图标库。
// 与统一登录账号页的映射保持一致；新增系统时在这里补一项，缺图标会让构建失败。
const systemIcons = {
  'blog': ['code-xml', '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>'],
  'games': ['gamepad-2', '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>'],
  'news': ['newspaper', '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>'],
  'reading-quest': ['map', '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>'],
  'jiaobian': ['presentation', '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>'],
  'note': ['notebook-pen', '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>'],
  'flow': ['activity', '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>'],
  'memhub': ['book', '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>'],
  'tunnel': ['network', '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>'],
  'remotedesk': ['monitor', '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>'],
  'voice-hub': ['audio-lines', '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>'],
  'tangguomama': ['store', '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>'],
};
for (const s of systems) if (!systemIcons[s.id]) throw new Error(`系统 ${s.id} 没有配置图标（script/build-site.mjs 的 systemIcons）`);
const mark = (s) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-lucide="${systemIcons[s.id][0]}">${systemIcons[s.id][1]}</svg>`;
function systemCard(s) {
  const links = [];
  if (s.open) links.push(`<a class="card-go" ${linkAttrs(s.open.href)}>${esc(s.open.label)}${ext(s.open.href) ? icon.out : icon.arrow}</a>`);
  else if (s.deep) links.push(`<a class="card-go" ${linkAttrs(s.deep.href)}>${icon.lock}${esc(s.deep.label)}</a>`);
  return `<article class="sys" data-tone="${s.tone}">
  <div class="sys-top"><span class="mark" aria-hidden="true">${mark(s)}</span><span class="access ${s.access}">${accessText[s.access]}</span></div>
  <h3><a href="/apps/${s.id}/">${esc(s.name)}</a></h3>
  <p>${esc(s.line)}</p>
  <div class="row">${links.join('')}</div>
</article>`;
}
const openSystems = systems.filter((s) => s.access !== 'member');
const memberSystems = systems.filter((s) => s.access === 'member');
const systemGroups = () => `
<h3 class="sub">打开就能用 <span>不需要账号；个别产品内测期间凭邀请使用</span></h3>
<div class="grid g3">${openSystems.map(systemCard).join('\n')}</div>
<h3 class="sub">成员系统 <span>说明页公开，使用需要统一登录账号并由管理员开通</span></h3>
<div class="grid g3">${memberSystems.map(systemCard).join('\n')}</div>`;

// ---------------------------------------------------------------- 首页
const featuredIds = ['feishu-workflow', 'ai-cloud', 'private-asr'];
const featured = featuredIds.map((id) => projects.find((p) => p.id === id)).filter(Boolean);
const toneOf = { 'AI 产品': 'green', '云平台': 'blue', 'SDK 与交付': 'orange', '政务系统': 'violet', '商业系统': 'pink', '网站设计': 'teal', '公司基础设施': 'blue' };
const capCard = (c) => `<article class="cap" data-tone="${c.tone}"><h3>${esc(c.title)}</h3><p>${esc(c.line)}</p><ul class="tags">${c.tech.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article>`;
const projCard = (p) => `<a class="proj" href="/blog/projects/${p.id}" data-tone="${toneOf[p.category] || 'green'}">
  <div class="pic">${existsSync(join(ROOT, 'public/projects/screenshots', p.id + '.webp')) ? `<img src="/blog/projects/screenshots/${p.id}.webp" alt="${esc(p.title)} 界面" loading="lazy" decoding="async" width="1280" height="720">` : ''}</div>
  <div class="body"><div class="meta"><span class="chip">${esc(p.category)}</span><span>${esc(p.status)}</span></div>
  <h3>${esc(p.title)}</h3><p>${esc(p.subtitle)}</p>
  <ul class="tags">${p.tags.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
</a>`;
const shot = (file, url, i) => `<a class="shot shot-${i}" href="/apps/${file.id}/" aria-label="${esc(file.name)}"><div class="bar"><i></i><i></i><i></i><b>${esc(url)}</b></div><img src="/site/shots/${file.shot}" alt="${esc(file.name)} 页面截图" width="1280" height="800" decoding="async"></a>`;
const byId = Object.fromEntries(systems.map((s) => [s.id, s]));
const collage = ['blog', 'news', 'games'].map((id, i) => shot(byId[id], byId[id].shotUrl, i)).join('');
const lastDate = latest[0]?.date || '';
const topicChips = allTopics.slice(0, 14).map((t) => `<a href="/blog${t.link}">${esc(t.text)}</a>`).join('');

const home = layout({
  title: '牛万成 · 稻草小站',
  description: '牛万成的个人主页：AI 落地与系统架构方向的研发经历、能力清单、可在线使用的自建系统、技术博客与联机小游戏。',
  path: '/', current: 'home',
  body: `<section class="hero"><div class="wrap hero-in">
  <div>
    <p class="eyebrow"><span class="pulse" aria-hidden="true"></span>AI Native 全栈 · 系统架构 · 技术管理</p>
    <h1 class="grad">牛万成</h1>
    <p class="lead">10 年以上研发经验，带过后端团队。现在做 AI 落地的完整链路：让 agent 在权限与确认之内进入企业系统，把语音与模型服务跑到真实环境里，并用评测和发布门禁证明结果。业余写技术博客，也自己搭了一些每天在用的小系统。</p>
    <dl class="stats">
      <div><dt>篇技术笔记</dt><dd>${pages.length}</dd></div>
      <div><dt>个项目案例</dt><dd>${projects.length}</dd></div>
      <div><dt>个在线系统</dt><dd>${systems.length}</dd></div>
    </dl>
    <div class="actions">
      <a class="btn" href="/blog/projects/">看项目实践 ${icon.arrow}</a>
      <a class="btn ghost" href="/blog/">读技术博客</a>
      <a class="link" href="#systems">在线系统 ${icon.arrow}</a>
    </div>
  </div>
  <div class="collage" aria-label="站内页面截图">${collage}</div>
</div></section>

<section class="sec" id="abilities" aria-labelledby="abilities-h"><div class="wrap">
  <div class="head"><div><h2 id="abilities-h"><small>01</small>能力清单</h2><p>每项能力背后都有做过的项目，详情和对应案例在个人概览里。</p></div><a class="more" href="/blog/profile/">完整个人概览 ${icon.arrow}</a></div>
  <h3 class="sub">AI Native 方向 <span>agent、MCP、检索、语音与模型服务</span></h3>
  <div class="grid g4">${aiCapabilities.map(capCard).join('\n')}</div>
  <h3 class="sub">通识能力 <span>架构、全栈、数据、发布、安全与交付</span></h3>
  <div class="grid g3">${coreCapabilities.map(capCard).join('\n')}</div>
</div></section>

<section class="sec" id="projects" aria-labelledby="projects-h"><div class="wrap">
  <div class="head"><div><h2 id="projects-h"><small>02</small>重点项目</h2><p>业务背景、负责范围、架构与有范围说明的验证结果。</p></div><a class="more" href="/blog/projects/">全部 ${projects.length} 个项目 ${icon.arrow}</a></div>
  <div class="grid g3">${featured.map(projCard).join('\n')}</div>
</div></section>

<section class="sec" id="systems" aria-labelledby="systems-h"><div class="wrap">
  <div class="head"><div><h2 id="systems-h"><small>03</small>在线系统</h2><p>自己搭建并在用的系统。每个都有一页说明：能做什么、适合谁、怎么开始。</p></div><a class="more" href="/apps/">全部系统 ${icon.arrow}</a></div>
  ${systemGroups()}
</div></section>

<section class="sec" id="blog" aria-labelledby="blog-h"><div class="wrap">
  <div class="head"><div><h2 id="blog-h"><small>04</small>最近在写</h2><p>技术博客按专题组织，最近更新于 ${esc(lastDate)}。</p></div><a class="more" href="/blog/">进入博客 ${icon.arrow}</a></div>
  <div class="blog-grid">
    <ol class="posts">${latest.map((p) => `<li><a href="/blog${esc(p.url)}"><time datetime="${p.date}">${p.date}</time><b>${esc(p.title)}</b><span>${esc(p.topic)}</span></a></li>`).join('')}</ol>
    <div class="blog-side">
      <div class="panel"><h3>${allTopics.length} 个专题</h3><p>从专题进入，左侧目录按阅读顺序排好。</p></div>
      <div class="topics">${topicChips}<a href="/blog/">全部专题…</a></div>
    </div>
  </div>
</div></section>

<section class="sec" id="games" aria-labelledby="games-h"><div class="wrap">
  <div class="head"><div><h2 id="games-h"><small>05</small>休闲一下</h2></div></div>
  <div class="play">
    <div class="txt">
      <h3>拉上朋友，一起玩两局</h3>
      <p>大屏开房、手机扫码加入；不用注册，有统一登录账号的话昵称可以直接用账号名。</p>
      <ul><li>弹弹擂台</li><li>词语卧底</li><li>画图猜词</li><li>博客知识抢答</li><li>麻将消消乐</li><li>俄罗斯方块</li></ul>
      <a class="btn" href="/blog/games/">开始玩 ${icon.arrow}</a>
    </div>
    <div class="pic"><img src="/site/shots/games.jpg" alt="小游戏大厅截图" loading="lazy" decoding="async" width="1280" height="800"></div>
  </div>
</div></section>`,
});
writeFileSync(join(OUT, 'index.html'), home);

// ---------------------------------------------------------------- 全部系统
mkdirSync(join(OUT, 'apps'), { recursive: true });
writeFileSync(join(OUT, 'apps/index.html'), layout({
  title: '在线系统 · 稻草小站',
  description: '稻草小站上自建并在用的系统：技术博客、小游戏、资讯汇览、书海寻宝、备讲、笔记，以及 Flow、项目记忆等成员系统。',
  path: '/apps/', current: 'apps',
  body: `<section class="hero small"><div class="wrap hero-in" style="grid-template-columns:minmax(0,1fr)">
  <div><nav class="crumb" aria-label="位置"><a href="/">主页</a><span>/</span><span>在线系统</span></nav>
  <h1>在线系统</h1>
  <p class="lead">自己搭建并在用的 ${systems.length} 个系统。公开的打开就能用；成员系统使用同一个统一登录账号，由管理员按人开通。</p></div>
</div></section>
<section class="sec"><div class="wrap">${systemGroups()}</div></section>`,
}));

// ---------------------------------------------------------------- 每个系统的说明页
const howto = (s) => {
  if (s.access === 'open') return '<ol class="howto"><li>点上方按钮直接打开，不需要注册。</li><li>手机和电脑都能用。</li></ol>';
  if (s.access === 'invite') return `<p>${esc(s.accessNote || '页面公开，使用需要邀请。')}</p>`;
  return `<ol class="howto"><li>先有统一登录账号（邀请制），并由管理员开通本系统。</li><li>点“${esc(s.deep.label)}”，按页面提示用统一登录账号登录。</li><li>登录后进入系统；没有开通权限时，统一登录页会说明。</li></ol>`;
};
for (const s of systems) {
  const others = systems.filter((o) => o.id !== s.id);
  const primary = s.open
    ? `<a class="btn" ${linkAttrs(s.open.href)}>${esc(s.open.label)} ${ext(s.open.href) ? icon.out : icon.arrow}</a>${s.deep ? `<a class="btn ghost" ${linkAttrs(s.deep.href)}>${icon.lock}${esc(s.deep.label)}</a>` : ''}`
    : `<a class="btn" ${linkAttrs(s.deep.href)}>${icon.lock}${esc(s.deep.label)}</a>`;
  const visual = s.shot
    ? `<figure class="frame" style="margin:0"><div class="bar"><i></i><i></i><i></i><b>${esc(s.shotUrl)}</b></div><img src="/site/shots/${s.shot}" alt="${esc(s.name)} 页面截图" width="1280" height="800" decoding="async"></figure>`
    : `<div class="flow" role="img" aria-label="${esc(s.name)} 的使用过程示意"><span class="flow-cap">使用过程示意</span>${s.steps.map(([b, t], i) => `<div class="step"><em>${String(i + 1).padStart(2, '0')}</em><div><b>${esc(b)}</b><span>${esc(t)}</span></div></div>`).join('')}</div>`;
  const dir = join(OUT, 'apps', s.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), layout({
    title: `${s.name} · 稻草小站`,
    description: `${s.name}：${s.line}`,
    path: `/apps/${s.id}/`, current: 'apps',
    body: `<section class="hero small"><div class="wrap hero-in">
  <div>
    <nav class="crumb" aria-label="位置"><a href="/">主页</a><span>/</span><a href="/apps/">在线系统</a><span>/</span><span>${esc(s.short)}</span></nav>
    <h1>${esc(s.name)}</h1>
    <p class="lead">${esc(s.line)}</p>
    <span class="badge">${s.access === 'member' ? icon.lock.replace('<svg', '<svg width="14" height="14"') : ''}${esc(s.access === 'member' ? '成员系统 · 需要统一登录' : s.access === 'invite' ? (s.accessNote || '需要邀请') : '公开 · 打开即用')}</span>
    <div class="actions">${primary}</div>
  </div>
  <div>${visual}</div>
</div></section>
<section class="sec" data-tone="${s.tone}"><div class="wrap detail">
  <div><div class="head"><h2><small>01</small>能做什么</h2></div><ol class="can">${s.can.map((c) => `<li>${esc(c)}</li>`).join('')}</ol></div>
  <aside class="aside">
    <div class="panel"><h3>适合谁</h3><p>${esc(s.who)}</p></div>
    <div class="panel"><h3>怎么开始</h3>${howto(s)}<div class="actions" style="margin-top:4px">${primary.replaceAll('btn ghost', 'btn alt')}</div></div>
  </aside>
</div></section>
<section class="sec"><div class="wrap">
  <div class="head"><h2><small>02</small>其他系统</h2><a class="more" href="/">回到主页 ${icon.arrow}</a></div>
  <div class="grid g3">${others.slice(0, 6).map(systemCard).join('\n')}</div>
</div></section>`,
  }));
}
console.log(`个人主页：已生成 .vitepress/dist/site（文章 ${pages.length} 篇，系统 ${systems.length} 个，最近更新 ${lastDate}）`);
