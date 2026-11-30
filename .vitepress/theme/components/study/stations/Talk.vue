<script setup>
import { computed, ref } from 'vue'
import { bargeIn } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const detect = ref(200), signal = ref(50), buffer = ref(600), flush = ref(true)
const stop = computed(() => bargeIn({ detect: detect.value, signal: signal.value, buffer: buffer.value, flush: flush.value }))
const SPAN = 2400, CUT = 800
const now = ref(0)
const { el, playing } = useTicker(dt => { now.value = (now.value + dt * 800) % (SPAN + 600) })
const pct = ms => `${Math.min(ms, SPAN) / SPAN * 100}%`
const speaking = computed(() => now.value < CUT + stop.value)
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><span class="chip" :class="{ on: speaking }">助手 {{ speaking ? '🔊 还在说' : '🤫 停下了' }}</span><span class="chip" :class="{ on: now >= CUT }">用户 {{ now >= CUT ? '🗣 插话了' : '在听' }}</span></div>
    <div class="tracks" role="img" :aria-label="`用户插话后 ${stop} 毫秒助手才停下`">
      <span>助手播放</span><div><i class="bot" :style="{ width: pct(CUT + stop) }"></i></div>
      <span>用户声音</span><div><i class="user" :style="{ left: pct(CUT), width: pct(SPAN - CUT) }"></i></div>
      <span>停止过程</span><div><i class="s1" :style="{ left: pct(CUT), width: pct(detect) }"></i><i class="s2" :style="{ left: pct(CUT + detect), width: pct(signal) }"></i><i class="s3" :style="{ left: pct(CUT + detect + signal), width: pct(stop - detect - signal) }"></i></div>
      <b :style="{ left: `calc(76px + (100% - 76px) * ${Math.min(now, SPAN) / SPAN})` }"></b>
    </div>
    <div class="chips legend"><span class="chip s1">发现插话</span><span class="chip s2">传递停止指令</span><span class="chip s3">{{ flush ? '清空播放缓冲' : '缓冲继续播完' }}</span></div>
    <p>插话后过了 <b>{{ stop }} ms</b> 才安静下来。</p>
    <div class="lab-bar" style="margin: 8px 0 0"><label class="lab-check"><input v-model="flush" type="checkbox" />同时清空已经排队的音频</label></div>
    <label><span>发现插话 <output>{{ detect }}</output></span><input v-model.number="detect" type="range" min="40" max="600" step="10" /></label>
    <label><span>指令传递 <output>{{ signal }}</output></span><input v-model.number="signal" type="range" min="10" max="300" step="10" /></label>
    <label><span>缓冲里还有 <output>{{ buffer }}</output></span><input v-model.number="buffer" type="range" min="0" max="1000" step="20" /></label>
    <p class="lab-note">单位 ms，数值为假设，清缓冲按至多 20 ms 估算。停掉模型生成并不会让已经排进播放队列的声音消失。边播边听还要靠回声消除，否则助手可能被自己的声音“打断”。</p>
  </figure>
</template>

<style scoped>
.tracks { position: relative; display: grid; grid-template-columns: 68px minmax(0, 1fr); gap: 8px; align-items: center; }
.tracks > span { font-size: 12px; color: var(--sc-hero-muted); }
.tracks > div { position: relative; height: 22px; border-radius: 6px; background: rgba(255, 255, 255, .07); overflow: hidden; }
.tracks i { position: absolute; top: 0; bottom: 0; left: 0; }
.tracks .bot { background: repeating-linear-gradient(90deg, var(--sc-green) 0 3px, transparent 3px 6px); }
.tracks .user { background: repeating-linear-gradient(90deg, var(--sc-blue) 0 3px, transparent 3px 6px); }
.s1 { background: var(--sc-orange); } .s2 { background: var(--sc-violet); } .s3 { background: var(--sc-pink); }
.tracks > b { position: absolute; top: -3px; bottom: -3px; width: 2px; background: #fff; }
.lab .legend .chip { color: #07140f; font-weight: 600; border: 0; }
.lab .legend .chip.s1 { background: var(--sc-orange); } .lab .legend .chip.s2 { background: var(--sc-violet); } .lab .legend .chip.s3 { background: var(--sc-pink); }
</style>
