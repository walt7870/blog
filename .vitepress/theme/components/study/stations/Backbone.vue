<script setup>
import { computed, ref } from 'vue'
import { softmax, rng } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

// 候选词和原始分数是示意数据；概率与抽取是实时计算的。按最后一个词查表，选了不同的词，下一步候选随之改变。
const START = [['很', 3.1], ['真', 2.2], ['不错', 1.6], ['预报', 0.7]]
const PAUSE = [['，', 3.0], ['。', 2.5], ['啊', 1.2], ['呢', 0.4]]
const END = [['。', 3.5], ['！', 2.0], ['～', 0.8], ['…', 0.3]]
const SAY = [['晴', 3.0], ['有雨', 2.2], ['多云', 1.8], ['很热', 1.0]]
const GO = [['出去走走', 3.0], ['去郊游', 1.8], ['待在家', 1.2], ['早点出发', 0.6]]
const NEXT = {
  很: [['好', 3.4], ['热', 2.0], ['冷', 1.7], ['舒服', 0.6]],
  真: [['好', 3.3], ['热', 2.1], ['冷', 1.5], ['舒服', 1.0]],
  不错: PAUSE, 好: PAUSE, 热: PAUSE, 冷: PAUSE, 舒服: PAUSE,
  预报: [['说', 3.2], ['显示', 2.0], ['提到', 1.0], ['写着', 0.5]],
  说: SAY, 显示: SAY, 提到: SAY, 写着: SAY,
  晴: PAUSE, 有雨: PAUSE, 多云: PAUSE, 很热: PAUSE,
  啊: [['，', 3.0], ['。', 2.6], ['！', 1.4], ['～', 0.3]],
  呢: [['，', 2.8], ['。', 2.6], ['！', 1.2], ['～', 0.5]],
  '，': [['我们', 3.2], ['大家', 2.0], ['周末', 1.6], ['下午', 0.9]],
  我们: GO, 大家: GO,
  周末: [['可以安排一下', 3.0], ['再看看', 1.8], ['有空了', 0.9], ['见', 0.5]],
  下午: [['可以安排一下', 3.0], ['再看看', 1.8], ['有空了', 0.9], ['见', 0.5]],
  出去走走: END, 去郊游: END, 待在家: END, 早点出发: END, 可以安排一下: END, 再看看: END, 有空了: END, 见: END,
}
const STOP = ['。', '！', '～', '…']
const MAX_NEW = 10
const STAGES = ['切成 token', '查成向量', '多层注意力 + 前馈', '给候选词打分', '选一个，接到末尾']
const stage = ref(0), made = ref([]), temperature = ref(1), sampling = ref(false)
let clock = 0, random = rng(5)
const options = computed(() => made.value.length ? NEXT[made.value.at(-1)] || END : START)
const probs = computed(() => softmax(options.value.map(o => o[1]), temperature.value))
const finished = computed(() => STOP.includes(made.value.at(-1)) || made.value.length >= MAX_NEW)
const pick = ref(-1)
function advance() {
  if (finished.value) { reset(); return }
  if (stage.value < STAGES.length - 1) stage.value++
  else { made.value = [...made.value, options.value[pick.value][0]]; stage.value = 0; pick.value = -1; return }
  if (stage.value === 4) {
    if (!sampling.value) pick.value = probs.value.indexOf(Math.max(...probs.value))
    else { let r = random(), i = 0; while (i < 3 && (r -= probs.value[i]) > 0) i++; pick.value = i }
  }
}
function reset() { made.value = []; stage.value = 0; pick.value = -1 }
const { el, playing } = useTicker(dt => { clock += dt; if (clock > (finished.value ? 3 : 0.9)) { clock = 0; advance() } })
const tokens = computed(() => ['今天', '天气', ...made.value])
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar">
      <button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button>
      <button type="button" @click="playing = false; advance()">单步</button>
      <button type="button" @click="reset">重来</button>
      <label class="lab-check"><input v-model="sampling" type="checkbox" />按概率抽取</label>
    </div>
    <div class="chips" aria-label="当前文字"><span v-for="(t, i) in tokens" :key="i" class="chip" :class="{ on: i >= 2 }">{{ t }}</span><span v-if="!finished" class="chip next">？</span></div>
    <ol class="stages"><li v-for="(s, i) in STAGES" :key="s" :class="{ on: i === stage && !finished }">{{ s }}</li></ol>
    <div class="layers" aria-hidden="true"><i v-for="n in 12" :key="n" :class="{ lit: stage === 2 }" :style="{ animationDelay: `${n * 60}ms` }"></i></div>
    <div v-if="!finished" class="rows" :style="{ opacity: stage >= 3 ? 1 : 0.2 }">
      <div v-for="(o, i) in options" :key="o[0]" class="row"><span class="chip" :class="{ on: pick === i }">{{ o[0] }}</span><div class="meter"><i :style="{ width: `${probs[i] * 100}%` }"></i></div><span>{{ (probs[i] * 100).toFixed(1) }}%</span></div>
    </div>
    <p v-else role="status"><b>生成结束。</b>一次只添一个 token，整句话是循环出来的。</p>
    <label><span>温度 <output>{{ temperature.toFixed(1) }}</output></span><input v-model.number="temperature" type="range" min="0.2" max="2.5" step="0.1" /></label>
    <p class="lab-note">候选词和打分是示意数据。为了简化，这里只按最后一个词查表；真实模型会根据前面的全部内容重新打分。温度越低，概率越集中在高分词上；越高，各词越接近。</p>
  </figure>
</template>

<style scoped>
.chip.next { border-style: dashed; color: var(--sc-hero-accent); }
.lab ol.stages { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 10px 0; padding: 0; list-style: none; }
.lab .stages li { margin: 0; padding: 8px 4px; border-bottom: 3px solid rgba(255, 255, 255, .15); color: var(--sc-hero-muted); font-size: 12.5px; text-align: center; transition: all .2s; }
.lab .stages li.on { border-color: var(--sc-hero-accent); color: var(--sc-hero-ink); font-weight: 700; }
.layers { display: grid; grid-template-columns: repeat(12, 1fr); gap: 4px; height: 30px; }
.layers i { border-radius: 4px; background: rgba(169, 147, 255, .18); }
.layers i.lit { animation: sweep .72s ease-in-out infinite; }
@keyframes sweep { 30% { background: var(--sc-violet); box-shadow: 0 0 12px var(--sc-violet); } }
@media (max-width: 640px) { .lab ol.stages { grid-template-columns: 1fr; gap: 2px; } .lab .stages li { padding: 3px; } }
</style>
