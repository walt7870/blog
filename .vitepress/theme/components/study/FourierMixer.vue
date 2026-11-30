<script setup>
import { computed, reactive, ref } from 'vue'
import { amplitudes, lowpass, noise } from './fourierModel.mjs'
import './lab.css'

const N = 256, MAX = 40
const tones = reactive([
  { f: 2, a: 1, tone: 'var(--sc-green)', name: '低音' },
  { f: 5, a: 0.5, tone: 'var(--sc-blue)', name: '中音' },
  { f: 11, a: 0.25, tone: 'var(--sc-violet)', name: '高音' },
])
const hiss = ref(false)
const cut = ref(MAX)
const hissSamples = noise(N, 0.9)
const one = t => Array.from({ length: N }, (_, n) => t.a * Math.sin(2 * Math.PI * t.f * n / N))
const waves = computed(() => tones.map(one))
const mixed = computed(() => Array.from({ length: N }, (_, n) => waves.value.reduce((s, w) => s + w[n], 0) + (hiss.value ? hissSamples[n] : 0)))
const spectrum = computed(() => amplitudes(mixed.value, MAX))
const filtered = computed(() => cut.value < MAX ? lowpass(mixed.value, cut.value) : null)
const path = (w, width, mid, gain) => w.map((v, i) => `${i ? 'L' : 'M'}${(i / (N - 1) * width).toFixed(1)},${(mid - v * gain).toFixed(1)}`).join('')
const barX = k => 30 + k * 17.5
const preset = () => { hiss.value = true; cut.value = 13 }
</script>

<template>
  <figure class="lab">
    <div class="mix-tones">
      <div v-for="(t, i) in tones" :key="t.name" class="mix-tone" :style="{ '--tone': t.tone }">
        <strong>{{ t.name }}</strong>
        <svg class="mix-wave" viewBox="0 0 220 56" preserveAspectRatio="none" aria-hidden="true"><path :d="path(waves[i], 220, 28, 22)" fill="none" stroke="var(--tone)" stroke-width="2" vector-effect="non-scaling-stroke" /></svg>
        <label><span><output>{{ t.f }}</output> Hz</span><input v-model.number="t.f" type="range" min="1" max="20" :aria-label="`${t.name}频率`" /></label>
        <label><span>强度 <output>{{ t.a.toFixed(2) }}</output></span><input v-model.number="t.a" type="range" min="0" max="1" step="0.05" :aria-label="`${t.name}强度`" /></label>
      </div>
    </div>
    <div class="mix-arrow" aria-hidden="true">叠在一起 ↓</div>
    <svg viewBox="0 0 740 150" role="img" aria-label="三个波叠加后的波形；滤波时用亮绿色画出滤波结果">
      <path :d="path(mixed, 740, 75, 28)" fill="none" stroke="#fff" :stroke-opacity="filtered ? 0.3 : 0.85" stroke-width="2" />
      <path v-if="filtered" :d="path(filtered, 740, 75, 28)" fill="none" stroke="var(--sc-hero-accent)" stroke-width="3" />
    </svg>
    <div class="mix-arrow" aria-hidden="true">傅里叶变换 ↓</div>
    <p class="mix-axis">柱子位置是频率（Hz），高度是强度</p>
    <svg class="mix-spectrum" viewBox="0 0 756 196" role="img" aria-label="频谱柱状图，柱子位置是频率，高度是强度">
      <line x1="20" y1="160" x2="730" y2="160" stroke="#fff" stroke-opacity=".3" />
      <g v-for="(v, k) in spectrum" :key="k">
        <rect :x="barX(k) - 6" :y="160 - Math.min(v, 1.1) * 128" width="12" :height="Math.min(v, 1.1) * 128" rx="3" :fill="k > cut ? '#fff' : (tones.find(t => t.f === k && t.a > 0)?.tone || 'var(--sc-teal)')" :fill-opacity="k > cut ? 0.14 : 1" />
      </g>
      <text v-for="k in [0, 5, 10, 15, 20, 25, 30, 35, 40]" :key="k" :x="barX(k)" y="188" text-anchor="middle">{{ k }}</text>
      <line v-if="cut < MAX" :x1="barX(cut) + 9" y1="12" :x2="barX(cut) + 9" y2="160" stroke="var(--sc-orange)" stroke-width="2.5" stroke-dasharray="6 4" />
    </svg>
    <div class="lab-bar" style="margin: 8px 0 0">
      <label class="lab-check"><input v-model="hiss" type="checkbox" />加入噪声</label>
      <button type="button" @click="preset">演示：一键降噪</button>
      <button type="button" @click="hiss = false; cut = MAX">复位</button>
    </div>
    <label><span>只保留 <output>{{ cut < MAX ? `${cut} Hz 以下` : '全部频率' }}</output></span><input v-model.number="cut" type="range" min="0" :max="MAX" aria-label="低通截止频率" /></label>
    <p>先勾上噪声：波形变得毛糙，频谱上冒出一片矮柱子。再向左拖滑杆，<b>把橙线右边的柱子扔掉</b>，亮绿色就是变回来的波形。线内的噪声还在，所以它不会和原来一模一样。</p>
  </figure>
</template>

<style scoped>
.mix-tones { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.mix-tone { padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--tone) 38%, transparent); border-top: 3px solid var(--tone); border-radius: 12px; background: color-mix(in srgb, var(--tone) 10%, transparent); }
.mix-tone strong { color: var(--tone); }
.mix-tone label { grid-template-columns: 76px minmax(0, 1fr); }
.mix-arrow { margin: 8px 0 2px; color: var(--sc-hero-accent); font-weight: 700; text-align: center; }
.lab .mix-axis { margin: 0; font-size: 12px; text-align: right; }
@media (max-width: 640px) {
  .mix-tones { grid-template-columns: 1fr; gap: 6px; }
  .lab .mix-wave { height: 30px; }
  .mix-tone { padding: 6px 10px; }
  /* 画布缩到约四成，坐标字号按比例放大。 */
  .lab .mix-spectrum text { font-size: 26px; }
}
</style>
