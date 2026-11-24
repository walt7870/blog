<script setup>
import { computed, ref } from 'vue'
import { format } from './math.mjs'
const residual = ref(-2)
const magnitude = computed(() => Math.abs(residual.value))
const side = computed(() => magnitude.value * 34)
const score = computed(() => residual.value ** 2 / 2)
</script>

<template>
  <section class="square-lab" aria-label="平方损失实验">
    <div class="stage">
      <svg viewBox="0 0 250 210" role="img" :aria-label="`残差 ${residual}，正方形边长 ${magnitude}，面积 ${format(residual ** 2)}，一半为 ${format(score)}`">
        <rect x="42" y="22" width="136" height="136" fill="none" stroke="var(--vp-c-divider)" />
        <rect x="42" :y="158-side" :width="side" :height="side" fill="#74b7aa" stroke="#287658" stroke-width="2" />
        <path v-if="side" :d="`M42 ${158-side} L${42+side} 158 L42 158 Z`" fill="#287658" opacity="0.42" />
        <text x="110" y="185" text-anchor="middle">边长 = |残差| = {{ magnitude }}</text>
      </svg>
      <div class="reading"><span>残差 {{ residual }}</span><strong>{{ magnitude }} × {{ magnitude }} = {{ format(residual ** 2) }}</strong><span>取一半：{{ format(residual ** 2) }} ÷ 2 = {{ format(score) }}</span></div>
    </div>
    <label>残差 <input v-model.number="residual" type="range" min="-4" max="4" step="1" /><output>{{ residual }}</output></label>
    <p>面积表示平方误差，较深的一半表示半平方损失；残差为负时，边长取其绝对值。</p>
  </section>
</template>

<style scoped>
.square-lab { margin: 24px 0; padding: 16px 0; border-block: 1px solid var(--vp-c-divider); }.stage { display: grid; grid-template-columns: minmax(0, 250px) minmax(0, 1fr); align-items: center; gap: 16px; } svg { display: block; width: 100%; fill: var(--vp-c-text-2); font: 14px var(--vp-font-family-base); }.reading { display: grid; gap: 10px; font-variant-numeric: tabular-nums; }.reading span, p { color: var(--vp-c-text-2); font-size: 14px; }.reading strong { font-size: 20px; }label { display: grid; grid-template-columns: auto 1fr 30px; gap: 16px; align-items: center; font-size: 14px; }input { width: 100%; min-height: 44px; accent-color: var(--vp-c-brand-1); }input:focus-visible { outline: 2px solid var(--vp-c-brand-1); }output { text-align: right; }p { margin: 8px 0 0; }@media(max-width:480px) { .stage { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }.reading strong { font-size: 17px; } }
</style>
