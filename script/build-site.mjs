// 生成个人主页（www.niuwancheng.cn/）与系统说明页（/apps/<id>/ 及其引导页），输出到 .vitepress/dist/site/。
// 这些页面不经 VitePress（站点 base 是 /blog/，根路径无法水合），是独立静态页；
// 文章数、最近更新、能力与项目都在构建时从博客源码读取，不手写。
// 多语言：文案在 site/i18n/<语言>.json（zh 为默认语言，输出在根路径；其他语言输出在 /<语言>/ 下），
// 上游中文数据（能力、项目、专题名）的译文在 site/i18n/data.<语言>.json。新增语言只加这两份文件。
// nginx 侧的路由见 .maintenance/nginx/www-home.locations；引导页规划见 .maintenance/apps-guides.md。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { topicGroups } from '../.vitepress/topics.ts';
import { aiCapabilities, coreCapabilities } from '../.vitepress/theme/components/portfolio/capabilities.ts';
import { projects } from '../.vitepress/theme/components/portfolio/projects.ts';
import { systems } from '../site/systems.mjs';

const ROOT = resolve('.');
const SRC = join(ROOT, 'site');
const OUT = join(ROOT, '.vitepress/dist/site');
const ORIGIN = 'https://www.niuwancheng.cn';
const DEFAULT_LANG = 'zh';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ext = (href) => /^https?:/.test(href);
const fill = (s, vars = {}) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// ---------------------------------------------------------------- 语言包
const I18N = join(SRC, 'i18n');
const langCodes = readdirSync(I18N).map((f) => f.match(/^([a-z]{2})\.json$/)?.[1]).filter(Boolean)
  .sort((a, b) => (a === DEFAULT_LANG ? -1 : b === DEFAULT_LANG ? 1 : a.localeCompare(b)));
if (langCodes[0] !== DEFAULT_LANG) throw new Error(`缺少默认语言包 site/i18n/${DEFAULT_LANG}.json`);
const langs = langCodes.map((code) => {
  const L = JSON.parse(readFileSync(join(I18N, `${code}.json`), 'utf8'));
  if (L.meta.code !== code) throw new Error(`${code}.json 的 meta.code 应为 ${code}`);
  if (L.meta.prefix !== (code === DEFAULT_LANG ? '' : `/${code}`)) throw new Error(`${code}.json 的 meta.prefix 应为 ${code === DEFAULT_LANG ? '""' : `"/${code}"`}`);
  const dataFile = join(I18N, `data.${code}.json`);
  L.data = code === DEFAULT_LANG ? null : JSON.parse(readFileSync(dataFile, 'utf8'));
  return L;
});
// 键集合一致；地址、图标、平台、日期、版本这类结构字段的取值也必须一致（只翻译文案）
const STRUCT = /\.(id|icon|ua|tab|href|download|date|version)(\.\d+)?$/;
function flatten(v, p = '', out = new Map()) {
  if (Array.isArray(v)) { out.set(p + '#len', v.length); v.forEach((x, i) => flatten(x, `${p}.${i}`, out)); }
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) flatten(x, p ? `${p}.${k}` : k, out);
  else out.set(p, v);
  return out;
}
const base = flatten(Object.fromEntries(Object.entries(langs[0]).filter(([k]) => k !== 'data')));
for (const L of langs.slice(1)) {
  const cur = flatten(Object.fromEntries(Object.entries(L).filter(([k]) => k !== 'data')));
  const miss = [...base.keys()].filter((k) => !cur.has(k));
  const extra = [...cur.keys()].filter((k) => !base.has(k));
  if (miss.length || extra.length) throw new Error(`语言包 ${L.meta.code}.json 与 ${DEFAULT_LANG}.json 的键不一致：缺少 ${miss.slice(0, 8).join(', ') || '无'}；多出 ${extra.slice(0, 8).join(', ') || '无'}`);
  for (const [k, v] of base) {
    if (k.endsWith('#len') && cur.get(k) !== v) throw new Error(`语言包 ${L.meta.code}.json 的 ${k} 数组长度与 ${DEFAULT_LANG}.json 不同`);
    if (STRUCT.test(k) && /^(access|changelog)\./.test(k) && cur.get(k) !== v) throw new Error(`语言包 ${L.meta.code}.json 的结构字段 ${k} 与 ${DEFAULT_LANG}.json 不同（${cur.get(k)} ≠ ${v}）`);
  }
}
for (const s of systems) for (const L of langs) if (!L.systems[s.id]) throw new Error(`语言包 ${L.meta.code}.json 缺少系统 ${s.id} 的文案`);
for (const L of langs) for (const id of [...Object.keys(L.access), ...Object.keys(L.changelog)]) if (!systems.some((s) => s.id === id)) throw new Error(`语言包 ${L.meta.code}.json 有未知系统 ${id} 的引导页`);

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
const latest = dated.slice(0, 7).map((p) => ({ ...p, date: day(p.time), topicLink: topicOf(p.url)?.link, read: p.url.startsWith('/docs/reading/') }));
if (pages.length < 50) throw new Error(`文章只统计到 ${pages.length} 篇，检查 docs/ 是否完整`);
const lastDate = latest[0]?.date || '';

