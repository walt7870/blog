<script setup>
import { computed, ref } from 'vue'
import { pagingFrames } from '../pagingModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const SLOTS = 32
const size = ref(4), index = ref(0)
const frames = computed(() => pagingFrames(size.value, SLOTS))
const frame = computed(() => frames.value[index.value])
const last = computed(() => frames.value.length - 1)
let clock = 0
const { el, playing } = useTicker(dt => {
  clock += dt
  if (clock < 2.8) return
  clock = 0
  if (index.value < last.value) index.value++
  else playing.value = false
})
const TONE = { A: 'blue', B: 'green', C: 'orange' }
const list = ids => ids.map(i => `P${i}`).join('、')
const event = computed(() => {
  const { step, taken, released } = frame.value
  if (!step) return '缓存是空的，所有物理块都在空闲列表里。'
  if (step.type === 'finish') return `${step.id} 生成结束，归还 ${list(released)}。`
  const what = step.type === 'arrive' ? `${step.id} 到达，写入 ${step.tokens} 个输入 token` : `${step.id} 又写入 ${step.tokens} 个新 token`
  return taken.length ? `${what}，取走 ${list(taken)}。` : `${what}，最后一块还有空位，不用取新块。`
})
function go(i) { playing.value = false; index.value = i }
function toggle() {
  if (!playing.value && index.value === last.value) index.value = 0
  clock = 0
  playing.value = !playing.value
}
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar">
      <button type="button" @click="toggle">{{ playing ? '暂停' : '播放' }}</button>
      <button type="button" :disabled="index === 0" @click="go(index - 1)">上一步</button>
      <button type="button" :disabled="index === last" @click="go(index + 1)">下一步</button>
      <span>第 <output>{{ index }}</output> / {{ last }} 步</span>
    </div>
    <div class="lab-bar" role="group" aria-label="每块装几个 token">
      <span>每块装</span>
      <button v-for="n in [2, 4, 8]" :key="n" type="button" :aria-pressed="size === n" @click="size = n">{{ n }} 个 token</button>
    </div>
    <p role="status" class="event">{{ event }}</p>

    <p class="head">块表：逻辑块 → 物理块</p>
    <div v-for="r in frame.requests" :key="r.id" class="table" :data-tone="TONE[r.id]">
      <b>{{ r.id }} · {{ r.tokens }} token</b>
      <div class="chips"><span v-for="(phys, logical) in r.table" :key="logical" class="chip job" :class="{ fresh: frame.taken.includes(phys) }">{{ logical }} → P{{ phys }}</span></div>
    </div>
    <p v-if="!frame.requests.length">还没有请求。</p>

    <p class="head">物理缓存：{{ SLOTS }} 个槽位，分成 {{ frame.blocks.length }} 块</p>
    <ol class="pool">
      <li v-for="(b, phys) in frame.blocks" :key="phys" :data-tone="b ? TONE[b.id] : undefined" :class="{ used: b, fresh: frame.taken.includes(phys), freed: frame.released.includes(phys) }">
        <span>P{{ phys }}</span>
        <div class="cells" :style="{ '--n': size }" aria-hidden="true"><i v-for="n in size" :key="n" :class="{ on: b && n <= b.filled }"></i></div>
        <em>{{ b ? `${b.id} 的逻辑块 ${b.logical}` : frame.released.includes(phys) ? '刚归还' : '空闲' }}</em>
      </li>
    </ol>
    <p>已取走 <output>{{ frame.reserved }}</output> 个槽位，存着 <output>{{ frame.stored }}</output> 个 token，块内空位 <output>{{ frame.unused }}</output> 个。</p>
    <p v-if="frame.lastWrite">最后写入：{{ frame.lastWrite.id }} 的第 {{ frame.lastWrite.position }} 号 token（从 0 数）在逻辑块 {{ frame.lastWrite.logical }} 偏移 {{ frame.lastWrite.offset }}，槽位 = {{ frame.lastWrite.phys }} × {{ size }} + {{ frame.lastWrite.offset }} = <output>{{ frame.lastWrite.slot }}</output>。</p>
    <p class="lab-note">示意数据：缓存很小，请求只有几个 token；每次取编号最小的空闲块，真实引擎的取块顺序由它的空闲队列决定。这里没有画前缀共享和抢占。</p>
  </figure>
</template>

<style scoped>
.lab .head { color: var(--sc-hero-ink); font-weight: 700; }
.lab .event { min-height: 48px; color: var(--sc-hero-ink); }
.lab button:disabled { opacity: .4; cursor: default; }
.table { display: grid; grid-template-columns: 92px minmax(0, 1fr); align-items: center; gap: 8px; }
.table b { font-size: 13px; }
.lab .table .chips { margin: 4px 0; }
.lab .chip.job { border-color: var(--tone); background: color-mix(in srgb, var(--tone) 26%, transparent); }
.lab .chip.job.fresh { outline: 2px solid var(--sc-hero-accent); outline-offset: 1px; }
.vp-doc .lab .pool, .lab .pool { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 6px; margin: 8px 0; padding: 0; list-style: none; }
.vp-doc .lab .pool li, .pool li { display: grid; gap: 4px; margin: 0; padding: 6px; border: 1px dashed rgba(255, 255, 255, .25); border-radius: 8px; }
.pool li.used { border: 1px solid var(--tone); }
.pool li.fresh { outline: 2px solid var(--sc-hero-accent); }
.pool li.freed { border-color: var(--sc-hero-accent); }
.pool span { font: 700 13px var(--vp-font-family-mono); }
.pool em { color: var(--sc-hero-muted); font-size: 12px; font-style: normal; }
.cells { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 2px; height: 18px; }
.cells i { border-radius: 2px; background: rgba(255, 255, 255, .1); transition: background .25s; }
.cells i.on { background: var(--tone); }
@media (max-width: 640px) { .vp-doc .lab .pool, .lab .pool { grid-template-columns: repeat(2, minmax(0, 1fr)); } .table { grid-template-columns: 1fr; gap: 0; } }
</style>
