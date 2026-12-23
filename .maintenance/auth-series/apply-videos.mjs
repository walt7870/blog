// 按 videos.json 更新 docs/design/auth/ 里的视频入口。运行：node .maintenance/auth-series/apply-videos.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const { course, season, episodes } = JSON.parse(readFileSync(new URL('videos.json', import.meta.url)));
const dir = new URL('../../docs/design/auth/', import.meta.url);
const bili = e => `https://www.bilibili.com/video/${e.bvid}`;
const swap = (file, start, end, body) => {
  const url = new URL(file, dir);
  const s = readFileSync(url, 'utf8');
  const a = s.indexOf(start), b = s.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`${file} 缺少标记`);
  writeFileSync(url, s.slice(0, a + start.length) + '\n' + body + '\n' + s.slice(b));
};
for (const e of episodes) {
  const links = [e.bvid && `[B 站观看](${bili(e)})（${e.date} 公开）`, `[课程站观看](${course}#ep${e.ep})`, `[动手实验：${e.lab}](${course}#lab${e.ep})`].filter(Boolean);
  swap(e.file, '<!-- video:start -->', '<!-- video:end -->', `::: tip 配套视频 · ${e.length}\n${links.join('　')}\n:::`);
}
const rows = episodes.map(e => `| ${String(e.ep).padStart(2, '0')} | ${e.title} | ${e.length} | ${e.bvid ? `[B 站](${bili(e)})（${e.date}）· ` : ''}[课程站](${course}#ep${e.ep}) | [${e.lab}](${course}#lab${e.ep}) |`);
const note = season ? `六集收在 B 站合集[《${season.title}》](${season.url})，每天公开一集，日期写在链接后面；课程站可以直接看完全部六集。\n\n` : `六集视频都可以在[课程站](${course})直接观看。\n\n`;
swap('index.md', '<!-- videos:start -->', '<!-- videos:end -->', `${note}| 集 | 主题 | 时长 | 观看 | 实验 |\n| --- | --- | --- | --- | --- |\n${rows.join('\n')}`);
