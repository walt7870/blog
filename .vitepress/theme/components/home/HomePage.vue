<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { ArrowRight, ArrowUpRight, AudioLines, Blocks, Database, Search, Wrench } from '@lucide/vue'
import { data } from './home.data.ts'
import { projects } from '../portfolio/projects'
import { caseStudies } from '../portfolio/caseStudies'
import { projectMedia } from '../portfolio/media'

const showcase = ['ai-cloud', 'memo-ai', 'voice-platform'].map(id => projects.find(p => p.id === id)!).map(p => ({
  ...p,
  image: projectMedia[p.id]?.[0],
  evidence: caseStudies[p.id]?.evidence?.[0],
}))

const routes = [
  { title: '理解后端运行时', path: 'JVM、GC、Spring、MySQL、Redis', link: '/docs/devlanguage/java/jvm/' },
  { title: '理解部署链路', path: '容器基础、Docker、运行时、Kubernetes', link: '/docs/container/basic/' },
  { title: '搭建 AI 应用', path: '大模型、RAG、Agent、推理与语音', link: '/docs/ai/' },
  { title: '梳理设计能力', path: '设计原则、设计模式、架构风格', link: '/docs/design/design-pattern/' },
]

const more = [
  { text: '阅读笔记', note: '书籍与长文的结构化摘录', link: withBase('/docs/reading/') },
  { text: '每日资讯', note: '技术与产业动态，独立站点', link: 'https://niuwancheng.cn/knology-news/', external: true },
  { text: '雅思词汇 · 词光', note: '插画配例句背单词，开源项目自建部署', link: 'https://www.niuwancheng.cn/word-atlas/', external: true },
  { text: '个人概览', note: '研发经历与技术方向', link: withBase('/profile/') },
  { text: '项目实践', note: '真实项目的架构与交付', link: withBase('/projects/') },
]

const groupIcons = [Blocks, AudioLines, Database, Wrench]
const groupIcon = (id: string) => groupIcons[data.groups.findIndex(g => g.id === id) % groupIcons.length]

const searchKey = ref('Ctrl K')
onMounted(() => { if (/Mac|iPhone|iPad/.test(navigator.platform)) searchKey.value = '⌘ K' })

// Reuses the navbar search so the home page and every other page share one search entry.
function openSearch() {
  const button = document.querySelector<HTMLButtonElement>('.VPNavBarSearchButton')
  if (button) return button.click()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }))
}
</script>

