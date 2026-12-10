import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createContentLoader } from 'vitepress';
import { topicGroups } from '../../../topics.ts';

export type HomeTopic = { text: string; description: string; link: string; count: number };
export type HomeGroup = { id: string; title: string; count: number; topics: HomeTopic[] };
export type HomeUpdate = { title: string; url: string; topic: string; date: string; image: string };
export type HomeData = { total: number; topicCount: number; latest: string; groups: HomeGroup[]; featured: (HomeUpdate & { newest: string }) | null; updates: HomeUpdate[] };

declare const data: HomeData;
export { data };

const hidden = /^\/docs\/(superpowers|tmp)\//;

// One git call gives the last commit time of every tracked doc; uncommitted pages have no date and are skipped.
function commitTimes() {
  const times = new Map<string, number>();
  try {
    const log = execFileSync('git', ['log', '--format=%x00%ct', '--name-only', '--', 'docs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let time = 0;
    for (const line of log.split('\n')) {
      if (line.startsWith('\0')) time = Number(line.slice(1));
      else if (line.endsWith('.md') && !times.has(line)) times.set(line, time);
    }
  } catch {
    // Builds without git history still render the page; the update list is simply empty.
  }
  return times;
}

// First figure of an article, only when it is a real file under public/ (relative and remote images are skipped).
const figure = /!\[[^\]]*\]\((\/[^)\s]+)|<img\b[^>]*?\bsrc="(?:withBase\(')?(\/[^"')]+)/g;
function firstFigure(src: string) {
  for (const match of src.matchAll(figure)) {
    const path = match[1] || match[2];
    if (existsSync(`public${path}`)) return path;
  }
  return '';
}

function day(seconds: number) {
  return new Date(seconds * 1000 + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export default createContentLoader('docs/**/*.md', {
  includeSrc: true,
  transform(raw): HomeData {
    const times = commitTimes();
    // Pages with `search: false` are redirects or entry stubs left after a move, not articles.
    const pages = raw.filter(page => !hidden.test(page.url) && page.frontmatter.search !== false).map(page => {
      const file = page.url.replace(/^\//, '').replace(/\/$/, '/index').replace(/\.html$/, '') + '.md';
      const heading = page.src?.match(/^#\s+(.+)$/m)?.[1];
      return { url: page.url, title: String(page.frontmatter.title || heading || file.split('/').at(-1)!.replace(/\.md$/, '')).trim(), time: times.get(file) || 0, image: firstFigure(page.src || '') };
    });
    const allTopics = topicGroups.flatMap(group => group.topics);
    const topicOf = (url: string) => allTopics.filter(topic => url.startsWith(topic.link)).sort((a, b) => b.link.length - a.link.length)[0];

    const groups = topicGroups.map(group => {
      const topics = group.topics.map(topic => ({ ...topic, count: pages.filter(page => topicOf(page.url) === topic).length }));
      return { id: group.id, title: group.title, count: topics.reduce((sum, topic) => sum + topic.count, 0), topics };
    });
    const dated = pages.filter(page => page.time).sort((a, b) => b.time - a.time || a.url.localeCompare(b.url));

    // One illustrated entry per series (directory), so a batch commit cannot fill every slot with siblings.
    const seriesOf = (url: string) => url.slice(0, url.lastIndexOf('/') + 1);
    const newestBySeries = new Map<string, (typeof dated)[number]>();
    for (const page of dated) if (page.image && !newestBySeries.has(seriesOf(page.url))) newestBySeries.set(seriesOf(page.url), page);
    const entry = (page: (typeof dated)[number]) => ({
      title: page.title, url: page.url, image: page.image, date: day(page.time),
      topic: topicOf(page.url)?.text || (page.url.startsWith('/docs/reading/') ? '阅读笔记' : '技术笔记'),
    });

    // The featured block is the most recently touched series whose overview page has a figure.
    let featured: HomeData['featured'] = null;
    let featuredSeries = '';
    for (const [series] of newestBySeries) {
      const overview = pages.find(page => page.url === series && page.image);
      if (!overview) continue;
      const latest = dated.find(page => seriesOf(page.url) === series)!;
      featured = { ...entry({ ...overview, time: latest.time }), newest: latest.url === series ? '' : latest.title };
      featuredSeries = series;
      break;
    }
    const updates = [...newestBySeries].filter(([series]) => series !== featuredSeries).slice(0, 4).map(([, page]) => entry(page));

    return { total: pages.length, topicCount: allTopics.length, latest: dated[0] ? day(dated[0].time) : '', groups, featured, updates };
  },
});
