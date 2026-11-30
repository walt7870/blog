<script setup>
import { computed, ref } from 'vue'
import { vadSignal, vad, vadErrors, segments } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const frames = vadSignal()
const threshold = ref(0.3), hang = ref(0), min = ref(20)
const flags = computed(() => vad(frames, threshold.value, hang.value, min.value))
const found = computed(() => segments(flags.value))
const truth = segments(frames.map(f => f.speech))
const head = ref(0)
const { el, playing } = useTicker(dt => { head.value = (head.value + dt * 50) % (frames.length + 40) })
const errors = computed(() => vadErrors(frames, flags.value))
const x = i => 10 + i * 2.27
const tune = () => { threshold.value = 0.22; hang.value = 300; min.value = 160 }
const reset = () => { threshold.value = 0.3; hang.value = 0; min.value = 20 }
const live = computed(() => flags.value[Math.min(frames.length - 1, Math.floor(head.value))])
</script>

<template>
  <figure ref="el" class="lab">
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><button type="button" @click="reset">偏紧的设置</button><button type="button" @click="tune">调好的设置</button><span class="chip" :class="{ on: live }">{{ live ? '● 判为有人说话' : '○ 判为静音' }}</span></div>
    <svg class="wide" viewBox="0 0 700 210" role="img" :aria-label="`6 秒声音中检出 ${found.length} 段，应为 ${truth.length - 1} 句话`">
      <rect v-for="(f, i) in frames" :key="i" :x="x(i)" :y="130 - f.energy * 120" width="1.7" :height="f.energy * 120" :fill="flags[i] ? 'var(--sc-green)' : 'rgba(255,255,255,.28)'" />
      <line x1="10" :y1="130 - threshold * 120" x2="691" :y2="130 - threshold * 120" stroke="var(--sc-orange)" stroke-width="2" stroke-dasharray="7 5" />
      <text x="10" y="156">实际</text><g><rect x="58" y="146" width="0" height="0" /><rect v-for="(s, i) in truth" :key="i" :x="x(s[0])" y="162" :width="x(s[1]) - x(s[0])" height="10" rx="3" fill="var(--sc-blue)" /></g>
      <text x="10" y="190">检出</text><rect v-for="(s, i) in found" :key="'f' + i" :x="x(s[0])" y="196" :width="x(s[1]) - x(s[0])" height="10" rx="3" fill="var(--sc-green)" />
      <line :x1="x(Math.min(frames.length, head))" y1="4" :x2="x(Math.min(frames.length, head))" y2="208" stroke="#fff" stroke-opacity=".7" />
      <text :x="x(172)" y="14" text-anchor="middle">关门声</text>
    </svg>
    <p role="status">检出 <b>{{ found.length }}</b> 段　漏掉语音 <b>{{ errors.missed }} ms</b>　误收其他声音 <b>{{ errors.other }} ms</b>　停顿与句尾多收 <b>{{ errors.tail }} ms</b></p>
    <label><span>能量门限 <output>{{ threshold.toFixed(2) }}</output></span><input v-model.number="threshold" type="range" min="0.1" max="0.8" step="0.01" /></label>
    <label><span>结束前等 <output>{{ hang }}</output> ms</span><input v-model.number="hang" type="range" min="0" max="600" step="20" /></label>
    <label><span>至少响 <output>{{ min }}</output> ms</span><input v-model.number="min" type="range" min="20" max="300" step="20" /></label>
    <p class="lab-note">蓝条是两句话（第一句中间停顿了一下）。门限太高会丢掉句尾轻声；结束前不等，一句话会被切碎；起始时长太短，关门声也算进来。“调好”换来的是分段正确、不漏字、滤掉关门声，代价是停顿和句尾多收一段静音，而且要多等一会才知道话说完了。开头要连续响够时长才确认，确认后把这段开头补回来，所以实现上需要暂存最近的音频。声音是合成数据；这里只按能量判断，实际系统常用神经网络模型。</p>
  </figure>
</template>