<template>
  <div class="home">
    <section class="band band-tint" aria-labelledby="home-title">
      <div class="wrap intro">
        <div class="intro-copy">
          <h1 id="home-title">稻草小站</h1>
          <p class="intro-lead">牛万成（万成，niuwancheng）的技术博客：从协议、Linux、容器和数据库，到 Java、架构设计、AI 与语音工程。每个专题先讲清概念边界，再给出配置入口、典型场景和排查路径。</p>
          <button type="button" class="hero-search" @click="openSearch">
            <Search :size="18" aria-hidden="true" />
            <span>搜索文章、命令或概念</span>
            <kbd>{{ searchKey }}</kbd>
          </button>
          <dl class="intro-stats">
            <div><dd>{{ data.total }}</dd><dt>篇文章</dt></div>
            <div><dd>{{ data.topicCount }}</dd><dt>个专题</dt></div>
            <div><dd>{{ projects.length }}</dd><dt>个项目案例</dt></div>
          </dl>
        </div>

        <a v-if="data.featured" class="featured" :href="withBase(data.featured.url)">
          <span class="figure"><img :src="withBase(data.featured.image)" alt="" width="640" height="360" /></span>
          <span class="featured-body">
            <span class="eyebrow">正在更新 · {{ data.featured.topic }}</span>
            <strong>{{ data.featured.title }}</strong>
            <span v-if="data.featured.newest" class="featured-newest">最新一篇：{{ data.featured.newest }}</span>
          </span>
        </a>
      </div>
    </section>

    <section v-if="data.updates.length" class="band" aria-labelledby="updates-title">
      <div class="wrap">
        <header class="head">
          <h2 id="updates-title">最近更新</h2>
          <p>{{ data.latest }}</p>
        </header>
        <ol class="updates">
          <li v-for="item in data.updates" :key="item.url">
            <a :href="withBase(item.url)">
              <span class="figure"><img :src="withBase(item.image)" alt="" width="320" height="200" loading="lazy" /></span>
              <span class="update-body">
                <strong>{{ item.title }}</strong>
                <span>{{ item.topic }}<time :datetime="item.date">{{ item.date.slice(5) }}</time></span>
              </span>
            </a>
          </li>
        </ol>
      </div>
    </section>

    <section class="band band-tint" aria-labelledby="projects-title">
      <div class="wrap">
        <header class="head">
          <h2 id="projects-title">项目实践</h2>
          <a :href="withBase('/projects/')">全部 {{ projects.length }} 个案例 <ArrowRight :size="15" aria-hidden="true" /></a>
        </header>
        <div class="showcase">
          <a v-for="p in showcase" :key="p.id" :href="withBase(`/projects/${p.id}`)" class="case">
            <span class="case-media"><img :src="withBase(`/projects/screenshots/${p.image?.id}.webp`)" :alt="p.image?.label" width="720" height="450" loading="lazy" /></span>
            <span class="case-body">
              <span class="case-meta">{{ p.category }} · {{ p.status }}</span>
              <strong>{{ p.title }}</strong>
              <span class="case-summary">{{ p.summary }}</span>
              <span v-if="p.evidence" class="case-evidence"><b>{{ p.evidence.value }}</b>{{ p.evidence.label }}</span>
            </span>
          </a>
        </div>
      </div>
    </section>

    <section class="band" aria-labelledby="catalog-title">
      <div class="wrap">
        <header class="head">
          <h2 id="catalog-title">专题目录</h2>
          <p>入口页给出总览和阅读路径</p>
        </header>
        <div class="catalog">
          <section v-for="group in data.groups" :key="group.id" class="group" :aria-labelledby="`group-${group.id}`">
            <header class="group-head">
              <span class="group-icon"><component :is="groupIcon(group.id)" :size="20" aria-hidden="true" /></span>
              <h3 :id="`group-${group.id}`">{{ group.title }}</h3>
              <span>{{ group.count }} 篇</span>
            </header>
            <ul>
              <li v-for="topic in group.topics" :key="topic.link">
                <a :href="withBase(topic.link)" :title="topic.description"><span>{{ topic.text }}</span><i>{{ topic.count }}</i></a>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </section>

    <section class="band band-tint" aria-labelledby="routes-title">
      <div class="wrap">
        <header class="head">
          <h2 id="routes-title">按问题进入</h2>
          <p>从当前要解决的问题进入，再沿导读深入</p>
        </header>
        <ol class="routes">
          <li v-for="route in routes" :key="route.link">
            <a :href="withBase(route.link)">
              <strong>{{ route.title }}</strong>
              <span>{{ route.path }}</span>
              <ArrowUpRight class="route-arrow" :size="18" aria-hidden="true" />
            </a>
          </li>
        </ol>
        <nav class="more" aria-label="更多内容">
          <a v-for="item in more" :key="item.text" :href="item.link" :target="item.external ? '_blank' : undefined" :rel="item.external ? 'noreferrer' : undefined">
            <strong>{{ item.text }}<ArrowUpRight :size="14" aria-hidden="true" /></strong>
            <span>{{ item.note }}</span>
          </a>
        </nav>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Restrained palette (neutrals + one brand colour); interest comes from real figures, screenshots and hierarchy. */
.home { color: var(--vp-c-text-1); }
.home a { color: inherit; text-decoration: none; }
.home a:focus-visible, .hero-search:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; border-radius: 6px; }
.home h1, .home h2, .home h3, .home p, .home dl, .home dd, .home ol, .home ul { margin: 0; padding: 0; border: 0; }
.home ol, .home ul { list-style: none; }
.home li { margin: 0; }
.band { padding: 56px 0; }
.band-tint { background: var(--vp-c-bg-soft); }
.wrap { width: min(1160px, 100% - 48px); margin: 0 auto; }
.head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 24px; }
.home .head h2 { display: flex; align-items: center; gap: 12px; font-size: 26px; font-weight: 700; letter-spacing: 0; }
.head h2::before { content: ''; width: 4px; height: 22px; border-radius: 2px; background: var(--vp-c-brand-1); }
.head p, .head > a { color: var(--vp-c-text-2); font-size: 14px; }
.head > a { display: inline-flex; align-items: center; gap: 4px; }
.head > a:hover { color: var(--vp-c-brand-1); }

