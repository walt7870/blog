<script setup>
import { computed, ref } from 'vue'
import { evaluate, format, update } from './math.mjs'
const lr = ref(0.1), done = ref(false)
const sample = [{ x: 2, y: 4 }]
const gradient = evaluate(1, 0, sample).dw
const outcome = computed(() => update(1, 0, lr.value, sample))
const next = computed(() => outcome.value.w)
// This example holds b at zero; calculate loss using the new w and the fixed b.
const loss = computed(() => evaluate(next.value, 0, sample).loss)
const px = w => 38 + w * 78
const py = l => 215 - l * 9
const curve = Array.from({ length: 105 }, (_, i) => { const w = i * 0.05; return `${px(w)},${py(2 * (w - 2) ** 2)}` }).join(' ')
function change() { done.value = false }
</script>

<template>
  <section class="single-step" aria-label="单参数更新实验">
    <svg viewBox="0 0 490 260" role="img" :aria-label="done ? `从参数1更新到${format(next)}，损失从2变为${format(loss)}` : '起点参数1，损失2，最低点参数2'">
      <path d="M38 20V215H450" fill="none" stroke="var(--vp-c-text-3)" />
      <polyline :points="curve" fill="none" stroke="#287658" stroke-width="3" />
      <circle :cx="px(1)" :cy="py(2)" r="5" fill="#2b78aa" />
      <text :x="px(1)" :y="py(2)-12" text-anchor="middle">起点 (1, 2)</text>
      <circle :cx="px(2)" :cy="py(0)" r="4" fill="#c48118" />
      <text :x="px(2)" y="240" text-anchor="middle">最低点 w=2</text>
      <g v-if="done"><line :x1="px(1)" :y1="py(2)" :x2="px(next)" :y2="py(loss)" stroke="#bd4d55" stroke-width="2" stroke-dasharray="5 4" /><circle :cx="px(next)" :cy="py(loss)" r="6" fill="#bd4d55" /><text :x="px(next)" :y="py(loss)-12" text-anchor="middle">{{ format(loss) }}</text></g>
      <text x="12" y="20">损失</text><text x="450" y="240" text-anchor="end">参数 w</text>
    </svg>
    <div class="controls"><label>学习率 <select v-model.number="lr" @change="change"><option :value="0.1">0.1</option><option :value="1">1</option></select></label><button type="button" @click="done = true">执行一次更新</button><button type="button" @click="done = false">回到起点</button></div>
    <p v-if="done" class="result">1 − {{ format(lr) }} × (−4) = <strong>{{ format(next) }}</strong>；重新计算损失：2 → <strong>{{ format(loss) }}</strong>。{{ loss > 2 ? '这一步走过了最低点，损失上升。' : '这一步损失下降。' }}</p>
    <p v-else class="result">从 w=1、损失为2的位置出发，当前梯度为 −4。</p>
  </section>
</template>

<style scoped>
.single-step { margin: 24px 0; padding: 16px 0; border-block: 1px solid var(--vp-c-divider); }svg { display: block; width: 100%; max-width: 580px; fill: var(--vp-c-text-2); font: 14px var(--vp-font-family-base); }.controls { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }label { display: flex; align-items: center; gap: 8px; }select, button { min-height: 44px; padding: 0 12px; border: 1px solid var(--vp-c-divider); border-radius: 4px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); cursor: pointer; }button:focus-visible, select:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }.result { min-height: 3em; margin: 14px 0 0; font-size: 14px; color: var(--vp-c-text-2); }.result strong { color: var(--vp-c-text-1); }
</style>
