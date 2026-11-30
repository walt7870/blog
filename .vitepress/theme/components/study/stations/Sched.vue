<script setup>
import { computed, ref } from 'vue'
import { schedule } from '../../inferenceMath.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const LENGTHS = [12, 3, 5, 9, 4, 11, 2, 6]
const slots = ref(4), tick = ref(0)
let clock = 0
const plans = computed(() => [{ name: '整批等待：全批做完才换下一批', ...schedule(LENGTHS, slots.value, false) }, { name: '连续批处理：谁做完，空位立刻补上', ...schedule(LENGTHS, slots.value, true) }])
const longest = computed(() => Math.max(...plans.value.map(p => p.ticks)))
const { el, playing } = useTicker(dt => {
  clock += dt
  if (clock > (tick.value >= longest.value ? 2.5 : 0.28)) { clock = 0; tick.value = tick.value >= longest.value ? 0 : tick.value + 1 }
})
const COLORS = ['blue', 'green', 'orange', 'violet', 'pink', 'teal', 'blue', 'green']
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" @click="playing = false; tick = Math.min(longest, tick + 1)">单步</button><button type="button" @click="tick = 0">重来</button></div>
    <div v-for="p in plans" :key="p.name" class="plan">
      <p style="margin-top: 0">{{ p.name }}　用时 <b>{{ p.ticks }}</b> 轮，空位利用率 <b>{{ Math.round(p.work / (p.ticks * slots) * 100) }}%</b></p>
      <div class="gantt" role="img" :aria-label="`${p.name}，共 ${p.ticks} 轮`">
        <template v-for="(row, i) in p.rows" :key="i">
          <span>请求 {{ i + 1 }}</span>
          <div :style="{ '--n': longest }"><i v-for="t in row" :key="t" :data-tone="COLORS[i]" :class="{ done: t < tick }" :style="{ gridColumn: t + 1 }"></i><b :style="{ left: `${tick / longest * 100}%` }"></b></div>
        </template>
      </div>
    </div>
    <label><span>同时处理 <output>{{ slots }}</output> 条</span><input v-model.number="slots" type="range" min="2" max="6" @input="tick = 0" /></label>
    <p class="lab-note">假设请求同时到达、每轮每条各出 1 个 token、每轮耗时相同。真实引擎里每轮耗时会随批内容变化，还受显存限制。</p>
  </figure>
</template>

<style scoped>
.plan { margin-bottom: 12px; }
.gantt { display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 2px 8px; font-size: 11px; color: var(--sc-hero-muted); line-height: 14px; }
.gantt > div { position: relative; display: grid; grid-template-columns: repeat(var(--n), 1fr); grid-auto-rows: 14px; gap: 0 2px; }
.gantt i { grid-row: 1; border-radius: 2px; background: color-mix(in srgb, var(--tone) 22%, transparent); transition: background .2s; }
.gantt i.done { background: var(--tone); }
.gantt b { position: absolute; top: -1px; bottom: -1px; width: 2px; background: #fff; }
</style>
