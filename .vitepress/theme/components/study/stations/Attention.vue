<script setup>
import { computed, ref } from 'vue'
import { attention } from '../stationModel.mjs'
import '../lab.css'

const WORDS = ['小猫', '追着', '毛线球', '因为', '它', '很', '好奇']
// 教学向量，4 个维度大致代表：动物、物体、动作、性状。真实模型里的向量由训练得到。
const KEYS = [[3, 0, 0, 0], [0, 0, 3, 0], [0, 3, 0, 0], [0, 0, 1, 1], [1, 1, 0, 0], [0, 0, 0, 1.5], [0, 0, 0, 3]]
const QUERIES = [[1.5, 0, 1, 0], [2, 1.5, 0, 0], [0, 1, 2, 0], [0, 0, 2, 0.5], [3, 1, 0, 0], [0, 0, 0, 2.5], [2.5, 0, 0, 1.5]]
const current = ref(4), causal = ref(true), scale = ref(true)
const weights = computed(() => attention(QUERIES, KEYS, { causal: causal.value, scale: scale.value }))
const row = computed(() => weights.value[current.value])
// 最大余数法取整，保证一行显示值加起来正好 100。
const percents = computed(() => {
  const floor = row.value.map(w => Math.floor(w * 100))
  const left = 100 - floor.reduce((a, b) => a + b, 0)
  row.value.map((w, i) => [w * 100 - floor[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => floor[i]++)
  return floor
})
const x = i => 50 + i * 100
const arc = j => `M${x(current.value)},150 C${x(current.value)},${150 - 30 - Math.abs(current.value - j) * 20} ${x(j)},${150 - 30 - Math.abs(current.value - j) * 20} ${x(j)},150`
const top = computed(() => WORDS[row.value.indexOf(Math.max(...row.value))])
</script>

<template>
  <figure class="lab">
    <p style="margin-top: 0">点一个词，看它把注意力分给了谁。线越粗，分得越多。</p>
    <svg class="wide" viewBox="0 0 700 186" role="img" :aria-label="`${WORDS[current]} 最关注 ${top}`">
      <path v-for="(w, j) in row" v-show="j !== current && w > 0.005" :key="j" :d="arc(j)" fill="none" stroke="var(--sc-violet)" :stroke-width="1 + w * 20" :stroke-opacity=".25 + w * .75" class="arc" />
      <text v-for="(w, j) in row" :key="'p' + j" :x="x(j)" y="180" text-anchor="middle">{{ causal && j > current ? '看不到' : `${percents[j]}%` }}</text>
    </svg>
    <div class="words" role="group" aria-label="选择当前词"><button v-for="(word, i) in WORDS" :key="word" type="button" :aria-pressed="current === i" @click="current = i">{{ word }}</button></div>
    <p>整张注意力表：每一行是一个词的分配方案，一行加起来等于 100%。</p>
    <div class="heat" role="img" aria-label="注意力权重热力图">
      <template v-for="(r, i) in weights" :key="i"><span :class="{ on: i === current }">{{ WORDS[i] }}</span><i v-for="(w, j) in r" :key="j" :class="{ masked: causal && j > i, on: i === current }" :style="{ '--w': w }"></i></template>
    </div>
    <div class="lab-bar" style="margin: 10px 0 0">
      <label class="lab-check"><input v-model="causal" type="checkbox" />只能看前面（因果掩码）</label>
      <label class="lab-check"><input v-model="scale" type="checkbox" />分数除以 √d</label>
    </div>
    <p class="lab-note">词向量是手工设置的教学数据，权重按 softmax(Q·K/√d) 实时计算。取消除以 √d，分配会明显更偏向最高分。</p>
  </figure>
</template>

<style scoped>
.arc { transition: stroke-width .3s, d .3s; }
.words { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.lab .words button { padding: 4px 0; font-size: 13px; }
.heat { display: grid; grid-template-columns: 56px repeat(7, minmax(0, 36px)); justify-content: center; gap: 3px; margin-top: 8px; }
.heat span { font-size: 12px; color: var(--sc-hero-muted); text-align: right; align-self: center; }
.heat span.on { color: var(--sc-hero-accent); font-weight: 700; }
.heat i { aspect-ratio: 1; border-radius: 4px; background: color-mix(in srgb, var(--sc-violet) calc(var(--w) * 100%), #17241f); transition: background .3s; }
.heat i.on { box-shadow: 0 0 0 1px var(--sc-hero-accent); }
.heat i.masked { background: repeating-linear-gradient(45deg, #0f1a16 0 4px, #1c2a25 4px 8px); }
</style>
