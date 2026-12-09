<script setup>
import { computed, ref } from 'vue'
import '../../../../.vitepress/theme/components/study/lab.css'

const candidates = [
  { score: 9, text: '常规申请须提前五天', evidence: true },
  { score: 8, text: '年假办理入口在人事系统', evidence: false },
  { score: 6, text: '紧急住院可在当天申请', evidence: true },
  { score: 2, text: '年假余额可在月底查询', evidence: false },
]
const count = ref(1)
const evidenceCount = computed(() => candidates.slice(0, count.value).filter(item => item.evidence).length)
</script>

<template>
  <figure class="lab">
    <div class="lab-bar">
      <label for="selection-count">允许细看的位置数</label>
      <input id="selection-count" v-model.number="count" type="range" min="1" :max="candidates.length" />
      <output for="selection-count">{{ count }}</output>
    </div>
    <ol class="ranking">
      <li v-for="(item, i) in candidates" :key="item.text">
        <strong>{{ i < count ? '入选' : '跳过' }}</strong>
        <span>{{ item.text }}</span>
        <small>{{ item.score }} 分</small>
      </li>
    </ol>
    <figcaption aria-live="polite">缓存保留 4 处，本次细看 {{ count }} 处。判断所需证据已入选 {{ evidenceCount }} / 2 条。</figcaption>
  </figure>
</template>

<style scoped>
.ranking { list-style: none; padding: 0; }
.ranking li { display: grid; grid-template-columns: auto 1fr auto; gap: .75em; align-items: baseline; }
.ranking strong, .ranking small { white-space: nowrap; }
input { max-width: 100%; }
</style>
