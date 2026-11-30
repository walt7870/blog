<script setup>
import { computed, ref } from 'vue'
import { harmonics } from './fourierModel.mjs'
import { useTicker } from './useTicker.mjs'
import './lab.css'

const shape = ref('square')
const count = ref(1)
const angle = ref(0.9)
const { el, playing } = useTicker(dt => { angle.value += dt * 1.5 })
const COLORS = ['var(--sc-green)', 'var(--sc-blue)', 'var(--sc-orange)', 'var(--sc-violet)', 'var(--sc-pink)', 'var(--sc-teal)']
const S = 62, CX = 112, CY = 130, X0 = 262, W = 368
const parts = computed(() => harmonics(shape.value, count.value))
// 每个圆的圆心是上一个圆的指针末端。
const chain = computed(() => {
  let x = CX, y = CY
  return parts.value.map((h, i) => {
    const from = { x, y }
    x += S * h.a * Math.cos(h.k * angle.value)
    y -= S * h.a * Math.sin(h.k * angle.value)
    return { ...from, x2: x, y2: y, r: Math.abs(S * h.a), color: COLORS[i % COLORS.length] }
  })
})
const tip = computed(() => chain.value[chain.value.length - 1])
const wave = fn => Array.from({ length: 185 }, (_, i) => `${i ? 'L' : 'M'}${X0 + i * 2},${(CY - S * fn(angle.value - i / 184 * Math.PI * 4)).toFixed(1)}`).join('')
const sum = computed(() => wave(a => parts.value.reduce((s, h) => s + h.a * Math.sin(h.k * a), 0)))
const target = computed(() => wave(a => {
  if (shape.value === 'square') return Math.sign(Math.sin(a))
  return ((a / (2 * Math.PI) + 0.5) % 1 + 1) % 1 * 2 - 1
}))
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar" role="group" aria-label="目标形状与播放">
      <button type="button" :aria-pressed="shape === 'square'" @click="shape = 'square'">拼方波</button>
      <button type="button" :aria-pressed="shape === 'saw'" @click="shape = 'saw'">拼锯齿波</button>
      <button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button>
    </div>
    <svg viewBox="0 0 640 260" role="img" :aria-label="`${count} 个旋转的圆首尾相接，末端高度画出的曲线逐渐接近${shape === 'square' ? '方波' : '锯齿波'}`">
      <g v-for="(c, i) in chain" :key="i">
        <circle :cx="c.x" :cy="c.y" :r="c.r" fill="none" :stroke="c.color" stroke-opacity=".4" />
        <line :x1="c.x" :y1="c.y" :x2="c.x2" :y2="c.y2" :stroke="c.color" stroke-width="2.5" stroke-linecap="round" />
      </g>
      <line :x1="tip.x2" :y1="tip.y2" :x2="X0" :y2="tip.y2" stroke="#fff" stroke-opacity=".5" stroke-dasharray="3 4" />
      <path :d="target" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="5 5" />
      <path :d="sum" fill="none" stroke="var(--sc-hero-accent)" stroke-width="3" stroke-linejoin="round" />
      <circle :cx="tip.x2" :cy="tip.y2" r="5" fill="#fff" />
      <circle :cx="X0" :cy="tip.y2" r="5" fill="var(--sc-hero-accent)" />
    </svg>
    <label><span>圆的个数 <output>{{ count }}</output></span><input v-model.number="count" type="range" min="1" max="12" step="1" /></label>
    <p>虚线是想要的形状。每多一个<b>转得更快、个头更小</b>的圆，绿线就更贴近它一点。</p>
  </figure>
</template>
