<script setup>
import { computed, ref } from 'vue'
import { WINDOWS, OVERLAPS, clusterWindows, clusterReport } from '../speakerClusterModel.mjs'
import '../lab.css'

const COLORS = ['var(--sc-green)', 'var(--sc-blue)', 'var(--sc-orange)', 'var(--sc-violet)', 'var(--sc-pink)', 'var(--sc-teal)']
const threshold = ref(6), overlap = ref(false)
const points = computed(() => overlap.value ? [...WINDOWS, ...OVERLAPS] : WINDOWS)
const labels = computed(() => clusterWindows(points.value, threshold.value))
const report = computed(() => clusterReport(points.value, labels.value))
const verdict = computed(() => {
  const { split, mixed } = report.value
  const parts = []
  if (split.length) parts.push(`${split.join('、')}被拆成了几个人`)
  if (mixed.length) parts.push(mixed.map(g => `${g.join('、')}被当成一个人`).join('；'))
  if (!parts.length) parts.push('甲、乙、丙没有混在一起，也没有被拆开')
  if (overlap.value) {
    const mine = new Set(labels.value.slice(WINDOWS.length))
    const joined = [...new Set(WINDOWS.filter((p, i) => mine.has(labels.value[i])).map(p => p.who))]
    parts.push(joined.length ? `重叠窗被算到${joined.join('、')}头上` : '重叠窗单独成类，多出不存在的人')
  }
  return parts.join('；')
})
const X = v => v * 3.4, Y = v => v * 3.4
const color = i => COLORS[labels.value[i] % COLORS.length]
</script>

<template>
  <figure class="lab">
    <p style="margin-top: 0">每个记号是一个短窗的声纹向量。形状是真实情况：圆为甲，方为乙，三角为丙，菱形为两人重叠。旁边的数字和颜色是聚类给出的编号。</p>
    <div class="lab-bar"><label class="lab-check"><input v-model="overlap" type="checkbox" />加入两人同时说话的短窗</label></div>
    <svg viewBox="0 0 340 300" class="plot" role="img" :aria-label="`聚类得到 ${report.count} 类，${verdict}`">
      <rect x="1" y="1" width="338" height="298" rx="12" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,.14)" />
      <g v-for="(p, i) in points" :key="i" :style="{ fill: color(i) }">
        <circle v-if="p.who === '甲'" :cx="X(p.x)" :cy="Y(p.y)" r="6" />
        <rect v-else-if="p.who === '乙'" :x="X(p.x) - 5.5" :y="Y(p.y) - 5.5" width="11" height="11" />
        <path v-else-if="p.who === '丙'" :d="`M${X(p.x)} ${Y(p.y) - 7}l7 12h-14z`" />
        <path v-else :d="`M${X(p.x)} ${Y(p.y) - 8}l7 8l-7 8l-7-8z`" stroke="#fff" stroke-width="1.5" />
        <text :x="X(p.x) + 8" :y="Y(p.y) - 4">{{ labels[i] + 1 }}</text>
      </g>
    </svg>
    <p role="status">分成 <b>{{ report.count }}</b> 类（实际 3 人）：{{ verdict }}。</p>
    <label><span>合并门限 <output>{{ threshold }}</output></span><input v-model.number="threshold" type="range" min="3" max="70" /></label>
    <p class="lab-note">坐标是手工设置的二维示意数据，算法是“反复合并平均距离最近的两类，直到最近距离超过门限”，距离用平面距离。真实系统在上百维向量上通常用余弦相似度，门限数值要用自己的录音标定。颜色超过 6 类后会重复，以数字为准。</p>
  </figure>
</template>

<style scoped>
.lab svg.plot { max-width: 520px; margin: 8px auto 0; }
</style>
