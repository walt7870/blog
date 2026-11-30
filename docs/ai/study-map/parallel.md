---
title: 多卡并行怎么切
description: 一张卡装不下，怎么切？用可操作的动画理解多卡并行怎么切，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Parallel from '../../../.vitepress/theme/components/study/stations/Parallel.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "只想提高能同时服务的请求数，模型单卡放得下，先考虑哪种？",
  "options": [
   "数据并行",
   "张量并行"
  ],
  "answer": 0,
  "hint": "哪一种几乎不需要卡间通信？",
  "why": "复制模型、分开请求最直接。"
 },
 {
  "ask": "哪种切法需要按路由结果把 token 发给不同的卡？",
  "options": [
   "流水线并行",
   "专家并行"
  ],
  "answer": 1,
  "hint": "看连线最乱的那张图。",
  "why": "专家分布在各卡，token 去找专家。"
 }
]
</script>

# 多卡并行怎么切

模型放不下一张卡，或请求太多一张卡忙不过来。切法不同，卡与卡之间要传的东西完全不同。

## 切换四种切法

<Parallel />

每次切换时看两件事：卡里放什么、连线怎么走；通信有多频繁看图下的说明，动画速度不代表频率。实际部署常把几种组合起来。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [16. 分布式推理：TP、PP、DP 与 EP](/docs/ai/llm-inference/16-distributed)
- [11. 混合专家 MoE：总参数与激活参数](/docs/ai/llm-architecture/11-moe)

选并行方式就是选通信模式：不通信、频繁汇总、依次传递，或按专家分发。下一站：[瓶颈在算力还是带宽](/docs/ai/study-map/cluster)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
