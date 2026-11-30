<script setup>
import { computed, ref } from 'vue'
import { routeRequests, transferMs, KV_BYTES_PER_TOKEN } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

defineProps({ part: { type: String, required: true } })
const tokens = ref(4000), bandwidth = ref(25)
const prefillMs = computed(() => tokens.value / 5000 * 1000)
const moveMs = computed(() => transferMs(tokens.value, bandwidth.value))
const phase = ref(0)
const { el, playing } = useTicker(dt => { phase.value = (phase.value + dt / 4) % 1 })
// 动画只表示先后顺序，三段长度固定。
const packet = computed(() => {
  const p = phase.value
  if (p < 0.3) return { x: 40 + p / 0.3 * 160, label: '提示词' }
  if (p < 0.62) return { x: 200 + (p - 0.3) / 0.32 * 300, label: 'KV 缓存' }
  return { x: 500 + (p - 0.62) / 0.38 * 160, label: '逐字回答' }
})
const REQUESTS = ['甲', '乙', '甲', '丙', '甲', '乙', '丙', '甲', '乙', '甲', '丙', '甲']
const strategy = ref('rr')
const routed = computed(() => routeRequests(REQUESTS, 3, strategy.value))
const hits = computed(() => routed.value.filter(r => r.hit).length)
const TONE = { 甲: 'blue', 乙: 'orange', 丙: 'violet' }
</script>

<template>
  <figure ref="el" class="lab">
    <template v-if="part === 'transfer'">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button></div>
    <svg class="wide" viewBox="0 0 700 120" role="img" aria-label="提示词进入 P 机器处理，缓存传给 D 机器，由 D 机器逐字回答">
      <line x1="40" y1="62" x2="660" y2="62" stroke="rgba(255,255,255,.2)" stroke-width="3" stroke-dasharray="8 6" />
      <g v-for="m in [{ x: 200, n: 'P 机器 · 读题' }, { x: 500, n: 'D 机器 · 作答' }]" :key="m.n"><rect :x="m.x - 80" y="34" width="160" height="56" rx="12" fill="#132620" stroke="var(--sc-blue)" stroke-width="2" /><text :x="m.x" y="112" text-anchor="middle">{{ m.n }}</text></g>
      <circle :cx="packet.x" cy="62" r="11" fill="var(--sc-hero-accent)" /><text :x="packet.x" y="22" text-anchor="middle" style="fill: #fff">{{ packet.label }}</text>
    </svg>
    <div class="rows">
      <div class="row"><span>读题</span><div class="meter" style="--tone: var(--sc-blue)"><i :style="{ width: `${prefillMs / Math.max(prefillMs, moveMs) * 100}%` }"></i></div><span>{{ prefillMs.toFixed(0) }} ms</span></div>
      <div class="row"><span>搬缓存</span><div class="meter" style="--tone: var(--sc-orange)"><i :style="{ width: `${moveMs / Math.max(prefillMs, moveMs) * 100}%` }"></i></div><span>{{ moveMs.toFixed(0) }} ms</span></div>
    </div>
    <label><span>提示词 <output>{{ tokens }}</output></span><input v-model.number="tokens" type="range" min="500" max="32000" step="500" /></label>
    <label><span>链路 <output>{{ bandwidth }}</output> GB/s</span><input v-model.number="bandwidth" type="range" min="1" max="50" /></label>
    <p class="lab-note">需搬运约 {{ (tokens * KV_BYTES_PER_TOKEN / 1e6).toFixed(0) }} MB（Llama 3 8B、每个数 2 字节，按完整缓存估算）。读题按每秒 5000 token 假设；未计建连、排队，实现上还可以边算边传。上面的小球只表示先后顺序，时长看进度条。</p>
    </template>
    <template v-else>
    <p style="margin-top: 0">12 个请求依次到达，甲、乙、丙代表三种相同的开头。机器里有缓存就能少读一遍。</p>
    <div class="lab-bar" role="group" aria-label="路由策略"><button type="button" :aria-pressed="strategy === 'rr'" @click="strategy = 'rr'">轮流分配</button><button type="button" :aria-pressed="strategy === 'cache'" @click="strategy = 'cache'">缓存感知</button></div>
    <div class="machines"><div v-for="m in 3" :key="m"><span>机器 {{ m }}</span><div class="chips"><template v-for="(r, i) in routed" :key="i"><span v-if="r.machine === m - 1" class="chip" :class="{ hit: r.hit }" :data-tone="TONE[r.prefix]">{{ i + 1 }} {{ r.prefix }}{{ r.hit ? ' ✓' : '' }}</span></template></div></div></div>
    <p role="status">命中缓存 <b>{{ hits }}</b> / 12（带 ✓）。缓存感知优先找有缓存的机器；它比最空的机器多接超过 2 个请求时就换人，避免挤在一台上。</p>
    <p class="lab-note">教学规则：缓存不淘汰、请求不结束。路由和 P/D 分离是两件事，可以分别使用。</p>
    </template>
  </figure>
</template>

<style scoped>
.machines { display: grid; gap: 4px; }
.machines > div { display: grid; grid-template-columns: 56px minmax(0, 1fr); align-items: center; border-top: 1px solid rgba(255, 255, 255, .1); }
.lab .machines .chip { border-color: var(--tone); }
.lab .machines .chip.hit { background: color-mix(in srgb, var(--tone) 40%, transparent); }
</style>
