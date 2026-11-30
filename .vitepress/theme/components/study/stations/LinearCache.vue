<script setup>
import { computed, onMounted, ref } from 'vue'
import { CACHE_MODELS, cacheMiB, formatSize } from '../linearCacheModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const MAX_K = 256, PRESETS = [1, 8, 128, 256]
const lengthK = ref(128), zoom = ref(false)
let exact = 128
const { el, playing } = useTicker(dt => {
  exact = Math.min(MAX_K, exact + dt * 32)
  lengthK.value = Math.round(exact)
  if (exact === MAX_K) playing.value = false
})
// 打开页面时停在 128K，读者点播放后才从头增长。
onMounted(() => { playing.value = false })
function toggle() {
  if (!playing.value && lengthK.value >= MAX_K) lengthK.value = 1
  exact = lengthK.value
  playing.value = !playing.value
}
function jump(k) { playing.value = false; lengthK.value = k }

const rows = computed(() => CACHE_MODELS.map(m => ({ name: m.name, ...cacheMiB(m, lengthK.value * 1024) })))
const scale = computed(() => zoom.value
  ? Math.max(...rows.value.map(r => r.total))
  : cacheMiB(CACHE_MODELS[0], MAX_K * 1024).total)
const pct = mib => `${mib / scale.value * 100}%`
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar" role="group" aria-label="上下文长度">
      <button type="button" @click="toggle">{{ playing ? '暂停' : '播放增长' }}</button>
      <button v-for="k in PRESETS" :key="k" type="button" :aria-pressed="!playing && lengthK === k" @click="jump(k)">{{ k }}K</button>
    </div>
    <label><span>上下文 <output>{{ lengthK }}K</output></span><input :value="lengthK" type="range" min="1" :max="MAX_K" @input="jump(Number($event.target.value))" /></label>
    <div class="lab-bar" role="group" aria-label="刻度">
      <button type="button" :aria-pressed="!zoom" @click="zoom = false">固定刻度：看增长</button>
      <button type="button" :aria-pressed="zoom" @click="zoom = true">放大到当前最大值：看构成</button>
    </div>
    <div class="chips"><span class="chip key kv">注意力 KV，随长度增长</span><span class="chip key state">线性层固定状态</span></div>
    <ul>
      <li v-for="r in rows" :key="r.name">
        <span class="head"><span>{{ r.name }}</span><output>{{ formatSize(r.total) }}</output></span>
        <span class="track" aria-hidden="true"><i class="kv" :style="{ width: pct(r.kv) }"></i><i class="state" :style="{ width: pct(r.state) }"></i></span>
        <small>KV {{ formatSize(r.kv) }} ＋ 固定状态 {{ formatSize(r.state) }}</small>
      </li>
    </ul>
    <p class="lab-note">单个请求，只算缓存，按各模型配置估算：KV 按 BF16，线性层状态按 FP32，含卷积缓存。滑到模型支持长度以外时只是按公式外推（例如 Llama-3.1-8B 和 Nemotron-Nano-9B-v2 为 128K）。固定刻度的满格是 Llama-3.1-8B 在 {{ MAX_K }}K 时的 32 GiB。</p>
  </figure>
</template>

<style scoped>
.kv { --tone: var(--sc-orange); }
.state { --tone: var(--sc-blue); }
.lab .chip.key { border-color: var(--tone); box-shadow: inset 4px 0 0 var(--tone); padding-left: 12px; }
.vp-doc .lab ul, .lab ul { display: grid; gap: 10px; margin: 10px 0; padding: 0; list-style: none; }
.vp-doc .lab li, .lab li { margin: 0; }
.head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 10px; }
.track { display: flex; height: 14px; overflow: hidden; border-radius: 5px; background: rgba(255, 255, 255, .08); }
.track i { background: var(--tone); }
small { display: block; color: var(--sc-hero-muted); font-variant-numeric: tabular-nums; }
</style>
