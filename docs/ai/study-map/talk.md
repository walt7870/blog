---
title: 实时对话与语音鉴伪
description: 怎样边听边说，又怎样分辨真假？用可操作的动画理解实时对话与语音鉴伪，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Talk from '../../../.vitepress/theme/components/study/stations/Talk.vue'
import Spoof from '../../../.vitepress/theme/components/study/stations/Spoof.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "已经停止了模型生成，用户却还听到半秒声音，最可能的原因是？",
  "options": [
   "播放缓冲里还有音频",
   "模型没停"
  ],
  "answer": 0,
  "hint": "看关掉清空后的粉色段。",
  "why": "排队的音频需要单独清掉。"
 },
 {
  "ask": "把鉴伪门限调严（右移），会怎样？",
  "options": [
   "两种错误都减少",
   "放行的伪造减少，被拒的真人增加"
  ],
  "answer": 1,
  "hint": "看两块阴影面积。",
  "why": "两种错误此消彼长。"
 }
]
</script>

# 实时对话与语音鉴伪

能打断的语音助手要一边播放一边听。生成的声音越来越像真人之后，分辨真假也成了必须考虑的问题。

## 插话之后，多久能安静下来

<Talk />

关掉“清空排队的音频”，比较停下的时间。端到端的全双工模型能同时处理听和说，播放缓冲和回声仍要在系统里解决。

## 门限该画在哪里

<Spoof />

拖动门限看两种错误怎样变化，再切到没见过的伪造方法。分数通常由训练出来的模型根据声音里的特征给出，训练数据里没出现过的伪造方法往往更难识别。除了判断真假，研究中还在做来源归因、伪造片段定位等任务。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [10. 说话人识别与分离](/docs/basic/acoustics/speaker)（含录音回放与声音克隆攻击）
- [流式语音系统技术实践](/docs/ai/speech-engineering/index)

实时对话要管好整条停止链路；鉴伪结果是带错误率的判断，换了伪造方法要重新评估。三条路线到这里走完了。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
