<script setup>
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { lines } from './studyMapData.mjs'
import './lab.css'

const KEY = 'study-map-done'
const all = lines.flatMap(l => l.stations)
const current = ref('signal')
const done = ref([])
const saveFailed = ref(false)
onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (Array.isArray(saved)) done.value = saved.filter(id => all.some(s => s.id === id))
  } catch { saveFailed.value = true }
})
function toggle(id) {
  done.value = done.value.includes(id) ? done.value.filter(x => x !== id) : [...done.value, id]
  try { localStorage.setItem(KEY, JSON.stringify(done.value)); saveFailed.value = false } catch { saveFailed.value = true }
}
const line = computed(() => lines.find(l => l.stations.some(s => s.id === current.value)))
const station = computed(() => all.find(s => s.id === current.value))
const doneIn = l => l.stations.filter(s => done.value.includes(s.id)).length
</script>

<template>
  <div class="lab map">
    <p class="map-total">三条路线 · {{ all.length }} 站 · 已学 <output>{{ done.length }}</output> 站</p>
    <section v-for="l in lines" :key="l.id" :data-tone="l.tone" class="map-line">
      <header><strong>{{ l.name }}</strong><span>{{ l.goal }}</span><em>{{ doneIn(l) }}/{{ l.stations.length }}</em></header>
      <ol>
        <li v-for="(s, i) in l.stations" :key="s.id" :class="{ done: done.includes(s.id) }">
          <button type="button" :aria-pressed="current === s.id" aria-controls="map-detail" @click="current = s.id">
            <i aria-hidden="true">{{ done.includes(s.id) ? '✓' : i + 1 }}</i>
            <span>{{ s.name }}<span v-if="done.includes(s.id)" class="sr">（已学）</span></span>
          </button>
        </li>
      </ol>
    </section>
    <p class="map-hint">建议先走<b>模型线第 1、2 站</b>，再进推理线；语音线可以单独从第 1 站开始。</p>

    <section id="map-detail" class="map-detail" :data-tone="line.tone" aria-live="polite">
      <h3>{{ station.ask }}</h3>
      <ol class="flow" :key="station.id" aria-label="过程示意">
        <li v-for="(step, i) in station.flow" :key="step" :style="{ '--i': i }">{{ step }}</li>
      </ol>
      <a class="sample" :href="withBase(station.page.link)">▶ 看动画：{{ station.page.text }}</a>
      <p class="more-label">对应章节</p>
      <div class="chips"><a v-for="c in station.chapters" :key="c.link" :href="withBase(c.link)">{{ c.text }}</a></div>
      <button type="button" class="mark" :aria-pressed="done.includes(station.id)" @click="toggle(station.id)">{{ done.includes(station.id) ? '✓ 已学过（点击取消）' : '标记为学过' }}</button>
      <p v-if="saveFailed" role="alert">浏览器不允许保存数据，学习进度在关闭页面后会丢失。</p>
    </section>

  </div>
</template>

<style scoped>
.map.map ol, .map.map ul, .map.map li { margin: 0; padding: 0; }
.map.map li { list-style: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.map .map-total { margin: 0 0 4px; }
.map-line { margin-top: 14px; }
.map-line header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.map-line header strong { color: var(--tone); font-size: 17px; }
.map-line header span { color: var(--sc-hero-muted); font-size: 13px; }
.map-line header em { margin-left: auto; color: var(--sc-hero-muted); font: 12px var(--vp-font-family-mono); }
.map.map .map-line ol { display: flex; margin-top: 8px; }
.map.map .map-line li { position: relative; flex: 1; min-width: 0; }
/* 轨道：每站向后连到下一站，亮点沿线流动。 */
.map-line li:not(:last-child)::before { content: ''; position: absolute; top: 17px; left: 50%; width: 100%; height: 4px; background: linear-gradient(90deg, transparent 0 40%, #fff 50%, transparent 60%) 0 0 / 200% 100%, color-mix(in srgb, var(--tone) 55%, transparent); animation: flow-x 3.2s linear infinite; }
@keyframes flow-x { from { background-position: 100% 0, 0 0; } to { background-position: -100% 0, 0 0; } }
.lab.map .map-line button { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; padding: 0 2px; border: 0; border-radius: 10px; background: none; color: var(--sc-hero-ink); font-size: 12.5px; line-height: 1.35; }
.map-line button i { display: grid; place-items: center; width: 38px; height: 38px; border: 3px solid var(--tone); border-radius: 50%; background: #0d1a15; font: 700 14px var(--vp-font-family-mono); transition: transform .2s ease, box-shadow .2s ease; }
.map-line button:hover i { transform: scale(1.1); }
.lab.map .map-line button[aria-pressed='true'] { background: none; color: var(--tone); }
.map-line button[aria-pressed='true'] i { box-shadow: 0 0 0 4px color-mix(in srgb, var(--tone) 35%, transparent), 0 0 22px var(--tone); transform: scale(1.12); }
.map-line li.done i { background: var(--tone); color: #07140f; }
.map .map-hint { margin-top: 16px; font-size: 13px; }
.map-detail { margin-top: 12px; padding: 16px; border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent); border-radius: 14px; background: #101f19; }
.vp-doc .map-detail h3, .map-detail h3 { margin: 0; color: var(--sc-hero-ink); font-size: 18px; }
.map.map .flow { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 26px; margin-top: 14px; }
.map.map .flow li { position: relative; display: grid; place-items: center; min-height: 56px; padding: 6px; border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent); border-radius: 10px; font-weight: 600; font-size: 13.5px; text-align: center; animation: pulse 4s ease-in-out infinite; animation-delay: calc(var(--i) * 1s); }
.flow li:not(:last-child)::after { content: '→'; position: absolute; right: -21px; color: var(--tone); }
@keyframes pulse { 0%, 30%, 100% { background: color-mix(in srgb, var(--tone) 8%, transparent); box-shadow: none; } 12% { background: color-mix(in srgb, var(--tone) 34%, transparent); box-shadow: 0 0 18px -4px var(--tone); } }
.lab .sample { display: inline-block; margin-top: 14px; padding: 9px 18px; border-radius: 999px; background: var(--sc-hero-accent); color: #06231a; font-weight: 700; text-decoration: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.lab .chips a { padding: 6px 12px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 8px; color: var(--sc-hero-ink); font-size: 13px; font-weight: 500; text-decoration: none; }
.lab .chips a:hover { border-color: var(--tone); }
.map .more-label { margin: 14px 0 0; font-size: 13px; }
.chips { margin-top: 6px !important; }
.lab.map .mark { margin-top: 12px; }
@media (max-width: 640px) {
  .map.map .map-line ol { display: block; }
  .map-line li:not(:last-child)::before { top: 22px; left: 17px; width: 4px; height: 100%; background: color-mix(in srgb, var(--tone) 55%, transparent); animation: none; }
  .lab.map .map-line button { flex-direction: row; gap: 12px; min-height: 48px; text-align: left; font-size: 14px; }
  .map.map .flow { grid-template-columns: 1fr; gap: 20px; }
  .map.map .flow li { min-height: 40px; }
  .flow li:not(:last-child)::after { content: '↓'; right: auto; bottom: -20px; }
}
@media (prefers-reduced-motion: reduce) { .map-line li::before, .map.map .flow li { animation: none !important; } }
</style>
