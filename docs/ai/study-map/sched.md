---
title: 调度：空位怎样不闲着
description: 很多请求一起来，GPU 怎么排队？用可操作的动画理解调度：空位怎样不闲着，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Sched from '../../../.vitepress/theme/components/study/stations/Sched.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "连续批处理节省时间主要靠什么？",
  "options": [
   "单个字算得更快",
   "结束的请求立即让出位置"
  ],
  "answer": 1,
  "hint": "比较两张图的空白。",
  "why": "每轮重新组批。"
 },
 {
  "ask": "每个请求的长度都一样时，两种方式差别大吗？",
  "options": [
   "很大",
   "很小"
  ],
  "answer": 1,
  "hint": "想象所有横条一样长。",
  "why": "它们同时结束，整批等待也没有空位。"
 }
]
</script>

# 调度：空位怎样不闲着

很多请求同时到达，长短不一。让它们一起处理能提高吞吐，但短的请求做完后，位置可能空着等长的。

## 两种排法同时跑

<Sched />

比较两张图里的空白：整批等待时，短请求结束后留下的位置一直空到本批结束。除了补位，长提示词的读题还会被切成小块，插在生成之间，避免别人卡住。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [09. 连续批处理与调度](/docs/ai/llm-inference/09-continuous-batching)
- [11. 分块预填充与统一调度](/docs/ai/llm-inference/11-chunked-prefill)
- [12. 注意力算子、算子融合与 CUDA Graph](/docs/ai/llm-inference/12-attention-kernels)
- [15. 投机解码：先猜后验，一步推进多个 token](/docs/ai/llm-inference/15-speculative-decoding)

调度决定每一轮算谁。引擎还要同时考虑显存够不够、谁等太久。下一站：[P/D 分离与请求路由](/docs/ai/study-map/pd)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
