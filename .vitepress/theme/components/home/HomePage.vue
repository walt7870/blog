<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { ArrowRight, ArrowUpRight, Search } from '@lucide/vue'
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
    <div class="home-body">
      <section class="intro" aria-labelledby="home-title">
        <div class="intro-copy">
          <h1 id="home-title">稻草小站</h1>
          <p class="intro-lead">这里是牛万成（万成，niuwancheng）的技术博客。从协议、Linux、容器和数据库，到 Java、架构设计、AI 与语音工程，每个专题先讲清概念边界，再给出配置入口、典型场景和排查路径。</p>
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

        <section v-if="data.updates.length" class="recent" aria-labelledby="updates-title">
          <header>
            <h2 id="updates-title">最近更新</h2>
            <p v-if="data.latest">{{ data.latest }}</p>
          </header>
          <ol>
            <li v-for="item in data.updates" :key="item.url">
              <a :href="withBase(item.url)">
                <strong>{{ item.title }}</strong>
                <span>{{ item.topic }}<time :datetime="item.date">{{ item.date.slice(5) }}</time></span>
              </a>
            </li>
          </ol>
        </section>
      </section>

      <section class="section" aria-labelledby="catalog-title">
        <header class="sc-head">
          <h2 id="catalog-title">专题目录</h2>
          <p>入口页负责总览和阅读路径，细节页拆解机制、配置与排错。</p>
        </header>
        <div class="catalog">
          <section v-for="group in data.groups" :key="group.id" class="group" :aria-labelledby="`group-${group.id}`">
            <header class="group-head">
              <h3 :id="`group-${group.id}`">{{ group.title }}</h3>
              <span>{{ group.count }} 篇</span>
            </header>
            <ul>
              <li v-for="topic in group.topics" :key="topic.link">
                <a :href="withBase(topic.link)">
                  <span class="topic-text"><strong>{{ topic.text }}</strong><span>{{ topic.description }}</span></span>
                  <span class="topic-count">{{ topic.count }}</span>
                </a>
              </li>
            </ul>
          </section>
        </div>
      </section>

      <section class="section" aria-labelledby="projects-title">
        <header class="sc-head">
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
      </section>

      <section class="section" aria-labelledby="routes-title">
        <header class="sc-head">
          <h2 id="routes-title">按问题进入</h2>
          <p>从当前要解决的问题进入，再沿专题页的导读继续深入。</p>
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
      </section>

      <nav class="more" aria-label="更多内容">
        <a v-for="item in more" :key="item.text" :href="item.link" :target="item.external ? '_blank' : undefined" :rel="item.external ? 'noreferrer' : undefined">
          <strong>{{ item.text }}<ArrowUpRight :size="14" aria-hidden="true" /></strong>
          <span>{{ item.note }}</span>
        </a>
      </nav>
    </div>
  </div>
</template>

<style scoped>
/* Documentation-site look: neutral surfaces, hairlines, one brand colour for interaction. */
.home { color: var(--vp-c-text-1); }
.home a { color: inherit; text-decoration: none; }
.home a:focus-visible, .hero-search:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; border-radius: 6px; }
.home h1, .home h2, .home h3, .home p, .home dl, .home dd, .home ol, .home ul { margin: 0; padding: 0; border: 0; }
.home ol, .home ul { list-style: none; }
.home-body { width: min(1160px, 100% - 48px); margin: 0 auto; padding: 56px 0 80px; }
.section { margin-top: 64px; }
.home .sc-head { margin-bottom: 20px; }
.home .sc-head h2 { font-size: 22px; font-weight: 650; letter-spacing: 0; }
.home .sc-head p, .home .sc-head > a { font-size: 14px; }