// 上游中文数据的译文：默认语言直接用源数据，其他语言必须覆盖首页用到的每一项
const homeTopics = allTopics.slice(0, 14);
const featuredIds = ['feishu-workflow', 'ai-cloud', 'private-asr'];
const featured = featuredIds.map((id) => projects.find((p) => p.id === id)).filter(Boolean);
for (const L of langs.slice(1)) {
  for (const c of [...aiCapabilities, ...coreCapabilities]) if (!L.data.capabilities[c.id]) throw new Error(`data.${L.meta.code}.json 缺少能力 ${c.id} 的译文`);
  for (const p of featured) if (!L.data.projects[p.id]) throw new Error(`data.${L.meta.code}.json 缺少项目 ${p.id} 的译文`);
  for (const t of allTopics) if (!L.data.topics[t.link]) throw new Error(`data.${L.meta.code}.json 缺少专题 ${t.link} 的译文`);
}
const capOf = (L, c) => (L.data ? { ...c, ...L.data.capabilities[c.id] } : c);
const projOf = (L, p) => (L.data ? { ...p, ...L.data.projects[p.id] } : p);
const topicText = (L, link) => (L.data ? L.data.topics[link] : allTopics.find((t) => t.link === link)?.text);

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

// ---------------------------------------------------------------- 图标（Lucide，ISC 许可，https://lucide.dev；内联输出，不引入图标库）
const lucide = (body, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  out: '<path d="M7 17 17 7M8 7h9v9"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  laptop: '<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/>',
  terminal: '<path d="M12 19h8"/><path d="m4 17 6-6-6-6"/>',
  container: '<path d="M22 7.7c0-.6-.4-1.2-.8-1.5l-6.3-3.9a1.72 1.72 0 0 0-1.7 0l-10.3 6c-.5.2-.9.8-.9 1.4v6.6c0 .5.4 1.2.8 1.5l6.3 3.9a1.72 1.72 0 0 0 1.7 0l10.3-6c.5-.3.9-1 .9-1.5Z"/><path d="M10 21.9V14L2.1 9.1"/><path d="m10 14 11.9-6.9"/><path d="M14 19.8v-8.1"/><path d="M18 17.5V9.4"/>',
  'app-window': '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M14 4v4"/><path d="M18 4v4"/><path d="M2 8h20"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  'key-round': '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
  workflow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
};
const ic = (name, cls) => { if (!ICON[name]) throw new Error(`未知图标 ${name}`); return lucide(ICON[name], cls); };
const sunIcon = '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const moonIcon = '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

