<script setup>
// 三方时序图。宽屏为三条泳道，窄屏改为带「发起方 → 接收方」标签的纵向步骤。数据在 flows.mjs。
import { computed } from 'vue'
import { flows } from './flows.mjs'

const props = defineProps({ name: { type: String, required: true } })
const flow = computed(() => flows[props.name])
</script>

<template>
  <figure class="flow">
    <div class="flow-head" aria-hidden="true"><span v-for="a in flow.actors" :key="a">{{ a }}</span></div>
    <ol>
      <li v-for="(s, i) in flow.steps" :key="i" :class="[s.to > s.from ? 'right' : 'left', 'span-' + Math.min(s.from, s.to) + Math.max(s.from, s.to)]">
        <div class="msg">
          <p class="who">{{ flow.actors[s.from] }} → {{ flow.actors[s.to] }}</p>
          <p class="text"><b>{{ i + 1 }}</b>{{ s.text }}</p>
          <p v-if="s.check" class="check">{{ s.check }}</p>
          <i aria-hidden="true" />
        </div>
      </li>
    </ol>
    <figcaption>{{ flow.caption }}</figcaption>
  </figure>
</template>

<style scoped>
.flow { margin: 20px 0; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 14px; background: var(--vp-c-bg-soft); }
.flow.flow p, .flow.flow ol, .flow.flow li { margin: 0; padding: 0; }
.flow ol { list-style: none; }
.flow-head { display: grid; grid-template-columns: repeat(3, 1fr); }
.flow-head span { justify-self: center; padding: 4px 14px; border-radius: 8px; background: var(--vp-c-brand-1); color: var(--vp-c-bg); font-size: 14px; font-weight: 700; }
.flow.flow ol { display: grid; padding-top: 6px;
  background: linear-gradient(var(--vp-c-divider), var(--vp-c-divider)) 16.66% 0 / 2px 100% no-repeat,
    linear-gradient(var(--vp-c-divider), var(--vp-c-divider)) 50% 0 / 2px 100% no-repeat,
    linear-gradient(var(--vp-c-divider), var(--vp-c-divider)) 83.33% 0 / 2px 100% no-repeat; }
.flow li { display: grid; grid-template-columns: repeat(6, 1fr); margin: 0; }
.msg { position: relative; padding: 8px 2px 12px; text-align: center; }
.span-01 .msg { grid-column: 2 / 4; }
.span-12 .msg { grid-column: 4 / 6; }
.span-02 .msg { grid-column: 2 / 6; }
.who { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.flow.flow .text, .flow.flow .check { position: relative; width: fit-content; max-width: calc(100% - 12px); margin-inline: auto; background: var(--vp-c-bg-soft); font-size: 13.5px; line-height: 1.55; }
.text { padding: 0 6px; }
.text b { margin-right: 6px; color: var(--vp-c-brand-1); font-family: var(--vp-font-family-mono); }
.flow.flow .check { margin-top: 2px; padding: 0 8px; border: 1px dashed var(--vp-c-brand-1); border-radius: 6px; font-size: 12.5px; }
.msg i { display: block; height: 2px; margin-top: 8px; background: var(--vp-c-brand-1); }
.msg i::after { content: ''; position: absolute; bottom: 8px; border-block: 5px solid transparent; }
.right i::after { right: 0; border-left: 8px solid var(--vp-c-brand-1); }
.left i::after { left: 0; border-right: 8px solid var(--vp-c-brand-1); }
.flow figcaption { margin-top: 10px; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }

@media (max-width: 640px) {
  .flow { padding: 12px; }
  .flow-head { display: none; }
  .flow ol { background: none; gap: 8px; }
  .flow li { display: block; }
  .msg { padding: 7px 12px; border: 1px solid var(--vp-c-divider); border-radius: 10px; background: var(--vp-c-bg); text-align: left; }
  .who { position: static; width: auto; height: auto; clip-path: none; color: var(--vp-c-brand-1); font-size: 12.5px; font-weight: 600; }
  .flow.flow .text, .flow.flow .check { max-width: 100%; margin-inline: 0; background: none; font-size: 14.5px; }
  .text { padding: 0; }
  .flow.flow .check { width: fit-content; font-size: 13px; }
  .who { line-height: 1.5; }
  .msg i { display: none; }
}
</style>
