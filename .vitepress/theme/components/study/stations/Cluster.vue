<script setup>
import { computed, ref } from 'vue'
import { decodeIntensity, roofline } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const PEAK = 200, BW = 2
const batch = ref(1), bytes = ref(2)
let clock = 0, dir = 1
const { el, playing } = useTicker(dt => {
  clock += dt
  if (clock < 0.06) return
  clock = 0
  if (batch.value >= 256) dir = -1; else if (batch.value <= 1) dir = 1
  batch.value = Math.min(256, Math.max(1, batch.value + dir * Math.max(1, Math.round(batch.value * 0.05))))
})
const I = computed(() => decodeIntensity(batch.value, bytes.value))
const got = computed(() => roofline(PEAK, BW, I.value))
const knee = PEAK / BW
// 双对数坐标：横轴 1..1000 次/字节，纵轴 1..400 TFLOP/s。
const px = v => 60 + Math.log10(v) / 3 * 620
const py = v => 250 - Math.log10(v) / Math.log10(400) * 220
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" :aria-pressed="bytes === 2" @click="bytes = 2">FP16 权重</button><button type="button" :aria-pressed="bytes === 1" @click="bytes = 1">INT8 权重</button></div>
    <svg class="wide" viewBox="0 0 700 300" role="img" :aria-label="`批大小 ${batch}，可达 ${got.toFixed(0)} TFLOP/s`">
      <line x1="60" y1="250" x2="680" y2="250" stroke="rgba(255,255,255,.3)" /><line x1="60" y1="250" x2="60" y2="20" stroke="rgba(255,255,255,.3)" />
      <path :d="`M${px(1)},${py(BW)} L${px(knee)},${py(PEAK)} L${px(1000)},${py(PEAK)}`" fill="none" stroke="var(--sc-blue)" stroke-width="4" />
      <text :x="px(5)" :y="py(45)">斜线：搬数据的上限</text><text :x="px(1000)" :y="py(PEAK) - 10" text-anchor="end">平顶：算力上限</text>
      <line :x1="px(I)" y1="250" :x2="px(I)" :y2="py(got)" stroke="var(--sc-orange)" stroke-dasharray="5 4" />
      <circle :cx="px(I)" :cy="py(got)" r="10" fill="var(--sc-orange)" stroke="#fff" stroke-width="2" />
      <text v-for="v in [1, 10, 100, 1000]" :key="v" :x="px(v)" y="274" :text-anchor="v === 1000 ? 'end' : 'middle'">{{ v }}</text>
      <text x="680" y="298" text-anchor="end">每搬 1 字节能做几次运算</text><text x="66" y="18">可达 TFLOP/s</text>
    </svg>
    <p>批大小 {{ batch }}：最多用上 <b>{{ got.toFixed(0) }} TFLOP/s</b>（峰值的 {{ Math.round(got / PEAK * 100) }}%），瓶颈是<b>{{ I < knee ? '搬权重' : '算力' }}</b>。</p>
    <label><span>批大小 <output>{{ batch }}</output></span><input v-model.number="batch" type="range" min="1" max="256" @input="playing = false" /></label>
    <p class="lab-note">假设一张峰值 200 TFLOP/s、带宽 2 TB/s 的卡；稠密模型每步把权重读一次，全批共用，每条序列做一次乘加。未计 KV 读取与通信。INT8 让同样字节装下两倍权重；能否提速还要看有没有对应算子，精度需要单独验证。</p>
  </figure>
</template>
