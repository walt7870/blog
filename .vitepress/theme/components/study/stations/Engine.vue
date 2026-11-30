<script setup>
import { computed, ref } from 'vue'
import { engineFrames, ENGINE_REQUESTS } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const blocks = ref(14), index = ref(0)
const frames = computed(() => engineFrames(ENGINE_REQUESTS, blocks.value))
const frame = computed(() => frames.value[Math.min(index.value, frames.value.length - 1)])
let clock = 0
const { el, playing } = useTicker(dt => {
  const end = index.value >= frames.value.length - 1
  clock += dt
  if (clock > (end ? 3 : frame.value.events.some(e => e.includes('暂停')) ? 2 : 0.7)) { clock = 0; index.value = end ? 0 : index.value + 1 }
})
const TONE = { A: 'blue', B: 'green', C: 'orange', D: 'violet', E: 'pink' }
const cells = computed(() => {
  const out = frame.value.running.flatMap(r => Array.from({ length: r.blocks }, (_, i) => ({ id: r.id, fill: i < r.blocks - 1 ? 4 : r.len - (r.blocks - 1) * 4 })))
  while (out.length < blocks.value) out.push(null)
  return out
})
const lastEvent = computed(() => { for (let i = Math.min(index.value, frames.value.length - 1); i >= 0; i--) if (frames.value[i].events.length) return frames.value[i].events.join('；'); return '等待开始' })
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" @click="playing = false; index = Math.min(frames.length - 1, index + 1)">单步</button><button type="button" @click="index = 0">重来</button><span>第 <output>{{ index }}</output> / {{ frames.length - 1 }} 轮</span></div>
    <div class="zone"><b>排队</b><div class="chips"><span v-for="id in frame.waiting" :key="id" class="chip job" :data-tone="TONE[id]">{{ id }}</span><span v-if="!frame.waiting.length">空</span></div></div>
    <div class="zone"><b>运行</b><div class="chips"><span v-for="r in frame.running" :key="r.id" class="chip job" :data-tone="TONE[r.id]">{{ r.id }} 已出 {{ r.done }}/{{ r.output }}</span><span v-if="!frame.running.length">空</span></div></div>
    <p>缓存块（每块装 4 个 token），空闲 <output>{{ frame.free }}</output> 块</p>
    <div class="blocks" role="img" :aria-label="`共 ${blocks} 块，空闲 ${frame.free} 块`">
      <div v-for="(c, i) in cells" :key="i" :data-tone="c ? TONE[c.id] : undefined" :class="{ used: c }"><i v-for="n in 4" :key="n" :class="{ on: c && n <= c.fill }"></i><em>{{ c?.id }}</em></div>
    </div>
    <p role="status" class="event">{{ lastEvent }}</p>
    <label><span>缓存共 <output>{{ blocks }}</output> 块</span><input v-model.number="blocks" type="range" min="7" max="24" @input="index = 0" /></label>
    <p class="lab-note">把块数调小，能看到后来的请求被暂停、缓存被收回。这是教学调度器：演示按块分配、完成即补位和缓存不足时的抢占重算；没有分块预填充、前缀共享，也不代表某个引擎的具体策略。</p>
  </figure>
</template>

<style scoped>
.zone { display: grid; grid-template-columns: 42px minmax(0, 1fr); align-items: center; }
.zone b { color: var(--sc-hero-muted); font-size: 13px; }
.lab .chip.job { border-color: var(--tone); background: color-mix(in srgb, var(--tone) 28%, transparent); }
.blocks { display: grid; grid-template-columns: repeat(auto-fill, minmax(54px, 1fr)); gap: 6px; }
.blocks > div { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; height: 40px; padding: 3px; border: 1px dashed rgba(255, 255, 255, .2); border-radius: 6px; }
.blocks > div.used { border: 1px solid var(--tone); }
.blocks i { border-radius: 2px; transition: background .25s; }
.blocks i.on { background: var(--tone); }
.blocks em { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font: 700 14px var(--vp-font-family-mono); text-shadow: 0 0 4px #000; }
.lab .event { min-height: 48px; color: var(--sc-hero-ink); }
</style>
