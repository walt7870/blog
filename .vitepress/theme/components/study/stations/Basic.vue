<script setup>
import { computed, ref, watch } from 'vue'
import { timeline } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const prompt = ref(2000), output = ref(80), tpot = ref(30)
const PREFILL = 5000
const t = computed(() => timeline({ prompt: prompt.value, output: output.value, prefillRate: PREFILL, tpot: tpot.value }))
const now = ref(0)
let hold = 0
const { el, playing } = useTicker(dt => {
  if (now.value >= t.value.total) { hold += dt; if (hold > 1.5) { hold = 0; now.value = 0 } return }
  now.value = Math.min(t.value.total, now.value + dt * 1000)
})
watch(t, () => { now.value = 0 })
const shown = computed(() => now.value < t.value.ttft ? 0 : Math.min(output.value, Math.floor((now.value - t.value.ttft) / tpot.value) + 1))
const pct = ms => `${ms / t.value.total * 100}%`
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" @click="now = 0">从头看</button><span>按真实时间播放</span></div>
    <p style="margin-top: 0">① <b>读题（Prefill）</b>：{{ prompt }} 个输入 token 一起处理</p>
    <div class="read" aria-hidden="true"><i v-for="n in 60" :key="n" :class="{ on: now >= t.ttft }" :style="{ opacity: .25 + .75 * Math.min(1, now / t.ttft) }"></i></div>
    <p>② <b>作答（Decode）</b>：每次只出 1 个，已出 <output>{{ shown }}</output> / {{ output }}</p>
    <div class="write" aria-hidden="true"><i v-for="n in output" :key="n" :class="{ on: n <= shown }"></i></div>
    <div class="line" role="img" :aria-label="`首字 ${(t.ttft / 1000).toFixed(2)} 秒，全部 ${(t.total / 1000).toFixed(2)} 秒`">
      <span class="p" :style="{ width: pct(t.ttft) }"></span><span class="d" :style="{ width: pct(t.total - t.ttft) }"></span><i :style="{ left: pct(now) }"></i>
    </div>
    <p>首字等待 <b>{{ (t.ttft / 1000).toFixed(2) }} 秒</b>　全部完成 <b>{{ (t.total / 1000).toFixed(2) }} 秒</b></p>
    <label><span>输入 <output>{{ prompt }}</output></span><input v-model.number="prompt" type="range" min="200" max="12000" step="200" /></label>
    <label><span>输出 <output>{{ output }}</output></span><input v-model.number="output" type="range" min="10" max="200" step="5" /></label>
    <label><span>每个字 <output>{{ tpot }}</output> ms</span><input v-model.number="tpot" type="range" min="10" max="100" step="5" /></label>
    <p class="lab-note">假设单个请求、读题速度固定为每秒 {{ PREFILL }} token，未计排队与网络。真实速度取决于模型、硬件和同时处理的请求。</p>
  </figure>
</template>

<style scoped>
.read, .write { display: flex; flex-wrap: wrap; gap: 3px; }
.read i { width: 12px; height: 12px; border-radius: 3px; background: var(--sc-blue); transition: background .2s; }
.read i.on { background: var(--sc-green); }
.write i { width: 9px; height: 18px; border-radius: 2px; background: rgba(255, 255, 255, .1); }
.write i.on { background: var(--sc-hero-accent); }
.line { position: relative; display: flex; height: 20px; margin-top: 14px; border-radius: 6px; background: rgba(255, 255, 255, .08); }
.line .p { background: var(--sc-blue); border-radius: 6px 0 0 6px; } .line .d { background: var(--sc-green); border-radius: 0 6px 6px 0; }
.line i { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: #fff; }
</style>
