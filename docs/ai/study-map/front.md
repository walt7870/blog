---
title: 降噪与语音检测（VAD）
description: 谁在说话，什么时候开始和结束？用可操作的动画理解降噪、VAD 与打断，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Front from '../../../.vitepress/theme/components/study/stations/Front.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "句子中间的停顿把一句话切成了两段，优先调哪个？",
  "options": [
   "结束前多等一会",
   "提高能量门限"
  ],
  "answer": 0,
  "hint": "调大第二个滑杆。",
  "why": "等待时间盖过短停顿。代价是回应变慢。"
 },
 {
  "ask": "在这个只看能量的演示里，靠什么挡住很响的关门声？",
  "options": [
   "提高门限就行",
   "要求持续响够一定时间"
  ],
  "answer": 1,
  "hint": "关门声的柱子比说话还高，但它持续多久？",
  "why": "关门声很短。实际系统还会利用频谱等特征，或使用模型判断。"
 }
]
</script>

# 降噪与语音检测（VAD）

语音系统第一个要回答的问题是：现在有没有人在说话，从哪里开始、到哪里结束。判断错了，后面的识别再好也没用。做这件事的模块叫语音活动检测（VAD）。最简单的办法看能量，也就是每一小帧声音有多响，超过设定的门限就认为有人在说话。降噪是它之前的处理，插话打断放在最后一站。

## 亲手调一个语音检测器

<Front />

先看偏紧的设置错在哪，再切到调好的设置，然后只改一个滑杆，观察它单独影响什么。麦克风信号进到这一步之前，通常还要做回声消除（从录音里减掉设备自己播放的声音）和降噪。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [04. 降噪与前处理](/docs/basic/acoustics/noise-reduction)
- [05. VAD 语音活动检测](/docs/basic/acoustics/vad/)

端点检测是在漏掉、误收和反应速度之间取舍。设置要用目标场景的录音来验证。下一站：[声音怎样变成文字](/docs/ai/study-map/asr)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