.intro { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 600px); gap: 56px; align-items: center; }
.home h1 { font-size: 52px; font-weight: 750; line-height: 1.2; }
.home .intro-lead { margin-top: 18px; color: var(--vp-c-text-2); font-size: 16px; line-height: 1.85; }
.hero-search { display: flex; align-items: center; gap: 10px; width: 100%; height: 52px; margin-top: 28px; padding: 0 12px 0 16px; border: 1px solid var(--vp-c-divider); border-radius: 10px; background: var(--vp-c-bg); color: var(--vp-c-text-2); font-size: 15px; cursor: pointer; box-shadow: 0 6px 20px rgb(0 0 0 / 5%); transition: border-color .15s ease; }
.hero-search:hover { border-color: var(--vp-c-brand-1); }
.hero-search span { flex: 1; min-width: 0; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hero-search kbd { padding: 2px 8px; border: 1px solid var(--vp-c-divider); border-radius: 4px; color: var(--vp-c-text-3); font: 12px/1.5 var(--vp-font-family-mono); }
.home .intro-stats { display: flex; flex-wrap: wrap; gap: 8px 36px; margin-top: 28px; }
.intro-stats dd { color: var(--vp-c-brand-1); font-size: 32px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.intro-stats dt { color: var(--vp-c-text-2); font-size: 13px; }

/* Article figures are drawn for light backgrounds, so their tile stays light in dark mode too. */
.figure { display: block; aspect-ratio: 16 / 10; overflow: hidden; background: #fff; }
.figure img { display: block; width: 100%; height: 100%; object-fit: contain; }
.dark .figure { background: #e9eaec; }

.featured, .updates a, .case, .group, .routes a { border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg); overflow: hidden; transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease; }
.featured:hover, .updates a:hover, .case:hover, .routes a:hover { border-color: var(--vp-c-brand-1); box-shadow: 0 12px 32px rgb(0 0 0 / 10%); transform: translateY(-2px); }
.featured { display: block; box-shadow: 0 16px 40px rgb(0 0 0 / 8%); }
.featured .figure { aspect-ratio: 16 / 9; padding: 12px; border-bottom: 1px solid var(--vp-c-divider); }
.featured-body { display: grid; gap: 4px; padding: 18px 22px 20px; }
.eyebrow { color: var(--vp-c-brand-1); font-size: 13px; font-weight: 600; }
.featured strong { font-size: 20px; font-weight: 700; line-height: 1.5; }
.featured-newest { color: var(--vp-c-text-2); font-size: 13px; }

.updates { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.updates a { display: flex; flex-direction: column; height: 100%; }
.updates .figure { aspect-ratio: 16 / 9; padding: 8px; border-bottom: 1px solid var(--vp-c-divider); }
.update-body { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 10px; padding: 14px 16px; }
.update-body strong { font-size: 15px; font-weight: 600; line-height: 1.6; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.update-body span { display: flex; justify-content: space-between; gap: 8px; color: var(--vp-c-text-3); font-size: 12px; }

.showcase { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.case { display: flex; flex-direction: column; }
.case-media { display: block; border-bottom: 1px solid var(--vp-c-divider); aspect-ratio: 16 / 11; overflow: hidden; }
.case-media img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top left; }
.case-body { display: grid; gap: 6px; padding: 18px 20px 20px; }
.case-meta { color: var(--vp-c-text-3); font-size: 12px; }
.case-body strong { font-size: 18px; font-weight: 700; }
.case-summary { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.case-evidence { display: flex; align-items: baseline; gap: 8px; margin-top: 8px; color: var(--vp-c-text-2); font-size: 12px; }
.case-evidence b { color: var(--vp-c-brand-1); font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }

.catalog { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; align-items: start; }
.group { padding: 20px 18px 12px; }
.group-head { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: center; margin-bottom: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--vp-c-divider); }
.group-icon { display: grid; grid-row: span 2; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.home .group-head h3 { font-size: 16px; font-weight: 700; line-height: 1.4; }
.group-head > span:last-child { color: var(--vp-c-text-3); font-size: 12px; }
.group a { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 36px; font-size: 14px; }
.group i { color: var(--vp-c-text-3); font-size: 12px; font-style: normal; font-variant-numeric: tabular-nums; }
.group a:hover, .group a:hover i { color: var(--vp-c-brand-1); }

.routes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.routes a { position: relative; display: grid; align-content: start; gap: 8px; height: 100%; padding: 20px 40px 20px 20px; }
.routes strong { font-size: 16px; font-weight: 700; }
.routes span { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.route-arrow { position: absolute; top: 20px; right: 16px; color: var(--vp-c-brand-1); }

.more { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--vp-c-divider); }
.more a { display: grid; gap: 4px; align-content: start; }
.more strong { display: inline-flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; }
.more a:hover strong { color: var(--vp-c-brand-1); }
.more span { color: var(--vp-c-text-3); font-size: 13px; }

@media (max-width: 1040px) {
  .intro { grid-template-columns: minmax(0, 1fr); gap: 32px; }
  .updates, .catalog, .showcase, .routes, .more { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .band { padding: 36px 0; }
  .wrap { width: calc(100% - 32px); }
  .home h1 { font-size: 36px; }
  .home .head h2 { font-size: 22px; }
  .hero-search kbd { display: none; }
  .updates, .catalog, .showcase, .routes, .more { grid-template-columns: minmax(0, 1fr); }
  .updates a { flex-direction: row; }
  .updates .figure { flex: none; width: 128px; aspect-ratio: auto; border-right: 1px solid var(--vp-c-divider); border-bottom: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .home a { transition: none; transform: none !important; }
}
</style>
