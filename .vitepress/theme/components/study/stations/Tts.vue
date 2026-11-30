<script setup>
import { computed, ref } from 'vue'
import { codebook, residualQuantize, encodecKbps } from '../stationModel.mjs'
import { useTicker } from '../useTicker.mjs'
import '../lab.css'

const target = ref({ x: 0.75, y: 0.55 })
const stages = ref(1)
let clock = 0
const { el, playing } = useTicker(dt => { clock += dt; if (clock > (stages.value === 5 ? 2.5 : 1.2)) { clock = 0; stages.value = stages.value % 5 + 1 } })
const steps = computed(() => residualQuantize(target.value, stages.value))
const X = v => 170 + v * 170, Y = v => 170 - v * 170
const COLORS = ['var(--sc-green)', 'var(--sc-blue)', 'var(--sc-orange)', 'var(--sc-violet)', 'var(--sc-pink)']
function place(event) {
  const box = event.currentTarget.getBoundingClientRect()
  const clamp = v => Math.max(-0.8, Math.min(0.8, v))
  target.value = { x: clamp(((event.clientX - box.left) / box.width * 340 - 170) / 170), y: clamp((170 - (event.clientY - box.top) / box.height * 340) / 170) }
}
</script>

<template>
  <figure ref="el" class="lab">
    <p style="margin-top: 0">把一小段声音看成图上的一个点（白圈）。编码器只能从固定的几个选项里挑编号：<b>第一级挑个大概，后面每级补上剩下的差距</b>。</p>
    <div class="lab-bar"><button type="button" @click="playing = !playing">{{ playing ? '暂停' : '播放' }}</button><span>点图可以换目标位置</span></div>
    <div class="two">
      <svg viewBox="0 0 340 340" role="img" :aria-label="`用 ${stages} 级逼近目标，误差 ${steps.at(-1).error.toFixed(3)}`" style="cursor: crosshair" @click="place">
        <rect x="1" y="1" width="338" height="338" rx="12" fill="rgba(255,255,255,.03)" stroke="rgba(255,255,255,.14)" />
        <circle v-for="(c, i) in codebook(stages - 1)" :key="i" :cx="X(steps.at(-1).from.x + c.x)" :cy="Y(steps.at(-1).from.y + c.y)" r="5" fill="none" :stroke="COLORS[stages - 1]" stroke-opacity=".8" />
        <line v-for="(s, i) in steps" :key="'l' + i" :x1="X(s.from.x)" :y1="Y(s.from.y)" :x2="X(s.to.x)" :y2="Y(s.to.y)" :stroke="COLORS[i]" stroke-width="4" stroke-linecap="round" />
        <circle :cx="X(target.x)" :cy="Y(target.y)" r="9" fill="none" stroke="#fff" stroke-width="2.5" />
        <circle :cx="X(steps.at(-1).to.x)" :cy="Y(steps.at(-1).to.y)" r="4.5" :fill="COLORS[stages - 1]" />
      </svg>
      <div>
        <p style="margin-top: 0">只需要记下这串编号：</p>
        <div class="chips"><span v-for="(s, i) in steps" :key="i" class="chip" :style="{ borderColor: COLORS[i] }">第 {{ i + 1 }} 级：{{ s.index }} 号</span></div>
        <p>每级 8 个选项 = 3 bit，共 <b>{{ stages * 3 }} bit</b></p>
        <p>离目标还差 <b>{{ steps.at(-1).error.toFixed(3) }}</b></p>
      </div>
    </div>
    <label><span>使用 <output>{{ stages }}</output> 级</span><input v-model.number="stages" type="range" min="1" max="5" @input="playing = false" /></label>
    <p class="lab-note">这叫残差向量量化。图里是二维、手工设置的选项表；真实编解码器的向量维度高得多，选项表由训练得到。每级的选项里有一个是“0 号：不修正”，有些位置选它最合适，那一级误差不变，但仍占 3 bit。再看真实例子：EnCodec 24 kHz 模型每秒 75 帧、每级 1024 个选项，用 2 级是 {{ encodecKbps(2) }} kbps，8 级是 {{ encodecKbps(8) }} kbps（只算编号本身）。</p>
  </figure>
</template>
