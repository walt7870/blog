<script setup>
import { computed, ref } from 'vue'
import { spoofRates } from '../stationModel.mjs'
import '../lab.css'

const threshold = ref(0.5)
const hard = ref(false)
const genuine = { mean: 2, sd: 1 }
const spoof = computed(() => ({ mean: hard.value ? 0.8 : -1, sd: 1 }))
const rates = computed(() => spoofRates(threshold.value, genuine, spoof.value))
const X = v => (v + 4) / 9 * 700
const Y = (v, d) => 150 - Math.exp(-((v - d.mean) ** 2) / (2 * d.sd * d.sd)) * 125
const curve = (d, from = -4, to = 5) => {
  const pts = Array.from({ length: 121 }, (_, i) => { const v = from + (to - from) * i / 120; return `${X(v).toFixed(1)},${Y(v, d).toFixed(1)}` })
  return `M${pts.join('L')}`
}
const area = (d, from, to) => `${curve(d, from, to)}L${X(to)},150L${X(from)},150Z`
// 两组分数标准差相同，两类错误相等的门限在两个均值正中间。
const eer = computed(() => spoofRates((genuine.mean + spoof.value.mean) / 2, genuine, spoof.value).far)
const pct = v => `${(v * 100).toFixed(1)}%`
</script>

<template>
  <figure class="lab">
    <p style="margin-top: 0">鉴伪模型给每段录音打一个“像不像真人”的分数。<b>门限画在哪里，决定犯哪种错。</b></p>
    <div class="lab-bar" role="group" aria-label="测试数据"><button type="button" :aria-pressed="!hard" @click="hard = false">见过的伪造方法</button><button type="button" :aria-pressed="hard" @click="hard = true">没见过的新方法</button></div>
    <svg class="wide" viewBox="0 0 700 190" role="img" :aria-label="`伪造被放行 ${pct(rates.far)}，真人被拒绝 ${pct(rates.frr)}`">
      <path :d="area(spoof, threshold, 5)" fill="var(--sc-pink)" fill-opacity=".5" /><path :d="area(genuine, -4, threshold)" fill="var(--sc-orange)" fill-opacity=".5" />
      <path :d="curve(spoof)" fill="none" stroke="var(--sc-pink)" stroke-width="3" /><path :d="curve(genuine)" fill="none" stroke="var(--sc-green)" stroke-width="3" />
      <line :x1="X(threshold)" y1="12" :x2="X(threshold)" y2="150" stroke="#fff" stroke-width="2.5" />
      <line x1="0" y1="150" x2="700" y2="150" stroke="rgba(255,255,255,.3)" />
      <text :x="X(spoof.mean)" y="18" text-anchor="middle" style="fill: var(--sc-pink)">伪造录音</text><text :x="X(genuine.mean) + 78" y="30" style="fill: var(--sc-green)">真人录音</text>
      <text x="4" y="176">← 判为伪造</text><text x="696" y="176" text-anchor="end">判为真人 →</text>
    </svg>
    <p role="status">伪造被放行 <b style="color: var(--sc-pink)">{{ pct(rates.far) }}</b>　真人被拒绝 <b style="color: var(--sc-orange)">{{ pct(rates.frr) }}</b></p>
    <label><span>判定门限 <output>{{ threshold.toFixed(2) }}</output></span><input v-model.number="threshold" type="range" min="-2" max="3" step="0.05" /></label>
    <p>两种错误此消彼长。让两者相等时的错误率叫等错误率（EER），当前这组数据是 <b>{{ pct(eer) }}</b>。换成没见过的伪造方法后，两堆分数重叠得更多：门限怎么调，两种错误都回不到原来的水平。</p>
    <p class="lab-note">两条曲线是假设的正态分布，错误率按曲线面积实时计算，不代表任何模型的实际水平。</p>
  </figure>
</template>
