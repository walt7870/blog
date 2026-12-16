// 输出博客的公开内容索引 .vitepress/dist/index.json（线上地址 https://blog.niuwancheng.cn/index.json）。
// 个人门户 www.niuwancheng.cn（仓库 walt7870/niuwancheng-home）在构建时读取它，并在页面里刷新“最近更新”。
// 只放已公开的内容：文章标题与地址、专题、项目案例摘要、能力清单。字段增减时同步门户仓库的 build.mjs。
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { topicGroups } from '../.vitepress/topics.ts';
import { aiCapabilities, coreCapabilities } from '../.vitepress/theme/components/portfolio/capabilities.ts';
import { projects } from '../.vitepress/theme/components/portfolio/projects.ts';
import { siteUrl } from '../.vitepress/seo.mts';

const ROOT = resolve('.');
const OUT = join(ROOT, '.vitepress/dist/index.json');

// 与博客首页 home.data.ts 同口径：隐藏目录和 search: false 的页面不算文章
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
// 每篇文章最近一次提交的时间（没有 git 历史时只是没有“最近更新”）
function commitTimes() {
  const times = new Map();
  try {
    const log = execFileSync('git', ['log', '--format=%x00%ct', '--name-only', '--', 'docs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let time = 0;
    for (const line of log.split('\n')) {
      if (line.startsWith('\0')) time = Number(line.slice(1));
      else if (line.endsWith('.md') && !times.has(line)) times.set(line, time);
    }
  } catch { /* 同上 */ }
  return times;
}
const day = (s) => new Date(s * 1000 + 8 * 3600 * 1000).toISOString().slice(0, 10);
const times = commitTimes();
const pages = walk(join(ROOT, 'docs')).map((file) => {
  const rel = relative(ROOT, file).split('\\').join('/');
  const src = readFileSync(file, 'utf8');
  const fm = frontmatter(src);
  const path = '/' + rel.replace(/\.md$/, '').replace(/(^|\/)index$/, '$1');
  const heading = src.replace(/^---[\s\S]*?---/, '').match(/^#\s+(.+)$/m)?.[1];
  const title = String(fm.title || heading || rel.split('/').at(-1).replace(/\.md$/, '')).replace(/\s*[·|]\s*稻草小站\s*$/, '').trim();
  return { path, title, time: times.get(rel) || 0, search: fm.search };
}).filter((p) => !hidden.test(p.path) && p.search !== 'false');
if (pages.length < 50) throw new Error(`文章只统计到 ${pages.length} 篇，检查 docs/ 是否完整`);

const allTopics = topicGroups.flatMap((g) => g.topics);
const topicOf = (path) => allTopics.filter((t) => path.startsWith(t.link)).sort((a, b) => b.link.length - a.link.length)[0];
const url = (path) => new URL(path.replace(/^\//, ''), siteUrl).href;
const dated = pages.filter((p) => p.time).sort((a, b) => b.time - a.time || a.path.localeCompare(b.path));

const topicStats = new Map(allTopics.map((t) => [t.link, { count: 0, time: 0 }]));
for (const p of pages) {
  const t = topicOf(p.path);
  if (!t) continue;
  const s = topicStats.get(t.link);
  s.count++;
  s.time = Math.max(s.time, p.time);
}

// 精选专题：长期维护的系列，门户首页单独展示。标题与导语取各系列 index.md 的一级标题和第一段。
const FEATURED = ['/docs/ai/llm-inference/', '/docs/ai/llm-architecture/', '/docs/ai/inference-engines/', '/docs/basic/acoustics/'];
const featured = FEATURED.map((link) => {
  const file = join(ROOT, link, 'index.md');
  if (!existsSync(file)) throw new Error(`精选专题 ${link} 没有 index.md`);
  const body = readFileSync(file, 'utf8').replace(/^---[\s\S]*?---/, '');
  const title = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const lead = body.split(/\r?\n\s*\r?\n/).map((x) => x.trim()).find((x) => x && !/^[#!<|>:`-]/.test(x)) || '';
  const inside = pages.filter((p) => p.path.startsWith(link));
  const plain = lead.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ');
  return {
    link, url: url(link), title, description: plain.length > 90 ? plain.slice(0, 88) + '…' : plain,
    count: inside.length, updated: inside.some((p) => p.time) ? day(Math.max(...inside.map((p) => p.time))) : null,
  };
});

const shot = (id) => (existsSync(join(ROOT, 'public/projects/screenshots', `${id}.webp`)) ? url(`/projects/screenshots/${id}.webp`) : null);
const cap = (c) => ({ id: c.id, title: c.title, line: c.line, tone: c.tone, tech: c.tech });

const index = {
  version: 1,
  generated: new Date().toISOString(),
  site: siteUrl,
  stats: { posts: pages.length, topics: allTopics.length, projects: projects.length, updated: dated[0] ? day(dated[0].time) : null },
  latest: dated.slice(0, 12).map((p) => ({
    url: url(p.path), title: p.title, date: day(p.time), topic: topicOf(p.path)?.link || null, reading: p.path.startsWith('/docs/reading/'),
  })),
  topicGroups: topicGroups.map((g) => ({
    id: g.id, title: g.title,
    topics: g.topics.map((t) => {
      const s = topicStats.get(t.link);
      return { link: t.link, url: url(t.link), text: t.text, description: t.description, count: s.count, updated: s.time ? day(s.time) : null };
    }),
  })),
  featured,
  projects: projects.map((p) => ({
    id: p.id, url: url(`/projects/${p.id}`), title: p.title, subtitle: p.subtitle, category: p.category, status: p.status, tags: p.tags, shot: shot(p.id),
  })),
  capabilities: { ai: aiCapabilities.map(cap), core: coreCapabilities.map(cap) },
  links: { home: siteUrl, projects: url('/projects/'), profile: url('/profile/'), games: url('/games/'), notes: url('/notes.html') },
};
writeFileSync(OUT, JSON.stringify(index));
console.log(`内容索引：.vitepress/dist/index.json（文章 ${pages.length} 篇，专题 ${allTopics.length} 个，项目 ${projects.length} 个，最近更新 ${index.stats.updated}）`);
