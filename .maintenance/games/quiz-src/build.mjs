// 博客知识抢答题库：校验 quiz-src/*.json 后生成 games-server/quiz-questions.json。
// 用法：node .maintenance/games/quiz-src/build.mjs（只校验加 --check）
// 源文件每题：q 题面、o 四个选项（第一个是正确答案，出题时服务器会打乱）、why 讲解、
// src 文章路径（与侧边栏 link 一致）、evidence 文章原文里支撑答案的一句（只用于核对，不发布）。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const CATS = { llm: '大模型原理', infer: '推理部署', gpu: '显卡算力', arch: '架构工程' };
const LIMIT = { q: 40, o: 16, why: 64 };
const len = (s) => [...s].length;

// 侧边栏里的 link → 标题（去掉 “05. ” 这类序号），只允许引用侧边栏里有的文章
const sidebar = readFileSync(join(ROOT, '.vitepress/sidebar.ts'), 'utf8');
const titles = new Map();
for (const m of sidebar.matchAll(/text:\s*'([^']+)',\s*link:\s*'([^']+)'/g)) titles.set(m[2], m[1].replace(/^\d+(\.\d+)?\.\s*/, ''));

const errs = [];
const out = {};
const seen = new Set();
for (const [key, name] of Object.entries(CATS)) {
  const items = JSON.parse(readFileSync(join(HERE, `${key}.json`), 'utf8'));
  out[key] = { name, items: [] };
  items.forEach((x, i) => {
    const at = `${key}[${i}]`;
    if (typeof x.q !== 'string' || !x.q) errs.push(`${at} 缺题面`);
    if (seen.has(x.q)) errs.push(`${at} 题面重复`);
    seen.add(x.q);
    if (!Array.isArray(x.o) || x.o.length !== 4 || new Set(x.o).size !== 4 || x.o.some((o) => typeof o !== 'string' || !o.trim())) errs.push(`${at} 选项必须是 4 个不同的非空字符串`);
    if (len(x.q) > LIMIT.q) errs.push(`${at} 题面 ${len(x.q)} 字，超过 ${LIMIT.q}`);
    for (const o of x.o || []) if (len(o) > LIMIT.o) errs.push(`${at} 选项「${o}」${len(o)} 字，超过 ${LIMIT.o}`);
    if (len(x.why || '') > LIMIT.why || !x.why) errs.push(`${at} 讲解缺失或超过 ${LIMIT.why} 字`);
    // 选项会打乱，题面和讲解里不能说“第一个”“A 项”
    if (/[ABCD] ?项|选项 ?[ABCD]|第[一二三四]个选项|以上都/.test(x.q + x.why + (x.o || []).join(''))) errs.push(`${at} 出现了依赖选项位置的说法`);
    const title = titles.get(x.src);
    if (!title) errs.push(`${at} 出处 ${x.src} 不在侧边栏里`);
    const file = join(ROOT, x.src.endsWith('/') ? `${x.src}index.md` : `${x.src}.md`);
    if (!existsSync(file)) errs.push(`${at} 出处文件不存在：${x.src}`);
    else if (x.evidence && !readFileSync(file, 'utf8').includes(x.evidence)) errs.push(`${at} 文章里找不到依据原文「${x.evidence}」`);
    out[key].items.push({ q: x.q, o: x.o, why: x.why, src: x.src, t: title || '' });
  });
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const n = Object.values(out).reduce((s, c) => s + c.items.length, 0);
if (!process.argv.includes('--check')) writeFileSync(join(ROOT, 'games-server/quiz-questions.json'), JSON.stringify(out) + '\n');
console.log(`题库 ${n} 题：${Object.values(out).map((c) => `${c.name} ${c.items.length}`).join('，')}`);
