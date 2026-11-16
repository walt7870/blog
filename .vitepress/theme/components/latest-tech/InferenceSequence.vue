<script setup>
import { computed, ref } from 'vue'
import { ArrowRight, RotateCcw } from '@lucide/vue'
const length = ref('short')
const step = ref(0)
const inputs = computed(() => length.value === 'short' ? ['问题', '文章'] : ['问题', '文章 1', '文章 2', '文章 3'])
const descriptions = [
  { title: '准备输入', detail: '把问题和文章交给模型；处理输入前还没有生成回答。' },
  { title: '处理输入 · Prefill', detail: '模型处理已有输入，为接下来的生成准备注意力所需的中间状态。' },
  { title: '生成第一个片段', detail: '处理输入后得到第一个输出；缓存此时保留已处理输入的状态。' },
  { title: '继续生成 · Decode', detail: '模型处理第一个输出，把它的状态加入缓存，再预测下一个片段。' },
]
const stages = ['输入', '处理输入', '第一个输出', '继续生成']
const current = computed(() => descriptions[step.value])
function setLength(value) { length.value = value; step.value = 0 }
</script>

<template>
  <section class="sequence" aria-label="一次请求的生成过程">
    <div class="header"><strong>请求：整理文章要点</strong><span>过程示意</span></div>
    <div class="length" role="group" aria-label="输入长度"><button v-for="item in [{ id: 'short', name: '较短输入' }, { id: 'long', name: '较长输入' }]" :key="item.id" type="button" :aria-pressed="length === item.id" @click="setLength(item.id)">{{ item.name }}</button></div>
    <div class="stages" role="group" aria-label="生成过程步骤"><button v-for="(stage, index) in stages" :key="stage" type="button" :aria-pressed="step === index" @click="step = index">{{ stage }}</button></div>
    <div class="state" aria-live="polite"><span>第 {{ step + 1 }} / 4 步</span><strong>{{ current.title }}</strong><p>{{ current.detail }}</p></div>
    <div class="strips"><div><span>输入</span><div class="blocks"><i v-for="part in inputs" :key="part" class="input-block">{{ part }}</i></div></div><div><span>已生成</span><div class="blocks"><i v-for="n in Math.max(0, step - 1)" :key="n" class="output-block">要点 {{ n }}</i><em v-if="step < 2">尚无</em></div></div><div><span>缓存</span><div class="blocks"><template v-if="step >= 1"><i v-for="part in inputs" :key="'input-' + part" class="cache-block">{{ part }}的状态</i><i v-for="n in Math.max(0, step - 2)" :key="'output-' + n" class="cache-new">要点 {{ n }} 的状态</i></template><em v-else>尚无</em></div></div></div>
    <p class="note">图中按内容分组以便观察，不是真实 token 数量；缓存保存计算状态，不是原文。</p>
    <div class="actions"><button type="button" :disabled="step === 3" @click="step++">下一步 <ArrowRight :size="16" /></button><button type="button" aria-label="重新演示" title="重新演示" @click="step = 0"><RotateCcw :size="17" /></button></div>
  </section>
</template>

<style scoped>
.sequence { margin: 24px 0; padding: 20px 0; border-block: 1px solid var(--vp-c-divider); }.header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; }.header span, .state span { font-size: 13px; color: var(--vp-c-text-2); }.length { display: flex; gap: 0; margin: 14px 0; }.length button, .actions button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 14px; color: var(--vp-c-text-1); border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); cursor: pointer; }.length button[aria-pressed="true"] { background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); font-weight: 600; }.length button + button { border-left: 0; }.stages { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }.stages button { min-height: 44px; padding: 8px 4px; text-align: center; font-size: 13px; color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); border-bottom: 3px solid transparent; cursor: pointer; }.stages button[aria-pressed="true"] { color: var(--vp-c-text-1); border-bottom-color: var(--vp-c-brand-1); font-weight: 600; }.stages button:hover { background: var(--vp-c-brand-soft); }.state { min-height: 115px; padding: 15px 0 8px; }.state strong { display: block; margin: 3px 0; }.state p, .note { color: var(--vp-c-text-2); font-size: 14px; line-height: 1.65; margin: 0; }.strips { display: grid; gap: 8px; }.strips > div { display: flex; align-items: flex-start; gap: 12px; font-size: 14px; }.strips > div > span { width: 48px; flex: none; padding-top: 4px; }.blocks { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-height: 28px; }.blocks i { padding: 3px 7px; display: block; border-radius: 2px; font-size: 12px; font-style: normal; color: #19373e; }.input-block { background: #bddbe7; }.output-block { background: #b4e2d2; }.cache-block { background: #dbd0e7; }.cache-new { background: #f0d2ac; }.blocks em { color: var(--vp-c-text-2); font-style: normal; font-size: 13px; }.note { margin-top: 12px; }.actions { display: flex; gap: 8px; margin-top: 14px; }.actions button:disabled { cursor: default; opacity: .55; }button:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
</style>
