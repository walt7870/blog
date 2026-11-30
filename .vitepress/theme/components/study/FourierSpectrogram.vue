<script setup>
import { onMounted, ref, watch } from 'vue'
import { demoSound, frameSpectrum, SPEC_RATE } from './fourierModel.mjs'
import { useTicker } from './useTicker.mjs'
import './lab.css'

const sound = demoSound()
const HOP = 16, COLS = sound.length / HOP, W = 600, H = 200, TOP_HZ = 600
const size = ref(512)
const col = ref(0)
const canvas = ref(null)
const cache = {}
const columns = () => cache[size.value] ||= Array.from({ length: COLS }, (_, i) => frameSpectrum(sound, i * HOP, size.value))
let position = 0, hold = 0
const { el, playing } = useTicker(dt => {
  if (col.value >= COLS - 1) { hold += dt; if (hold > 2) { hold = 0; position = 0; col.value = 0 } return }
  position = Math.min(COLS - 1, position + dt * 34)
  col.value = Math.floor(position)
})
const scrub = () => { playing.value = false; position = col.value }

// 暗到亮：深绿 → 青 → 黄。
const color = v => {
  const t = Math.min(1, Math.sqrt(v / 0.8))
  return `rgb(${Math.round(t < .6 ? 12 + t * 60 : 48 + (t - .6) * 515)},${Math.round(24 + t * 230)},${Math.round(20 + (t < .6 ? t * 230 : 138 - (t - .6) * 200))})`
}
function draw() {
  const g = canvas.value?.getContext('2d')
  if (!g) return
  const data = columns()
  g.fillStyle = color(0); g.fillRect(0, 0, W, H)
  const bins = Math.floor(TOP_HZ * size.value / SPEC_RATE)
  const rowH = H / (bins + 1), colW = W / COLS
  for (let i = 0; i <= col.value; i++) for (let k = 0; k <= bins; k++) {
    if (data[i][k] < 0.01) continue
    g.fillStyle = color(data[i][k]); g.fillRect(i * colW, H - (k + 1) * rowH, colW + 0.6, rowH + 0.6)
  }
}
onMounted(() => {
  // 减少动态效果时直接给出完整图。
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { col.value = position = COLS - 1 }
  draw()
})
watch([col, size], draw)
// 波形按每个像素列画最大最小值。
const envelope = Array.from({ length: W }, (_, x) => {
  const part = sound.slice(Math.floor(x / W * sound.length), Math.floor((x + 1) / W * sound.length))
  const y = v => (30 - Math.max(-2, Math.min(2, v)) * 14).toFixed(1)
  return `M${x + .5},${y(Math.max(...part))}V${y(Math.min(...part))}`
}).join('')
const winWidth = () => size.value / sound.length * W
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar" role="group" aria-label="窗口长度与播放">
      <button type="button" :aria-pressed="size === 64" @click="size = 64">短窗 32 毫秒</button>
      <button type="button" :aria-pressed="size === 512" @click="size = 512">长窗 256 毫秒</button>
      <button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button>
    </div>
    <svg viewBox="0 0 600 60" role="img" aria-label="1.2 秒合成声音的波形，橙色方框是当前分析窗口">
      <path :d="envelope" stroke="var(--sc-blue)" stroke-width="1" />
      <rect :x="col * HOP / sound.length * W - winWidth() / 2" y="1" :width="winWidth()" height="58" rx="4" fill="rgba(255,154,99,.18)" stroke="var(--sc-orange)" stroke-width="2" />
    </svg>
    <div class="spec-arrow" aria-hidden="true">框里的声音做一次傅里叶变换，得到下面的一列 ↓</div>
    <div class="spec">
      <span class="spec-hz top">600 Hz</span><span class="spec-hz bottom">0</span>
      <canvas ref="canvas" :width="W" :height="H" role="img" aria-label="时频图：横轴时间，纵轴频率，越亮越强"></canvas>
      <i class="spec-cursor" :style="{ left: `${(col + 1) / COLS * 100}%` }" aria-hidden="true"></i>
    </div>
    <div class="spec-parts" aria-hidden="true"><span style="flex: 4">稳定的音</span><span style="flex: 3">越来越高</span><span style="flex: 5">两个很近的音 + 一声“咔嗒”</span></div>
    <label><span>时间 <output>{{ (col * HOP / SPEC_RATE).toFixed(2) }}</output> 秒</span><input v-model.number="col" type="range" min="0" :max="COLS - 1" @input="scrub" /></label>
    <p v-if="size === 512"><b>长窗：</b>右侧 300 和 340 Hz 分成两条清楚的细线；代价是瞬间的“咔嗒”被抹开，滑音也发虚。</p>
    <p v-else><b>短窗：</b>“咔嗒”变成一道利落的竖线；代价是右侧两个音糊成一条忽明忽暗的粗带。</p>
  </figure>
</template>

<style scoped>
.spec-arrow { margin: 6px 0; color: var(--sc-hero-accent); font-weight: 700; font-size: 13px; text-align: center; }
.spec { position: relative; }
.spec canvas { border-radius: 8px; }
.spec-cursor { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--sc-orange); }
.spec-hz { position: absolute; left: 6px; color: #fff; font-size: 12px; text-shadow: 0 0 4px #000; pointer-events: none; z-index: 1; }
.spec-hz.top { top: 4px; } .spec-hz.bottom { bottom: 4px; }
.spec-parts { display: flex; gap: 2px; margin: 4px 0 6px; }
.spec-parts span { min-width: 0; padding: 2px 4px; border-top: 2px solid rgba(255, 255, 255, .25); color: var(--sc-hero-muted); font-size: 12px; text-align: center; }
</style>