.intro { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 440px); gap: 64px; align-items: start; }
.home h1 { font-size: 40px; font-weight: 700; line-height: 1.25; }
.home .intro-lead { max-width: 36em; margin-top: 16px; color: var(--vp-c-text-2); font-size: 16px; line-height: 1.8; }
.hero-search { display: flex; align-items: center; gap: 10px; width: min(100%, 520px); height: 48px; margin-top: 28px; padding: 0 12px 0 16px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-2); font-size: 15px; cursor: pointer; transition: border-color .15s ease; }
.hero-search:hover { border-color: var(--vp-c-brand-1); }
.hero-search span { flex: 1; min-width: 0; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hero-search kbd { padding: 2px 8px; border: 1px solid var(--vp-c-divider); border-radius: 4px; color: var(--vp-c-text-3); font: 12px/1.5 var(--vp-font-family-mono); }
.home .intro-stats { display: flex; flex-wrap: wrap; gap: 8px 32px; margin-top: 24px; }
.intro-stats div { display: flex; align-items: baseline; gap: 6px; }
.intro-stats dd { font-size: 20px; font-weight: 650; font-variant-numeric: tabular-nums; }
.intro-stats dt { color: var(--vp-c-text-2); font-size: 14px; }

.recent header { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--vp-c-text-1); }
.home .recent h2 { font-size: 16px; font-weight: 650; }
.recent header p { color: var(--vp-c-text-3); font-size: 13px; font-variant-numeric: tabular-nums; }
.home .recent li { margin: 0; border-bottom: 1px solid var(--vp-c-divider); }
.recent a { display: grid; gap: 2px; padding: 10px 0; }
.recent strong { font-size: 14px; font-weight: 500; line-height: 1.6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.recent a span { display: flex; justify-content: space-between; color: var(--vp-c-text-3); font-size: 12px; }
.recent a:hover strong { color: var(--vp-c-brand-1); }

.catalog { columns: 2; column-gap: 48px; }
.catalog .group { break-inside: avoid; margin-bottom: 32px; }
.group-head { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px solid var(--vp-c-text-1); }
.home .group-head h3 { font-size: 16px; font-weight: 650; }
.group-head span { color: var(--vp-c-text-3); font-size: 13px; }
.home .group li { margin: 0; border-bottom: 1px solid var(--vp-c-divider); }
.group a { display: flex; align-items: center; gap: 16px; padding: 12px 0; }
.topic-text { display: grid; flex: 1; gap: 2px; min-width: 0; }
.topic-text strong { font-size: 15px; font-weight: 550; }
.topic-text span { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.topic-count { flex: none; color: var(--vp-c-text-3); font-size: 13px; font-variant-numeric: tabular-nums; }
.group a:hover strong { color: var(--vp-c-brand-1); }

.showcase { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.case { display: flex; flex-direction: column; border: 1px solid var(--vp-c-divider); border-radius: 8px; overflow: hidden; transition: border-color .15s ease; }
.case:hover { border-color: var(--vp-c-brand-1); }
.case-media { display: block; border-bottom: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft); aspect-ratio: 16 / 10; }
.case-media img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top left; }
.case-body { display: grid; gap: 6px; padding: 16px 18px 18px; }
.case-meta { color: var(--vp-c-text-3); font-size: 12px; }
.case-body strong { font-size: 16px; font-weight: 650; }
.case-summary { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.case-evidence { display: flex; align-items: baseline; gap: 8px; margin-top: 6px; color: var(--vp-c-text-2); font-size: 12px; }
.case-evidence b { color: var(--vp-c-text-1); font-size: 14px; font-weight: 650; font-variant-numeric: tabular-nums; }

.routes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.home .routes li { margin: 0; }
.routes a { position: relative; display: grid; align-content: start; gap: 6px; height: 100%; padding: 18px 40px 18px 18px; border: 1px solid var(--vp-c-divider); border-radius: 8px; transition: border-color .15s ease; }
.routes a:hover { border-color: var(--vp-c-brand-1); }
.routes strong { font-size: 15px; font-weight: 650; }
.routes span { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.route-arrow { position: absolute; top: 18px; right: 16px; color: var(--vp-c-text-3); }

.more { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; margin-top: 64px; padding-top: 24px; border-top: 1px solid var(--vp-c-divider); }
.more a { display: grid; gap: 4px; align-content: start; }
.more strong { display: inline-flex; align-items: center; gap: 4px; font-size: 14px; font-weight: 600; }
.more a:hover strong { color: var(--vp-c-brand-1); }
.more span { color: var(--vp-c-text-3); font-size: 13px; }

@media (max-width: 960px) {
  .intro { grid-template-columns: minmax(0, 1fr); gap: 40px; }
  .catalog { columns: 1; }
  .showcase, .routes, .more { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .home-body { width: calc(100% - 32px); padding-top: 32px; }
  .home h1 { font-size: 32px; }
  .hero-search kbd { display: none; }
  .section { margin-top: 48px; }
  .showcase, .routes, .more { grid-template-columns: minmax(0, 1fr); }
}
</style>
