---
title: 读题与作答：Prefill 和 Decode
description: 为什么第一个字慢，后面一个个蹦？用可操作的动画理解读题与作答：Prefill 和 Decode，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Basic from '../../../.vitepress/theme/components/study/stations/Basic.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "把提示词加长一倍，主要影响哪个？",
  "options": [
   "首字等待",
   "之后每个字的间隔"
  ],
  "answer": 0,
  "hint": "拖动输入滑杆，看蓝色段。",
  "why": "读题阶段要处理的内容变多了。在这个简化模型里间隔不变，真实系统里长历史也会让间隔增加。"
 },
 {
  "ask": "Prefill 为什么能一次处理很多 token？",
  "options": [
   "这些 token 都已经知道了",
   "它不用做计算"
  ],
  "answer": 0,
  "hint": "想一想作答时下一个字知道了没有。",
  "why": "输入已全部给定，可以并行；生成时下一个字要等上一个算完。"
 }
]
</script>

# 读题与作答：Prefill 和 Decode

发出问题后常常要先等一下，之后文字才一个个蹦出来。这两段时间由两种很不一样的计算决定。

## 先读完，再一个个写

<Basic />

分别拖动“输入”和“输出”：输入主要拉长首字等待，输出主要拉长后面的过程。衡量指标里的 TTFT 就是首字时间，TPOT 是之后每个 token 的间隔。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [01. 推理系统的分工](/docs/ai/llm-inference/01-inference-system)
- [02. 自回归生成：Prefill 与 Decode](/docs/ai/llm-inference/02-prefill-decode)
- [05. 衡量快慢：TTFT、TPOT 与 Goodput](/docs/ai/llm-inference/05-metrics)
- [07. 一个请求的全链路](/docs/ai/llm-inference/07-request-path)

Prefill 一次读完已知内容，Decode 逐个生成。后面的缓存、调度和分离，都围绕这两段展开。下一站：[KV 缓存：算过的不再算](/docs/ai/study-map/kv)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
