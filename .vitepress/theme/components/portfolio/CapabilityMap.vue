<script setup lang="ts">
import { withBase } from 'vitepress';
import { Bot, Boxes, BrainCircuit, CheckCheck, Cloud, Code2, Database, Layers3, Mic, Plug, Search, ShieldCheck, Terminal, Users } from '@lucide/vue';
import { aiCapabilities, coreCapabilities } from './capabilities';
import { projects } from './projects';
import './showcase.css';

defineProps<{ detailed?: boolean }>();

const icons: Record<string, unknown> = { agent: Bot, mcp: Plug, context: Search, guard: ShieldCheck, eval: CheckCheck, voice: Mic, serving: BrainCircuit, coding: Terminal, architecture: Layers3, fullstack: Code2, data: Database, cloud: Cloud, security: ShieldCheck, lead: Users };
const layers = [
  { key: 'ai', title: 'AI Native 技术栈', hint: '从 agent、工具授权到语音与推理', items: aiCapabilities },
  { key: 'core', title: '通识能力', hint: '支撑任何方向的工程与管理底座', items: coreCapabilities },
];
const titleOf = (id: string) => projects.find(p => p.id === id)?.title;
const caseLinks = (ids: string[]) => ids.filter(titleOf).map(id => ({ title: titleOf(id)!, href: withBase(`/projects/${id}`) }));
</script>

<template>
  <div class="cap vp-raw" :class="{ 'is-detailed': detailed }">
    <section v-for="layer in layers" :key="layer.key" class="cap-layer" :aria-labelledby="`cap-${layer.key}`">
      <header class="cap-layer-head">
        <h3 :id="`cap-${layer.key}`"><Boxes :size="18" aria-hidden="true" />{{ layer.title }}<small>{{ layer.items.length }} 项</small></h3>
        <p>{{ layer.hint }}</p>
      </header>
      <ul class="cap-grid" :class="`is-${layer.key}`">
        <li v-for="c in layer.items" :id="`capability-${c.id}`" :key="c.id" class="cap-card" :data-tone="c.tone">
          <div class="cap-title">
            <span class="cap-icon"><component :is="icons[c.id]" :size="18" aria-hidden="true" /></span>
            <h4>{{ c.title }}</h4>
          </div>
          <p class="cap-line">{{ c.line }}</p>
          <ul v-if="detailed" class="cap-done"><li v-for="d in c.done" :key="d">{{ d }}</li></ul>
          <ul class="cap-tech" aria-label="技术与方法"><li v-for="t in c.tech" :key="t">{{ t }}</li></ul>
          <p class="cap-cases">
            <span>案例</span>
            <a v-for="l in caseLinks(c.cases)" :key="l.href" :href="l.href">{{ l.title }}</a>
            <a v-if="c.note" :href="withBase(c.note.path)">{{ c.note.label }}</a>
          </p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.cap h3, .cap h4, .cap p, .cap ul { margin: 0; }
.cap ul { padding: 0; list-style: none; }
.cap-layer + .cap-layer { margin-top: 40px; }
.cap-layer-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; margin-bottom: 14px; }
.cap-layer-head h3 { display: inline-flex; align-items: center; gap: 8px; font-size: 19px; font-weight: 800; }
.cap-layer-head small { color: var(--vp-c-text-3); font-size: 13px; font-weight: 400; }
.cap-layer-head p { color: var(--vp-c-text-2); font-size: 14px; }
.cap-grid { display: grid; gap: 14px; }
.cap-grid.is-ai { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.cap-grid.is-core { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.is-detailed .cap-grid.is-ai, .is-detailed .cap-grid.is-core { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.cap-card { display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 18px; border: 1px solid color-mix(in srgb, var(--tone) 24%, var(--vp-c-divider)); border-radius: 16px; background: var(--vp-c-bg); scroll-margin-top: 88px; }
.cap-grid.is-ai .cap-card { background: linear-gradient(165deg, color-mix(in srgb, var(--tone) 11%, var(--vp-c-bg)), var(--vp-c-bg) 58%); }
.cap-title { display: flex; align-items: center; gap: 10px; }
.cap-icon { display: grid; flex: none; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: var(--tone); color: #fff; }
.dark .cap-icon { color: #0b1210; }
.cap-title h4 { font-size: 16px; font-weight: 700; line-height: 1.35; }
.cap-line { color: var(--vp-c-text-2); font-size: 14px; line-height: 1.6; }
.cap-done { display: grid; gap: 6px; }
.cap-done li { position: relative; padding-left: 14px; font-size: 14px; line-height: 1.7; }
.cap-done li::before { content: ''; position: absolute; top: .72em; left: 0; width: 6px; height: 6px; border-radius: 2px; background: var(--tone); }
.cap-tech { display: flex; flex-wrap: wrap; gap: 6px; }
.cap-tech li { padding: 2px 8px; border-radius: 6px; background: color-mix(in srgb, var(--tone) 10%, var(--vp-c-bg-soft)); font: 12px/1.7 var(--vp-font-family-mono); }
.cap-cases { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin-top: auto !important; padding-top: 10px; border-top: 1px dashed var(--vp-c-divider); font-size: 12.5px; line-height: 1.9; }
.cap-cases span { color: var(--vp-c-text-3); }
.cap-cases a { color: var(--vp-c-text-1); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--tone) 55%, transparent); text-underline-offset: 3px; }
.cap-cases a:hover { color: var(--tone); }
.cap-cases a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; border-radius: 4px; }
@media (max-width: 1080px) {
  .cap-grid.is-ai, .cap-grid.is-core { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .cap-grid.is-ai, .cap-grid.is-core, .is-detailed .cap-grid.is-ai, .is-detailed .cap-grid.is-core { grid-template-columns: minmax(0, 1fr); }
}
</style>
