<script setup>
import { computed, ref } from 'vue'
import { turnPlan, transferMs } from '../stationModel.mjs'
import '../lab.css'

const REPLY = 800, QUESTION = 200, PREFILL_PER_S = 5000
const history = ref(8000), bandwidth = ref(25)
const bidirectional = ref(false), evicted = ref(false), expired = ref(false)
const plan = computed(() => turnPlan({ oldPrompt: history.value, reply: REPLY, question: QUESTION, bidirectional: bidirectional.value, evicted: evicted.value, expired: expired.value }))
const total = computed(() => history.value + REPLY + QUESTION)
const computeMs = computed(() => plan.value.computed / PREFILL_PER_S * 1000)
const pullMs = computed(() => transferMs(plan.value.pulled, bandwidth.value))
const parts = computed(() => [
  { key: 'local', label: 'P 上还留着', tokens: plan.value.local },
  { key: 'pulled', label: '从 D 拉回', tokens: plan.value.pulled },
  { key: 'computed', label: '重新计算', tokens: plan.value.computed },
])
</script>

<template>
  <figure class="lab">
    <div class="lab-bar" role="group" aria-label="传输方式">
      <button type="button" :aria-pressed="!bidirectional" @click="bidirectional = false">只传 P → D</button>
      <button type="button" :aria-pressed="bidirectional" @click="bidirectional = true">允许 D → P 回传</button>
    </div>
    <div class="lab-bar">
      <label class="lab-check"><input v-model="evicted" type="checkbox" />P 上的旧缓存已被淘汰</label>
      <label class="lab-check"><input v-model="expired" type="checkbox" />隔得太久，D 已释放缓存</label>
    </div>
    <p>第二轮的提示词共 <b>{{ total }}</b> token，P 机器要凑齐它们的缓存：</p>
    <div class="strip" role="img" :aria-label="parts.map(p => `${p.label} ${p.tokens} token`).join('，')">
      <i v-for="p in parts" :key="p.key" :class="p.key" :style="{ width: `${p.tokens / total * 100}%` }"></i>
    </div>
    <div class="chips"><span v-for="p in parts" :key="p.key" class="chip key" :class="p.key">{{ p.label }} {{ p.tokens }}</span></div>
    <p role="status">重新计算约 <b>{{ computeMs.toFixed(0) }} ms</b>，回传约 <b>{{ pullMs.toFixed(0) }} ms</b>，合计 <b>{{ (computeMs + pullMs).toFixed(0) }} ms</b>。</p>
    <label><span>上一轮提示词 <output>{{ history }}</output></span><input v-model.number="history" type="range" min="1000" max="24000" step="1000" /></label>
    <label><span>链路 <output>{{ bandwidth }}</output> GB/s</span><input v-model.number="bandwidth" type="range" min="1" max="50" /></label>
    <p class="lab-note">假设上一轮回答 {{ REPLY }} token、新问题 {{ QUESTION }} token，P 每秒读 {{ PREFILL_PER_S }} token，缓存每个 token 约 128 KiB。按先回传、后计算相加，未计排队和建连。</p>
  </figure>
</template>

<style scoped>
.strip { display: flex; height: 34px; margin: 10px 0 4px; overflow: hidden; border-radius: 8px; background: rgba(255, 255, 255, .08); }
.strip i { transition: width .3s; }
.local { --tone: var(--sc-green); }
.pulled { --tone: var(--sc-orange); }
.computed { --tone: var(--sc-blue); }
.strip i { background: var(--tone); }
.lab .chip.key { border-color: var(--tone); box-shadow: inset 4px 0 0 var(--tone); padding-left: 12px; }
</style>
