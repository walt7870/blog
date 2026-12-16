/*
 * @Author: Wancheng Wancheng@ideamake.cn
 * @Date: 2024-05-27 08:53:00
 * @LastEditors: Wancheng Wancheng@ideamake.cn
 * @LastEditTime: 2024-11-01 16:49:44
 * @FilePath: /vite/.vitepress/config.mts
 * @Description: 这是默认设置,请设置`customMade`, 打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1FileHeader/wiki/%E9%85%8D%E7%BD%AE
 */
import { defineConfig } from 'vitepress';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nav } from './navbar.ts';
import { sidebar } from './sidebar.ts';
import { pageHead, pageMetadata, pageRoute, publicRoute, siteDescription, siteUrl } from './seo.mts';

// https://vitepress.dev/reference/site-config
// 正式地址是 https://blog.niuwancheng.cn/（站点在域名根路径）；GitHub Pages 镜像在 /blog/ 下，由工作流传入 BLOG_BASE。
const base = process.env.BLOG_BASE || '/';

export default  defineConfig({
  base,
  title: '稻草小站',
  lang: 'zh-CN',
  description: siteDescription,
  // 仓库维护文件不是站点页面：AGENTS.md（维护规则）、README（GitHub 仓库首页）、
  // 小程序与游戏中继的说明（各自目录的开发文档）。.maintenance 以点开头，默认不参与构建。
  srcExclude: ['AGENTS.md', 'README.md', 'README.en.md', 'miniapp/**', 'games-server/**'],
  lastUpdated: true,
  sitemap: {
    hostname: siteUrl,
    transformItems: items => items.filter(item => publicRoute(item.url)),
  },
  async transformPageData(pageData, { siteConfig }) {
    const metadata = await pageMetadata(pageData);
    const updated = { ...pageData, ...metadata };
    return {
      ...metadata,
      frontmatter: {
        ...pageData.frontmatter,
        readingMinutes: readingMinutes(resolve(siteConfig.srcDir, pageData.filePath)),
        head: [...(pageData.frontmatter.head || []), ...pageHead(updated)],
      },
    };
  },
  // Pagefind indexes only marked content, so stubs, maintenance pages and theme chrome stay out of search.
  transformHtml(code, _id, { pageData }) {
    if (pageData.frontmatter.search === false || pageData.relativePath === 'index.md' || !publicRoute(pageRoute(pageData.relativePath))) return;
    // Doc pages keep their text in .vp-doc; `layout: page` pages (profile, project cases) only have .VPPage.
    const body = code.includes('class="vp-doc ')
      ? code.replace('class="vp-doc ', 'data-pagefind-body class="vp-doc ')
      : code.replace('<div class="VPPage"', '<div data-pagefind-body class="VPPage"');
    return body
      .replaceAll('<span class="lang"', '<span data-pagefind-ignore class="lang"');
  },
  vite: {
    resolve: {
      alias: [{
        find: /^.*\/VPNavBarSearch\.vue$/,
        replacement: fileURLToPath(new URL('./theme/components/SiteSearch.vue', import.meta.url)),
      }],
    },
  },
  transformHead({ pageData, description }) {
    // Attribute serialization escapes quotes in excerpts before crawlers read the HTML.
    return [
      ['meta', { name: 'description', content: description }],
      ...(pageData.relativePath === '404.md' ? pageHead(pageData) : []),
    ];
  },
  // logo: 'logo.png',)
  head: [
    ['link', { rel: 'icon', type: 'image/png', href: `${base}favicon.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png` }]
  ],
  themeConfig: {
    logo: {
      light: '/logo-transparent.webp',
      dark: '/logo-transparent.webp',
      // alt: '站点 Logo'
    },
    nav: nav,
    sidebar: sidebar,
    outline: {
      label: '本页目录',
    },
    docFooter: { prev: '上一篇', next: '下一篇' },
    footer: {
      message:
        `专题：<a href="${base}docs/ai/skill/">Agent Skill</a> · <a href="${base}docs/ai/skill/recommendations">推荐与选型</a>`,
      copyright: '稻草小站 · 粤ICP备2026008222号-1',
    },
  },
  markdown: {
    config(md) {
      const defaultFence = md.renderer.rules.fence;

      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx];
        const language = token.info.trim().split(/\s+/)[0];

        if (language === 'mermaid') {
          const encoded = Buffer.from(token.content, 'utf8').toString('base64');
          return `<MermaidDiagram code="${encoded}" />`;
        }

        return defaultFence
          ? defaultFence(tokens, idx, options, env, self)
          : self.renderToken(tokens, idx, options);
      };
    },
  },
})

// Chinese prose is read at roughly 400 characters a minute; code blocks and markup are not counted.
function readingMinutes(file: string) {
  let text = '';
  try { text = readFileSync(file, 'utf8'); } catch { return 0; }
  text = text.replace(/^---[\s\S]*?\n---/, '').replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/<[^>]+>/g, '');
  const han = text.match(/[\u4e00-\u9fff]/g)?.length || 0;
  const words = text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g)?.length || 0;
  return Math.round(han / 400 + words / 200);
}
