<script setup>
import { computed, ref } from 'vue'
import { BLANK, ctcMerge, ctcCollapse, softmax } from '../stationModel.mjs'
import '../lab.css'

const ROWS = [BLANK, '今', '天', '好']
const PRESETS = { '今天好': [0, 1, 1, 0, 2, 2, 0, 0, 3, 3, 3, 0], '天天（中间有空白）': [0, 2, 2, 2, 0, 0, 2, 2, 0, 0, 0, 0], '天天（漏了空白）': [0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0] }
const path = ref([...PRESETS['今天好']])
const name = ref('今天好')
const raw = computed(() => path.value.map(i => ROWS[i]))
const merged = computed(() => ctcMerge(raw.value))
const text = computed(() => ctcCollapse(raw.value).join('') || '（空）')
const load = key => { name.value = key; path.value = [...PRESETS[key]] }
const set = (t, r) => { name.value = ''; path.value = path.value.map((v, i) => i === t ? r : v) }
const boost = ref(0)
const WORDS = ['公式', '攻势']
const probs = computed(() => softmax([2.2, 1.4 + boost.value]))
</script>

<template>
  <figure class="lab">
    <p style="margin-top: 0">声音被切成很多帧，模型给每一帧选一个符号（<b>{{ BLANK }}</b> 表示空白）。点格子改一改。</p>
    <div class="lab-bar" role="group" aria-label="示例"><button v-for="(v, key) in PRESETS" :key="key" type="button" :aria-pressed="name === key" @click="load(key)">{{ key }}</button></div>
    <div class="grid">
      <template v-for="(row, r) in ROWS" :key="row"><span>{{ row }}</span><button v-for="(v, t) in path" :key="t" type="button" :class="{ on: v === r, blank: r === 0 }" :aria-label="`第 ${t + 1} 帧选 ${row}`" :aria-pressed="v === r" @click="set(t, r)"></button></template>
    </div>
    <ol class="steps">
      <li><span>每帧结果</span><div class="chips"><span v-for="(s, i) in raw" :key="i" class="chip">{{ s }}</span></div></li>
      <li><span>① 合并相邻重复</span><div class="chips"><span v-for="(s, i) in merged" :key="i" class="chip">{{ s }}</span></div></li>
      <li><span>② 去掉空白</span><div class="chips"><b class="chip on" role="status">{{ text }}</b></div></li>
    </ol>
    <p>要连着写两个相同的字，中间必须隔一个空白，否则会被合并成一个。</p>
    <hr />
    <p><b>热词：</b>两个读音相同的候选，给业务里常用的那个加一点分。</p>
    <div class="rows"><div v-for="(w, i) in WORDS" :key="w" class="row"><span class="chip" :class="{ on: probs[i] >= 0.5 }">{{ w }}</span><div class="meter"><i :style="{ width: `${probs[i] * 100}%` }"></i></div><span>{{ Math.round(probs[i] * 100) }}%</span></div></div>
    <label><span>给“攻势”加分 <output>{{ boost.toFixed(1) }}</output></span><input v-model.number="boost" type="range" min="0" max="4" step="0.1" /></label>
    <p class="lab-note">分数是示意数据。加分过大时，本该是“公式”的地方也会被改成热词，需要用不含热词的录音检查误触发。CTC 是常见方法之一，另有 Transducer、注意力解码等；热词的做法也因解码器而不同。</p>
  </figure>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: 24px repeat(12, minmax(0, 1fr)); gap: 3px; align-items: center; }
.grid span { text-align: center; font-weight: 700; }
.lab .grid button { min-height: 30px; padding: 0; border-radius: 5px; border-color: rgba(255, 255, 255, .1); }
.lab .grid button.on { background: var(--sc-green); border-color: var(--sc-green); }
.lab .grid button.blank.on { background: var(--sc-hero-muted); border-color: var(--sc-hero-muted); }
.lab ol.steps { margin: 12px 0 0; padding: 0; list-style: none; }
.lab .steps li { display: grid; grid-template-columns: 108px minmax(0, 1fr); align-items: center; margin: 0; border-top: 1px solid rgba(255, 255, 255, .1); }
.lab .steps li > span { color: var(--sc-hero-muted); font-size: 13px; }
hr { margin: 16px 0 8px; border: 0; border-top: 1px solid rgba(255, 255, 255, .14); }
</style>
