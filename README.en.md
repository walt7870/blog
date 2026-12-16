English | [中文](README.md)

# Daocao Xiaozhan (稻草小站)

Source of Niu Wancheng's technical blog: an engineering-practice knowledge base. Each topic first uses concepts, diagrams and real scenarios to explain why something is designed the way it is, then gives the configuration entry points, how to verify it and how to troubleshoot it. The articles are written in Chinese.

[Read online](https://blog.niuwancheng.cn/) · [GitHub Pages mirror](https://walt7870.github.io/blog/)

![Daocao Xiaozhan home page: topic entries, site search and project case studies](.github/readme/home.jpg)

## Content

As of December 2026 the site has more than 700 articles, 21 topics and 19 project case studies. The top navigation groups them into four sections, plus "Reading" and "About me".

| Section | Topics |
| --- | --- |
| Development and architecture | Programming languages (Java, Rust, Python, frontend), WeChat ecosystem development, architecture, design patterns, development methods, algorithms, embedded systems |
| AI and audio | AI and speech engineering, DeepSeek deep dives, latest technology, acoustics and speech |
| Systems and data | Databases and data engineering, message middleware, containers and cloud native, Linux, communication protocols, network proxies |
| Engineering tools | Git and continuous delivery, Vim, runtime management, JVM toolchain |

AI is the largest part, with structured series on LLM inference, model architecture, training and fine-tuning, inference engine comparisons, numerical precision and speech engineering. "About me" holds a personal overview and a project portfolio; case studies describe only business scope, technical mechanisms and validation results with their scope stated.

![Article page: sidebar, in-page outline and diagrams](.github/readme/article.jpg)

## Reading experience

- **Diagrams**: about 900 SVGs that show flows, states, data flow and troubleshooting paths, not decoration.
- **Hands-on experiments**: more than 100 pages embed interactive demos; change one variable and see how the result changes.
- **Chinese full-text search**: Pagefind builds a sharded index at build time. Chinese text is segmented before indexing, and queries are segmented the same way, so no separate search service is needed.
- **Light and dark themes**, checked at both desktop and phone widths.
- There is also a collection of casual games, and a uni-app mini program project that packages articles into subpackages (`miniapp/`, built separately and not part of the site itself).

## How quality is kept

Articles are not published as soon as they are written. The repository keeps a set of checks:

- A navigation check runs before every build, ensuring series numbers are continuous and supplementary articles in a series use sub-numbers.
- Every page has a review record with a content hash; when the text or an image it references changes, the record is marked stale and must be reviewed again.
- A page-check script opens pages at desktop and phone widths in light and dark modes, checking for horizontal overflow, broken images, script errors and error responses.
- Mechanism articles must include diagrams, a running example and a case where the approach fails or does not apply; project-experience articles must keep the triggering scenario, root-cause evidence, trade-offs, acceptance method and boundaries of applicability.

Writing and review conventions are in `AGENTS.md` and `.maintenance/` (in Chinese).

## Tech stack

| Part | Choice |
| --- | --- |
| Site | VitePress 2.0.0-alpha.20 (a pre-release, pinned for reproducibility), Vue 3 |
| Search | Pagefind 1.4.0 |
| Diagrams and demos | Hand-written and script-generated SVG, Mermaid, three.js, Vue components |
| Runtime | Node.js 24 (minimum 22.12.0); dependencies follow `package-lock.json` |
| Publishing | GitHub Actions builds and publishes to GitHub Pages; a separate script publishes the same build to a self-hosted static server |

## Running locally

```bash
npm ci                # 安装依赖
npm run docs:dev      # 开发服务
npm run docs:build    # 先做导航检查，再构建站点并生成搜索索引
npm run docs:preview  # 预览构建产物
```

In order: install dependencies, start the dev server, build (navigation check first, then the site and search index), and preview the build output.

The site is served at the root of `https://blog.niuwancheng.cn/`, so local URLs are plain `http://localhost:5173/`. The GitHub Pages mirror lives under `/blog/` and is built with `BLOG_BASE=/blog/`.

## Layout

```text
.
├── docs/            正文，按专题分目录
├── public/          静态资源（SVG、图片），按主题分目录，在 Markdown 里用 /主题/文件名 引用
├── profile/         个人概览
├── projects/        项目作品集案例
├── games/           休闲游戏
├── miniapp/         uni-app 小程序工程
├── script/          导航检查、搜索索引、页面检查、内容审查脚本
├── .vitepress/      站点配置、导航、侧边栏、主题与组件
├── .maintenance/    写作规范、基础清单、逐页审查记录、图示生成脚本
├── .github/         发布工作流与本页截图
└── dep.sh           发布到自建服务器的脚本
```

| Path | Content |
| --- | --- |
| `docs/` | Articles, one directory per topic |
| `public/` | Static assets (SVG, images), one directory per topic, referenced in Markdown as `/<topic>/<file>` |
| `profile/` | Personal overview |
| `projects/` | Portfolio case studies |
| `games/` | Casual games |
| `miniapp/` | uni-app mini program project |
| `script/` | Navigation check, search index, page check and content review scripts |
| `.vitepress/` | Site config, navigation, sidebar, theme and components |
| `.maintenance/` | Writing guidelines, baseline checklists, per-page review records, diagram generation scripts |
| `.github/` | Publishing workflow and the screenshots on this page |
| `dep.sh` | Script that publishes to the self-hosted server |

Adding a topic usually means three things: write an entry page and detail pages under `docs/`, put diagrams under `public/<topic>/`, then add navigation entries in `.vitepress/sidebar.ts` and `.vitepress/topics.ts`. The entry page explains what problem the topic solves and how to read it; detail pages cover object relationships, configuration boundaries and troubleshooting paths.

## Publishing

Pushing to `main` triggers the GitHub Pages workflow: install dependencies, build and publish. Publishing to the self-hosted server uses `dep.sh`, with the target host given in an environment variable; the script builds first, confirms that every page already online is included in the new build, and only then replaces the files, keeping the most recent backups.

## Copyright

The repository comes with no open-source license; rights to use the articles, diagrams and code are as the author states separately.
