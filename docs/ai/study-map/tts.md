---
title: 语音合成与神经编解码
description: 文字怎样变回自然的声音？用可操作的动画理解语音合成与神经编解码，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Tts from '../../../.vitepress/theme/components/study/stations/Tts.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "级数增加后，需要传输或预测的数据量？",
  "options": [
   "增加",
   "不变"
  ],
  "answer": 0,
  "hint": "看右侧的 bit 数。",
  "why": "每多一级多一个编号。"
 },
 {
  "ask": "后面各级在量化什么？",
  "options": [
   "原始目标",
   "前面各级还没表达的差值"
  ],
  "answer": 1,
  "hint": "看折线从哪里出发。",
  "why": "这就是“残差”。"
 }
]
</script>

# 语音合成与神经编解码

很多语音合成和语音对话模型不直接生成波形，而是生成一串编号，再由解码器还原成声音。这些编号从哪里来？

从文字到声音通常分两段：模型先根据文字预测一种中间表示，再由解码器（或叫声码器）把它变成波形。中间表示可以是描述每一帧频率分布的声学特征，也可以是下面这种编号。

## 用几个编号逼近一个点

<Tts />

增加级数，看误差怎样缩小，同时要记的编号怎样变多。合成时，模型预测这些编号或其他声学表示，解码器或声码器再生成波形。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [11. 语音合成](/docs/basic/acoustics/speech-synthesis)
- [语音合成模型训练](/docs/ai/model-training/16-tts-training)

残差量化把连续的声音表示变成多层编号，在码率和还原质量之间取舍。下一站：[实时对话与语音鉴伪](/docs/ai/study-map/talk)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