// 系统图标：与统一登录账号页的映射保持一致；新增系统时在这里补一项，缺图标会让构建失败。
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
  'remotedesk': ['monitor', ICON.monitor],
  'voice-hub': ['audio-lines', '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>'],
  'tangguomama': ['store', '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>'],
};
for (const s of systems) if (!systemIcons[s.id]) throw new Error(`系统 ${s.id} 没有配置图标（script/build-site.mjs 的 systemIcons）`);
const mark = (s) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-lucide="${systemIcons[s.id][0]}">${systemIcons[s.id][1]}</svg>`;

// 文案里的轻量标记：**加粗**、`代码`、[文字](地址)；地址里的 {base} 换成当前语言的路径前缀。先转义再替换，不放行任何原始 HTML。
function md(s, L) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, href) => {
      const h = href.replace('{base}', L.meta.prefix);
      return `<a class="inl" href="${h}"${ext(h) ? ' rel="noopener"' : ''}>${text}</a>`;
    });
}

// ---------------------------------------------------------------- 页面骨架
const themeBoot = `(()=>{const d=document.documentElement;d.classList.add("js");try{const s=localStorage.getItem("vitepress-theme-appearance")||"auto";d.classList.toggle("dark",s==="dark"||(s==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches))}catch{}})()`;
// 根路径：显式选过另一种语言（cookie nwc_lang）时跳过去；没有 cookie 时不跳，由 site.js 按浏览器语言显示切换提示。
const rootBoot = (L) => `(()=>{try{const m=document.cookie.match(/(?:^|; )nwc_lang=([a-z]{2})/);const map=${JSON.stringify(Object.fromEntries(langs.map((x) => [x.meta.code, x.meta.prefix + '/'])))};if(m&&m[1]!==${JSON.stringify(L.meta.code)}&&map[m[1]])location.replace(map[m[1]]+location.hash)}catch{}})()`;
const href = (L, path) => L.meta.prefix + path;

function layout(L, { title, description, path, body, current }) {
  const u = L.ui;
  const nav = [
    [href(L, '/#abilities'), u.nav.abilities], [href(L, '/#systems'), u.nav.systems, 'apps'], ['/blog/', u.nav.blog], ['/blog/projects/', u.nav.projects], ['/blog/games/', u.nav.games],
  ].map(([h, text, key]) => `<a href="${h}"${key && key === current ? ' aria-current="page"' : ''}>${esc(text)}</a>`).join('');
  const alternates = langs.map((x) => `<link rel="alternate" hreflang="${x.meta.hreflang}" href="${ORIGIN}${href(x, path)}">`).join('\n')
    + `\n<link rel="alternate" hreflang="x-default" href="${ORIGIN}${path}">`;
  const switcher = langs.map((x) => `<a href="${href(x, path)}" hreflang="${x.meta.hreflang}" lang="${x.meta.htmlLang}" data-lang="${x.meta.code}"${x === L ? ' aria-current="true"' : ''}>${esc(x.meta.label)}</a>`).join('<span aria-hidden="true">/</span>');
  const isRoot = path === '/';
  const offers = isRoot ? langs.filter((x) => x !== L).map((x) => `<div class="offer" data-offer="${x.meta.code}" lang="${x.meta.htmlLang}" role="region" aria-label="${esc(x.ui.langLabel)}" hidden><div class="wrap offer-in">${ic('globe')}<span>${esc(x.ui.offer.text)}</span><a href="${href(x, '/')}" data-lang="${x.meta.code}">${esc(x.ui.offer.go)}</a><button type="button" class="offer-x" data-stay="${L.meta.code}">${esc(x.ui.offer.stay)}</button></div></div>`).join('') : '';
  return `<!doctype html>
<html lang="${L.meta.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${ORIGIN}${href(L, path)}">
${alternates}
<meta property="og:type" content="website">
<meta property="og:locale" content="${L.meta.ogLocale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${ORIGIN}${href(L, path)}">
<meta property="og:image" content="${ORIGIN}/blog/logo.png">
<meta name="theme-color" content="#08130f">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="${hashed['site.css']}">
<script>${themeBoot}</script>
${isRoot && L.meta.code === DEFAULT_LANG ? `<script>${rootBoot(L)}</script>\n` : ''}<script defer src="${hashed['site.js']}"></script>
</head>
<body data-lang="${L.meta.code}" data-copied="${esc(L.ui.guide.copied)}" data-copy-fail="${esc(L.ui.guide.copyFail)}" data-to-light="${esc(u.toLight)}" data-to-dark="${esc(u.toDark)}">
<a class="skip" href="#main">${esc(u.skip)}</a>
${offers}<header class="top"><div class="wrap top-in">
  <a class="brand" href="${href(L, '/')}"><img src="/blog/logo.png" alt="" width="28" height="28"><span>${esc(u.siteName)}</span></a>
  <nav class="nav" aria-label="${esc(u.navLabel)}">${nav}</nav>
  <div class="lang" role="group" aria-label="${esc(u.langLabel)}">${switcher}</div>
  <button class="theme" type="button" aria-label="${esc(u.themeToggle)}">${sunIcon}${moonIcon}</button>
</div></header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap foot-in">
  <span>${esc(u.siteName)} · <a href="https://beian.miit.gov.cn/" rel="noopener">${esc(u.foot.icp)}</a></span>
  <nav aria-label="${esc(u.footLabel)}">
    <a href="/blog/">${esc(u.foot.blog)}</a><a href="/blog/profile/">${esc(u.foot.profile)}</a><a href="${href(L, '/apps/')}">${esc(u.foot.apps)}</a><a href="/resume/sso">${esc(u.foot.resume)}</a><a href="https://sso.niuwancheng.cn/account">${esc(u.foot.account)}</a>
  </nav>
