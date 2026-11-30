<script setup>
import { computed, ref } from 'vue'
import { route, rng, patchTokens } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const TOKENS = ['今天', '天气', '很', '好', '适合', '散步']
const rand = rng(23)
// 每个 token 对 8 个专家的路由分数（示意）。
const SCORES = TOKENS.map(() => Array.from({ length: 8 }, () => rand() * 3))
const k = ref(2), index = ref(0)
let clock = 0
const { el, playing } = useTicker(dt => { clock += dt; if (clock > 1.3) { clock = 0; index.value = (index.value + 1) % TOKENS.length } })
const chosen = computed(() => route(SCORES[index.value], k.value))
const weightOf = e => chosen.value.find(c => c.expert === e)?.weight || 0
const ex = i => 44 + i * 87
const side = ref(224)
const grid = computed(() => side.value / 14)
</script>

<template>
  <figure ref="el" class="lab">
    <p style="margin-top: 0"><b>混合专家（MoE）：</b>每个 token 只请几位专家处理。</p>
    <div class="chips" role="group" aria-label="选择 token"><button v-for="(t, i) in TOKENS" :key="t" type="button" :aria-pressed="index === i" @click="playing = false; index = i">{{ t }}</button><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button></div>
    <svg class="wide" viewBox="0 0 700 190" role="img" :aria-label="`token ${TOKENS[index]} 交给专家 ${chosen.map(c => c.expert + 1).join('、')}`">
      <rect x="290" y="6" width="120" height="34" rx="9" fill="rgba(169,147,255,.22)" stroke="var(--sc-violet)" /><text x="350" y="29" text-anchor="middle" style="fill: #fff">路由器</text>
      <g v-for="e in 8" :key="e">
        <line v-if="weightOf(e - 1)" x1="350" y1="40" :x2="ex(e - 1)" y2="108" class="wire" stroke="var(--sc-violet)" :stroke-width="2 + weightOf(e - 1) * 8" />
        <rect :x="ex(e - 1) - 36" y="110" width="72" height="50" rx="9" :fill="weightOf(e - 1) ? 'var(--sc-violet)' : 'rgba(255,255,255,.06)'" stroke="rgba(255,255,255,.2)" />
        <text :x="ex(e - 1)" y="141" text-anchor="middle" :style="{ fill: weightOf(e - 1) ? '#07140f' : undefined }">专家 {{ e }}</text>
        <text v-if="weightOf(e - 1)" :x="ex(e - 1)" y="182" text-anchor="middle">{{ Math.round(weightOf(e - 1) * 100) }}%</text>
      </g>
    </svg>
    <label><span>每次启用 <output>{{ k }}</output> / 8 位</span><input v-model.number="k" type="range" min="1" max="8" /></label>
    <p>每个 token 在这一层只<b>计算</b> 8 个专家中的 {{ k }} 个，可下一个 token 可能找别的专家，所以全部权重仍要<b>随时可用</b>。单卡全部放显存时，省下的是计算量；也可以把专家分到多张卡，或部分放在内存里。每个 MoE 层各自挑选专家。</p>
    <hr />
    <p><b>多模态：</b>图片先切成小块。常见做法是让这些块经过视觉编码器和投影层，变成能和文字向量拼在一起的向量。</p>
    <div class="vision">
      <div class="patches" :style="{ '--n': grid }" aria-hidden="true"><i v-for="n in grid * grid" :key="n"></i></div>
      <span class="to" aria-hidden="true">→</span>
      <div><p style="margin: 0"><output>{{ patchTokens(side, 14) }}</output> 个图像块</p><p class="lab-note">{{ side }}×{{ side }} 像素，按 14×14 切块。有些模型之后还会合并相邻块，实际进入语言模型的数量更少。</p></div>
    </div>
    <label><span>图片边长 <output>{{ side }}</output></span><input v-model.number="side" type="range" min="112" max="448" step="112" /></label>
  </figure>
</template>

<style scoped>
.wire { stroke-dasharray: 7 6; animation: dash .8s linear infinite; }
@keyframes dash { to { stroke-dashoffset: -13; } }
hr { margin: 16px 0 8px; border: 0; border-top: 1px solid rgba(255, 255, 255, .14); }
.vision { display: flex; align-items: center; gap: 14px; margin: 10px 0; }
.patches { flex: none; display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 1px; width: 140px; height: 140px; padding: 1px; background: linear-gradient(160deg, #6ab7ff 0 45%, #ffd36a 45% 55%, #46a86b 55%); }
.patches i { box-shadow: 0 0 0 .5px rgba(7, 20, 15, .75); }
.to { color: var(--sc-hero-accent); font-size: 22px; }
</style>
