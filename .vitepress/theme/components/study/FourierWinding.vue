<script setup>
import { computed, ref } from 'vue'
import { wind, centroid } from './fourierModel.mjs'
import { useTicker } from './useTicker.mjs'
import './lab.css'

const N = 400
const times = Array.from({ length: N }, (_, n) => n / N)
const signal = times.map(t => Math.cos(2 * Math.PI * 3 * t) + 0.6 * Math.cos(2 * Math.PI * 7 * t))
const freq = ref(1.4)
const { el, playing } = useTicker(dt => { freq.value = freq.value + dt * 0.55 > 10 ? 0 : freq.value + dt * 0.55 })
const pause = () => { playing.value = false }
const jump = f => { pause(); freq.value = f }

const R = 76, CX = 170, CY = 170
const wound = computed(() => wind(signal, times, freq.value))
const loop = computed(() => wound.value.map((p, i) => `${i ? 'L' : 'M'}${(CX + p.x * R).toFixed(1)},${(CY - p.y * R).toFixed(1)}`).join(''))
const mass = computed(() => centroid(wound.value))
const strength = Array.from({ length: 201 }, (_, i) => centroid(wind(signal, times, i / 20)).r)
const px = f => 400 + f / 10 * 340
const py = r => 292 - r / 0.55 * 236
const trace = computed(() => strength.slice(0, Math.floor(freq.value * 20) + 1).map((r, i) => `${i ? 'L' : 'M'}${px(i / 20).toFixed(1)},${py(r).toFixed(1)}`).join('') + `L${px(freq.value).toFixed(1)},${py(mass.value.r).toFixed(1)}`)
const ghost = strength.map((r, i) => `${i ? 'L' : 'M'}${px(i / 20).toFixed(1)},${py(r).toFixed(1)}`).join('')
const wavePath = signal.map((v, i) => `${i ? 'L' : 'M'}${(20 + i / (N - 1) * 720).toFixed(1)},${(36 - v * 18).toFixed(1)}`).join('')
const hit = computed(() => [3, 7].find(f => Math.abs(freq.value - f) < 0.12))
const reveal = ref(false)
</script>

<template>
  <figure ref="el" class="lab">
    <svg viewBox="0 0 760 72" role="img" aria-label="一秒钟的混合波形，由两个频率叠加而成"><path :d="wavePath" fill="none" stroke="var(--sc-blue)" stroke-width="2.5" /></svg>
    <p style="margin: 0 0 8px">上面是一秒钟的声音。里面藏着哪几个频率？把它<b>缠到圆上</b>找找看：时间决定转到哪个角度，波形的高低决定离圆心多远，负值落到反方向。</p>
    <div class="wind-views">
      <svg viewBox="0 0 340 340" role="img" :aria-label="`以每秒 ${freq.toFixed(2)} 圈缠绕，重心距圆心 ${mass.r.toFixed(2)}`">
        <line x1="10" :y1="CY" x2="330" :y2="CY" stroke="#fff" stroke-opacity=".14" /><line :x1="CX" y1="10" :x2="CX" y2="330" stroke="#fff" stroke-opacity=".14" />
        <path :d="loop" fill="none" stroke="var(--sc-blue)" stroke-width="1.6" stroke-opacity=".85" />
        <line :x1="CX" :y1="CY" :x2="CX + mass.x * R" :y2="CY - mass.y * R" stroke="var(--sc-orange)" stroke-width="4" />
        <circle :cx="CX + mass.x * R" :cy="CY - mass.y * R" :r="8 + mass.r * 10" fill="var(--sc-orange)" stroke="#fff" stroke-width="2" />
        <circle :cx="CX" :cy="CY" r="3" fill="#fff" />
        <text x="12" y="24">缠绕图 · 橙点是重心</text>
      </svg>
      <svg viewBox="380 0 380 340" role="img" aria-label="重心偏移随缠绕速度变化的曲线，在 3 和 7 处出现高峰">
        <text x="400" y="24">重心偏出多远</text>
        <line x1="400" y1="292" x2="745" y2="292" stroke="#fff" stroke-opacity=".3" />
        <g v-for="f in 11" :key="f"><line :x1="px(f - 1)" y1="292" :x2="px(f - 1)" y2="297" stroke="#fff" stroke-opacity=".3" /><text :x="px(f - 1)" y="314" text-anchor="middle">{{ f - 1 }}</text></g>
        <text x="745" y="334" text-anchor="end">缠绕速度（圈/秒）</text>
        <path v-if="reveal" :d="ghost" fill="none" stroke="#fff" stroke-opacity=".22" />
        <path :d="trace" fill="none" stroke="var(--sc-orange)" stroke-width="3" stroke-linejoin="round" />
        <line :x1="px(freq)" y1="40" :x2="px(freq)" y2="292" stroke="var(--sc-hero-accent)" stroke-dasharray="4 4" />
        <circle :cx="px(freq)" :cy="py(mass.r)" r="6" fill="var(--sc-orange)" stroke="#fff" stroke-width="2" />
      </svg>
    </div>
    <label><span>每秒缠 <output>{{ freq.toFixed(2) }}</output> 圈</span><input v-model.number="freq" type="range" min="0" max="10" step="0.05" @input="pause" /></label>
    <div class="lab-bar" style="margin: 8px 0 0">
      <button type="button" @click="playing = !playing">{{ playing ? '暂停扫描' : '自动扫描' }}</button>
      <button type="button" :aria-pressed="hit === 3" @click="jump(3)">跳到 3</button>
      <button type="button" :aria-pressed="hit === 5" @click="jump(5)">跳到 5</button>
      <button type="button" :aria-pressed="hit === 7" @click="jump(7)">跳到 7</button>
      <label class="lab-check"><input v-model="reveal" type="checkbox" />显示完整曲线</label>
    </div>
    <p aria-live="off"><template v-if="hit">对上了！图形<b>整体偏向一边</b>，重心被拽出 {{ mass.r.toFixed(2) }}，正好是 {{ hit }} Hz 那个波振幅的一半。</template><template v-else-if="mass.r > 0.2">靠近高峰了，图形仍明显偏向一边，重心距圆心 <b>{{ mass.r.toFixed(2) }}</b>。</template><template v-else>现在图形绕着圆心铺开，各个方向大致抵消。重心距圆心 <b>{{ mass.r.toFixed(2) }}</b>。</template></p>
  </figure>
</template>

<style scoped>
.wind-views { display: grid; grid-template-columns: minmax(0, 340fr) minmax(0, 380fr); gap: 12px; }
@media (max-width: 640px) { .wind-views { grid-template-columns: 1fr; } }
</style>