</div></footer>
</body>
</html>
`;
}
function write(L, path, html) {
  const dir = join(OUT, L.meta.prefix.slice(1), path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

// ---------------------------------------------------------------- 系统卡片
const T = (L, s) => L.systems[s.id];
function systemCard(L, s) {
  const t = T(L, s);
  const links = [];
  if (s.open) links.push(`<a class="card-go" href="${esc(s.open)}">${esc(t.openLabel)}${ext(s.open) ? ic('out') : ic('arrow')}</a>`);
  else if (s.deep) links.push(`<a class="card-go" href="${esc(s.deep)}">${ic('lock')}${esc(t.deepLabel)}</a>`);
  return `<article class="sys" data-tone="${s.tone}">
  <div class="sys-top"><span class="mark" aria-hidden="true">${mark(s)}</span><span class="access ${s.access}">${esc(L.ui.access[s.access])}</span></div>
  <h3><a href="${href(L, `/apps/${s.id}/`)}">${esc(t.name)}</a></h3>
  <p>${esc(t.line)}</p>
  <div class="row">${links.join('')}</div>
</article>`;
}
const systemGroups = (L) => {
  const a = L.ui.apps;
  return `
<h3 class="sub">${esc(a.openTitle)} <span>${esc(a.openNote)}</span></h3>
<div class="grid g3">${systems.filter((s) => s.access !== 'member').map((s) => systemCard(L, s)).join('\n')}</div>
<h3 class="sub">${esc(a.memberTitle)} <span>${esc(a.memberNote)}</span></h3>
<div class="grid g3">${systems.filter((s) => s.access === 'member').map((s) => systemCard(L, s)).join('\n')}</div>`;
};

// ---------------------------------------------------------------- 首页
const toneOf = { 'AI 产品': 'green', '云平台': 'blue', 'SDK 与交付': 'orange', '政务系统': 'violet', '商业系统': 'pink', '网站设计': 'teal', '公司基础设施': 'blue' };
const byId = Object.fromEntries(systems.map((s) => [s.id, s]));

function homePage(L) {
  const h = L.ui.home;
  const capCard = (c0) => { const c = capOf(L, c0); return `<article class="cap" data-tone="${c.tone}"><h3>${esc(c.title)}</h3><p>${esc(c.line)}</p><ul class="tags">${c.tech.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></article>`; };
  const projCard = (p0) => {
    const p = projOf(L, p0);
    return `<a class="proj" href="/blog/projects/${p.id}" data-tone="${toneOf[p0.category] || 'green'}">
  <div class="pic">${existsSync(join(ROOT, 'public/projects/screenshots', p.id + '.webp')) ? `<img src="/blog/projects/screenshots/${p.id}.webp" alt="${esc(fill(h.projectShotAlt, { name: p.title }))}" loading="lazy" decoding="async" width="1280" height="720">` : ''}</div>
  <div class="body"><div class="meta"><span class="chip">${esc(p.category)}</span><span>${esc(p.status)}</span></div>
  <h3>${esc(p.title)}</h3><p>${esc(p.subtitle)}</p>
  <ul class="tags">${p.tags.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
</a>`;
  };
  const shot = (s, i) => `<a class="shot shot-${i}" href="${href(L, `/apps/${s.id}/`)}" aria-label="${esc(T(L, s).name)}"><div class="bar"><i></i><i></i><i></i><b>${esc(s.shotUrl)}</b></div><img src="/site/shots/${s.shot}" alt="${esc(fill(h.shotAlt, { name: T(L, s).name }))}" width="1280" height="800" decoding="async"></a>`;
  const collage = ['blog', 'news', 'games'].map((id, i) => shot(byId[id], i)).join('');
  const topicChips = homeTopics.map((t) => `<a href="/blog${t.link}">${esc(topicText(L, t.link))}</a>`).join('');
  const postTopic = (p) => (p.topicLink ? topicText(L, p.topicLink) : p.read ? h.postFallbackRead : h.postFallbackTech);
  return layout(L, {
    title: h.title, description: h.description, path: '/', current: 'home',
    body: `<section class="hero"><div class="wrap hero-in">
  <div>
    <p class="eyebrow"><span class="pulse" aria-hidden="true"></span>${esc(h.eyebrow)}</p>
    <h1 class="grad">${esc(h.name)}</h1>
    <p class="lead">${esc(h.lead)}</p>
    <dl class="stats">
      <div><dt>${esc(h.statPosts)}</dt><dd>${pages.length}</dd></div>
      <div><dt>${esc(h.statProjects)}</dt><dd>${projects.length}</dd></div>
      <div><dt>${esc(h.statSystems)}</dt><dd>${systems.length}</dd></div>
    </dl>
    <div class="actions">
      <a class="btn" href="/blog/projects/">${esc(h.ctaProjects)} ${ic('arrow')}</a>
      <a class="btn ghost" href="/blog/">${esc(h.ctaBlog)}</a>
      <a class="link" href="#systems">${esc(h.ctaSystems)} ${ic('arrow')}</a>
    </div>
  </div>
  <div class="collage" aria-label="${esc(h.collage)}">${collage}</div>
</div></section>

<section class="sec" id="abilities" aria-labelledby="abilities-h"><div class="wrap">
  <div class="head"><div><h2 id="abilities-h"><small>01</small>${esc(h.abilitiesH)}</h2><p>${esc(h.abilitiesP)}</p></div><a class="more" href="/blog/profile/">${esc(h.abilitiesMore)}${esc(L.ui.zhOnly)} ${ic('arrow')}</a></div>
  <h3 class="sub">${esc(h.subAi)} <span>${esc(h.subAiNote)}</span></h3>
  <div class="grid g4">${aiCapabilities.map(capCard).join('\n')}</div>
  <h3 class="sub">${esc(h.subCore)} <span>${esc(h.subCoreNote)}</span></h3>
  <div class="grid g3">${coreCapabilities.map(capCard).join('\n')}</div>
</div></section>

<section class="sec" id="projects" aria-labelledby="projects-h"><div class="wrap">
  <div class="head"><div><h2 id="projects-h"><small>02</small>${esc(h.projectsH)}</h2><p>${esc(h.projectsP)}</p></div><a class="more" href="/blog/projects/">${esc(fill(h.projectsMore, { n: projects.length }))} ${ic('arrow')}</a></div>
  <div class="grid g3">${featured.map(projCard).join('\n')}</div>
</div></section>

<section class="sec" id="systems" aria-labelledby="systems-h"><div class="wrap">
  <div class="head"><div><h2 id="systems-h"><small>03</small>${esc(h.systemsH)}</h2><p>${esc(h.systemsP)}</p></div><a class="more" href="${href(L, '/apps/')}">${esc(h.systemsMore)} ${ic('arrow')}</a></div>
  ${systemGroups(L)}
</div></section>

<section class="sec" id="blog" aria-labelledby="blog-h"><div class="wrap">
  <div class="head"><div><h2 id="blog-h"><small>04</small>${esc(h.blogH)}</h2><p>${esc(fill(h.blogP, { date: lastDate }))}</p></div><a class="more" href="/blog/">${esc(h.blogMore)} ${ic('arrow')}</a></div>
  <div class="blog-grid">
    <ol class="posts">${latest.map((p) => `<li><a href="/blog${esc(p.url)}" lang="zh-CN"><time datetime="${p.date}">${p.date}</time><b>${esc(p.title)}</b><span lang="${L.meta.htmlLang}">${esc(postTopic(p))}</span></a></li>`).join('')}</ol>
    <div class="blog-side">
      <div class="panel"><h3>${esc(fill(h.topicsCount, { n: allTopics.length }))}</h3><p>${esc(h.topicsP)}</p></div>
      <div class="topics">${topicChips}<a href="/blog/">${esc(h.topicsAll)}</a></div>
    </div>
  </div>
</div></section>

<section class="sec" id="games" aria-labelledby="games-h"><div class="wrap">
  <div class="head"><div><h2 id="games-h"><small>05</small>${esc(h.gamesH)}</h2></div></div>
  <div class="play">
    <div class="txt">
      <h3>${esc(h.gamesTitle)}</h3>
      <p>${esc(h.gamesP)}</p>
      <ul>${h.gamesList.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
      <a class="btn" href="/blog/games/">${esc(h.gamesCta)} ${ic('arrow')}</a>
    </div>
    <div class="pic"><img src="/site/shots/games.jpg" alt="${esc(h.gamesAlt)}" loading="lazy" decoding="async" width="1280" height="800"></div>
  </div>
</div></section>`,
  });
}

// ---------------------------------------------------------------- 系统说明页与引导页
// 子导航：介绍、官网、使用指南、接入与下载、下载、更新日志，按实际有的显示；外部（系统自带）页面带外链图标。
const SUB_ORDER = ['intro', 'site', 'guide', 'access', 'download', 'changelog'];
function subItems(L, s) {
  const items = [{ key: 'intro', href: href(L, `/apps/${s.id}/`), label: L.ui.page.sub.intro }];
  if (L.access[s.id]) items.push({ key: 'access', href: href(L, `/apps/${s.id}/access/`), label: L.access[s.id].nav });
  if (L.changelog[s.id]) items.push({ key: 'changelog', href: href(L, `/apps/${s.id}/changelog/`), label: L.ui.page.sub.changelog });
  for (const l of s.links || []) {
    if (items.some((i) => i.key === l.key)) throw new Error(`系统 ${s.id} 的 ${l.key} 同时有本站页面和外部链接`);
    items.push({ key: l.key, href: l.href, label: L.ui.page.sub[l.key] + (l.zhOnly ? L.ui.zhOnly : ''), external: true });
  }
  return items.sort((a, b) => SUB_ORDER.indexOf(a.key) - SUB_ORDER.indexOf(b.key));
}
function subnav(L, s, cur) {
  const items = subItems(L, s);
  if (items.length < 2) return '';
  return `<nav class="subnav" aria-label="${esc(L.ui.page.subnavLabel)}" data-tone="${s.tone}"><div class="wrap subnav-in">${items.map((i) => `<a href="${esc(i.href)}"${i.key === cur ? ' aria-current="page"' : ''}>${esc(i.label)}${i.external ? `<span class="sr">（${esc(L.ui.page.extMark)}）</span>${ic('out')}` : ''}</a>`).join('')}</div></nav>`;
}
function crumb(L, s, last) {
  const p = L.ui.page;
  const parts = [`<a href="${href(L, '/')}">${esc(p.crumbHome)}</a>`, `<a href="${href(L, '/apps/')}">${esc(p.crumbApps)}</a>`];
  parts.push(last ? `<a href="${href(L, `/apps/${s.id}/`)}">${esc(T(L, s).short)}</a>` : `<span>${esc(T(L, s).short)}</span>`);
  if (last) parts.push(`<span>${esc(last)}</span>`);
  return `<nav class="crumb" aria-label="${esc(p.crumbLabel)}">${parts.join('<span>/</span>')}</nav>`;
}

function introPage(L, s) {
  const t = T(L, s), p = L.ui.page;
  const others = systems.filter((o) => o.id !== s.id);
  const primary = s.open
    ? `<a class="btn" href="${esc(s.open)}">${esc(t.openLabel)} ${ext(s.open) ? ic('out') : ic('arrow')}</a>${s.deep ? `<a class="btn ghost" href="${esc(s.deep)}">${ic('lock')}${esc(t.deepLabel)}</a>` : ''}`
    : `<a class="btn" href="${esc(s.deep)}">${ic('lock')}${esc(t.deepLabel)}</a>`;
  const visual = s.shot
    ? `<figure class="frame" style="margin:0"><div class="bar"><i></i><i></i><i></i><b>${esc(s.shotUrl)}</b></div><img src="/site/shots/${s.shot}" alt="${esc(fill(L.ui.home.shotAlt, { name: t.name }))}" width="1280" height="800" decoding="async"></figure>`
    : `<div class="flow" role="img" aria-label="${esc(fill(p.flowAria, { name: t.name }))}"><span class="flow-cap">${esc(p.flowCap)}</span>${t.steps.map(([b, x], i) => `<div class="step"><em>${String(i + 1).padStart(2, '0')}</em><div><b>${esc(b)}</b><span>${esc(x)}</span></div></div>`).join('')}</div>`;
  const howto = s.access === 'open' ? `<ol class="howto">${p.howtoOpen.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`
    : s.access === 'invite' ? `<p>${esc(t.accessNote || p.inviteDefault)}</p>`
    : `<ol class="howto">${p.howtoMember.map((x) => `<li>${esc(fill(x, { label: t.deepLabel }))}</li>`).join('')}</ol>`;
  const badge = s.access === 'member' ? `${ic('lock').replace('<svg', '<svg width="14" height="14"')}${esc(p.badgeMember)}` : esc(s.access === 'invite' ? (t.accessNote || p.badgeInvite) : p.badgeOpen);
  // 有引导页时，在“怎么开始”下面列出入口
  const guides = subItems(L, s).filter((i) => i.key !== 'intro');
  const guidePanel = guides.length ? `<div class="panel"><h3>${esc(p.guidesH)}</h3><ul class="guide-links">${guides.map((i) => `<li><a href="${esc(i.href)}">${esc(i.label)}${i.external ? ic('out') : ic('arrow')}</a></li>`).join('')}</ul></div>` : '';
  return layout(L, {
    title: `${t.name}${p.titleSuffix}`, description: `${t.name}${L.meta.code === 'zh' ? '：' : ': '}${t.line}`,
    path: `/apps/${s.id}/`, current: 'apps',
    body: `<section class="hero small"><div class="wrap hero-in">
  <div>
    ${crumb(L, s)}
    <h1>${esc(t.name)}</h1>
    <p class="lead">${esc(t.line)}</p>
    <span class="badge">${badge}</span>
    <div class="actions">${primary}</div>
  </div>
  <div>${visual}</div>
</div></section>
${subnav(L, s, 'intro')}
<section class="sec" data-tone="${s.tone}"><div class="wrap detail">
  <div><div class="head"><h2><small>01</small>${esc(p.canH)}</h2></div><ol class="can">${t.can.map((c) => `<li>${esc(c)}</li>`).join('')}</ol></div>
  <aside class="aside">
    <div class="panel"><h3>${esc(p.whoH)}</h3><p>${esc(t.who)}</p></div>
    <div class="panel"><h3>${esc(p.startH)}</h3>${howto}<div class="actions" style="margin-top:4px">${primary.replaceAll('btn ghost', 'btn alt')}</div></div>
    ${guidePanel}
  </aside>
</div></section>
<section class="sec"><div class="wrap">
  <div class="head"><h2><small>02</small>${esc(p.othersH)}</h2><a class="more" href="${href(L, '/')}">${esc(p.backHome)} ${ic('arrow')}</a></div>
  <div class="grid g3">${others.slice(0, 6).map((o) => systemCard(L, o)).join('\n')}</div>
</div></section>`,
  });
}

function subHero(L, s, last, title, lead) {
  return `<section class="hero small"><div class="wrap hero-in one">
  <div>
    ${crumb(L, s, last)}
    <div class="hero-title"><span class="mark" data-tone="${s.tone}" aria-hidden="true">${mark(s)}</span><h1>${esc(title)}</h1></div>
    <p class="lead">${esc(lead)}</p>
  </div>
</div></section>`;
}

function stepHtml(L, st, k) {
  if (typeof st === 'string') return `<li>${md(st, L)}</li>`;
  const id = `cmd-${k}`;
  return `<li>${md(st.text, L)}<div class="cmd"><code id="${id}">${esc(st.cmd)}</code><button type="button" class="copy" data-copy="${id}" aria-label="${esc(L.ui.guide.copyLabel)}">${ic('copy')}<span>${esc(L.ui.guide.copy)}</span></button></div></li>`;
}

function accessPage(L, s) {
  const a = L.access[s.id], g = L.ui.guide, t = T(L, s);
  let n = 0;
  const num = () => String(++n).padStart(2, '0');
  const cards = a.cards.length ? `<section class="sec" aria-label="${esc(g.cardsLabel)}"><div class="wrap">
  <div class="grid ${a.cards.length >= 4 ? 'g4' : a.cards.length === 3 ? 'g3' : 'g2'} plats">${a.cards.map((c) => `<article class="plat" data-tone="${s.tone}" data-ua="${esc(c.ua.join(' '))}" data-tab="${esc(c.tab)}">
    <div class="plat-h"><span class="mark" aria-hidden="true">${ic(c.icon)}</span><h3>${esc(c.title)}</h3><span class="rec" hidden>${esc(g.rec)}</span></div>
    <p>${esc(c.desc)}</p>
    <p class="plat-meta">${esc(c.meta)}</p>
    <div class="plat-btns">${c.btns.map((b, i) => `<a class="btn ${i === 0 ? '' : 'alt'}" href="${esc(b.href)}"${b.download ? ' download' : ''}${ext(b.href) && !b.download ? ' rel="noopener"' : ''}>${b.download ? ic('download') : ext(b.href) ? ic('out') : ic('arrow')}<span>${esc(b.label)}</span></a>`).join('')}</div>
  </article>`).join('\n')}</div>
</div></section>` : '';
  const stepsNum = num();
  const multi = a.tabs.length > 1;
  let k = 0;
  const panels = a.tabs.map((tab) => `<section class="tab-panel" id="install-${esc(tab.id)}" role="tabpanel" aria-labelledby="tab-${esc(tab.id)}">
    <h3 class="tab-title">${ic(tab.icon)}${esc(tab.title)}</h3>
    <ol class="steps">${tab.steps.map((st) => stepHtml(L, st, k++)).join('')}</ol>
    ${tab.note ? `<p class="note">${ic('info')}<span>${md(tab.note, L)}</span></p>` : ''}
  </section>`).join('\n');
  const tabs = multi ? `<div class="tabs" role="tablist" aria-label="${esc(g.tabsLabel)}">${a.tabs.map((tab) => `<button type="button" role="tab" id="tab-${esc(tab.id)}" aria-controls="install-${esc(tab.id)}" data-tab="${esc(tab.id)}" data-ua="${esc(tab.ua.join(' '))}">${ic(tab.icon)}<span>${esc(tab.label)}</span></button>`).join('')}</div>` : '';
  const faq = a.faq.length ? `<section class="sec" id="faq" aria-labelledby="h-faq"><div class="wrap">
  <div class="head"><h2 id="h-faq"><small>${num()}</small>${esc(g.faqH)}</h2></div>
  <div class="faq">${a.faq.map(([q, ans]) => `<details><summary>${esc(q)}</summary><div class="a"><p>${md(ans, L)}</p></div></details>`).join('\n')}</div>
</div></section>` : '';
  return layout(L, {
    title: `${t.short} · ${a.nav}${L.ui.page.titleSuffix}`, description: fill(g.accessDescription, { name: t.name, title: a.title }),
    path: `/apps/${s.id}/access/`, current: 'apps',
    body: `${subHero(L, s, a.nav, a.title, a.lead)}
${subnav(L, s, 'access')}
<div class="wrap"><p class="inapp" id="inapp" role="status" hidden>${ic('alert')}<span>${esc(g.inapp)}</span></p></div>
${cards}
<section class="sec" id="install" aria-labelledby="h-install" data-tone="${s.tone}"><div class="wrap">
  <div class="head"><h2 id="h-install"><small>${stepsNum}</small>${esc(g.stepsH)}</h2></div>
  ${tabs}
  <div class="tab-panels${multi ? '' : ' single'}">${panels}</div>
</div></section>
${faq}
<section class="sec"><div class="wrap"><a class="more" href="${esc(a.more.href)}">${esc(a.more.label)} ${ext(a.more.href) ? ic('out') : ic('arrow')}</a></div></section>`,
  });
}

function changelogPage(L, s) {
  const c = L.changelog[s.id], g = L.ui.guide, t = T(L, s);
  return layout(L, {
    title: `${t.short} · ${L.ui.page.sub.changelog}${L.ui.page.titleSuffix}`, description: fill(g.changelogLead, { name: t.name }),
    path: `/apps/${s.id}/changelog/`, current: 'apps',
    body: `${subHero(L, s, L.ui.page.sub.changelog, `${t.short} · ${g.changelogH}`, `${fill(g.changelogLead, { name: t.name })} ${c.lead}`)}
${subnav(L, s, 'changelog')}
<section class="sec" data-tone="${s.tone}"><div class="wrap">
  <ol class="log">${c.entries.map((e) => `<li>
    <div class="log-when">${e.version ? `<b><span class="sr">${esc(g.versionLabel)} </span>${esc(e.version)}</b>` : ''}<time datetime="${esc(e.date)}">${esc(e.date)}</time></div>
    <ul>${e.items.map((x) => `<li>${md(x, L)}</li>`).join('')}</ul>
  </li>`).join('\n')}</ol>
</div></section>`,
  });
}

// ---------------------------------------------------------------- 输出
let count = 0;
for (const L of langs) {
  write(L, '', homePage(L)); count++;
  write(L, 'apps', layout(L, {
    title: L.ui.apps.title, description: L.ui.apps.description, path: '/apps/', current: 'apps',
    body: `<section class="hero small"><div class="wrap hero-in one">
  <div><nav class="crumb" aria-label="${esc(L.ui.page.crumbLabel)}"><a href="${href(L, '/')}">${esc(L.ui.page.crumbHome)}</a><span>/</span><span>${esc(L.ui.apps.h1)}</span></nav>
  <h1>${esc(L.ui.apps.h1)}</h1>
  <p class="lead">${esc(fill(L.ui.apps.lead, { n: systems.length }))}</p></div>
</div></section>
<section class="sec"><div class="wrap">${systemGroups(L)}</div></section>`,
  })); count++;
  for (const s of systems) {
    write(L, `apps/${s.id}`, introPage(L, s)); count++;
    if (L.access[s.id]) { write(L, `apps/${s.id}/access`, accessPage(L, s)); count++; }
    if (L.changelog[s.id]) { write(L, `apps/${s.id}/changelog`, changelogPage(L, s)); count++; }
  }
}
console.log(`个人主页：已生成 .vitepress/dist/site（${langs.map((l) => l.meta.code).join('、')} 共 ${count} 页；文章 ${pages.length} 篇，系统 ${systems.length} 个，最近更新 ${lastDate}）`);
