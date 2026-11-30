<script setup>
import { computed, ref } from 'vue'
import { kvWork, KV_BYTES_PER_TOKEN } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const MAX = 12
const step = ref(1)
let clock = 0
const { el, playing } = useTicker(dt => { clock += dt; if (clock > (step.value === MAX ? 2.5 : 0.8)) { clock = 0; step.value = step.value % MAX + 1 } })
const work = computed(() => kvWork(step.value))
const tokens = ref(8000), users = ref(32)
const gib = computed(() => tokens.value * users.value * KV_BYTES_PER_TOKEN / 2 ** 30)
const move = d => { playing.value = false; step.value = Math.min(MAX, Math.max(1, step.value + d)) }
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" @click="move(-1)">上一步</button><button type="button" @click="move(1)">下一步</button><span>序列长度 <output>{{ step }}</output></span></div>
    <div class="two">
      <div v-for="mode in ['without', 'cached']" :key="mode">
        <p style="margin-top: 0">{{ mode === 'without' ? '不留缓存：每步全部重算' : '有 KV 缓存：只算新来的' }}</p>
        <div class="tri" role="img" :aria-label="`累计计算 ${work[mode]} 个位置`">
          <template v-for="row in MAX" :key="row"><i v-for="col in MAX" :key="col" :class="{ off: col > row || row > step, calc: col <= row && row <= step && (mode === 'without' || col === row), keep: mode === 'cached' && col < row && row <= step, now: row === step }"></i></template>
        </div>
        <p>累计计算 <b>{{ work[mode] }}</b> 个位置的 K、V</p>
      </div>
    </div>
    <p class="lab-note">每一行是一步，亮橙色格子表示这一步要算，绿色表示直接读取旧结果。序列越长，左边增长得越快。示意从空序列逐个增加；真实服务里提示词部分在 Prefill 阶段一次算完。缓存省掉的是重算 K、V，新 token 仍要读取全部旧缓存做注意力。</p>
    <hr />
    <p><b>代价：缓存要占显存。</b>以 Llama 3 8B（每个数 2 字节）为例，每个 token 每条序列约 {{ KV_BYTES_PER_TOKEN / 1024 }} KiB。</p>
    <div class="meter" style="--tone: var(--sc-orange)"><i :style="{ width: `${Math.min(100, gib / 80 * 100)}%` }"></i></div>
    <p><b>{{ gib.toFixed(1) }} GiB</b>（进度条满格为 80 GiB，仅作比较）</p>
    <label><span>每条长度 <output>{{ tokens }}</output></span><input v-model.number="tokens" type="range" min="500" max="32000" step="500" /></label>
    <label><span>同时 <output>{{ users }}</output> 条</span><input v-model.number="users" type="range" min="1" max="128" /></label>
  </figure>
</template>

<style scoped>
.tri { display: grid; grid-template-columns: repeat(12, 1fr); gap: 2px; max-width: 300px; }
.tri i { aspect-ratio: 1; border-radius: 3px; background: rgba(255, 255, 255, .07); transition: background .2s; }
.tri i.off { background: rgba(255, 255, 255, .03); }
.tri i.calc { background: color-mix(in srgb, var(--sc-orange) 55%, #17241f); }
.tri i.keep { background: color-mix(in srgb, var(--sc-green) 40%, #17241f); }
.tri i.calc.now { background: var(--sc-orange); box-shadow: 0 0 8px var(--sc-orange); }
hr { margin: 16px 0 8px; border: 0; border-top: 1px solid rgba(255, 255, 255, .14); }
</style>
