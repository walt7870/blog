---
title: P/D 分离与请求路由
description: 读题和作答能不能分给不同机器？用可操作的动画理解P/D 分离与请求路由，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import PdRoute from '../../../.vitepress/theme/components/study/stations/PdRoute.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "提示词变长，需要搬运的 KV 缓存会？",
  "options": [
   "变大",
   "不变"
  ],
  "answer": 0,
  "hint": "看图下方的 MB 数。",
  "why": "缓存大小随 token 数线性增长。"
 },
 {
  "ask": "只按缓存命中来选机器，有什么风险？",
  "options": [
   "热门请求挤到同一台",
   "缓存会变小"
  ],
  "answer": 0,
  "hint": "假如所有请求开头都一样。",
  "why": "负载会失衡，所以要同时看排队情况。"
 }
]
</script>

# P/D 分离与请求路由

读题要一次算很多 token，通常吃算力；逐字作答每步算得少，却要反复读权重和缓存，通常吃显存带宽。两者混在一台机器上时，一段很长的读题会让正在作答的请求卡一下。把它们分到不同机器后，缓存就得搬家；有多台机器时，还要决定请求发给谁。

## 缓存要搬多久，请求发给谁

<PdRoute />

上半部分把链路带宽调低，看搬运时间何时变得显眼。下半部分切换路由策略，数一数带 ✓ 的请求。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [17. P/D 分离：读题和答题放在不同的机器上](/docs/ai/llm-inference/17-pd-disaggregation)

分离换来两段各自扩容，代价是搬运缓存；路由要在缓存命中和负载均衡之间取舍。下一站：[推理引擎里发生了什么](/docs/ai/study-map/engine)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
