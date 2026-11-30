---
title: 推理引擎里发生了什么
description: vLLM、SGLang 把这些技术怎么装起来？用可操作的动画理解推理引擎里发生了什么，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Engine from '../../../.vitepress/theme/components/study/stations/Engine.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "缓存为什么分成小块按需分配？",
  "options": [
   "减少预留和碎片浪费",
   "让模型更准"
  ],
  "answer": 0,
  "hint": "想想如果按最长长度预留会怎样。",
  "why": "用多少拿多少，块不必连续。"
 },
 {
  "ask": "缓存不够时，演示里被暂停的请求之后怎样？",
  "options": [
   "直接失败",
   "回到队首，之后重新处理已有内容"
  ],
  "answer": 1,
  "hint": "把块数调到最小看事件提示。",
  "why": "这是重算式抢占；也有引擎采用换出到内存等做法。"
 }
]
</script>

# 推理引擎里发生了什么

vLLM、SGLang 这类引擎要同时管理排队、组批和显存。下面把其中最核心的一部分缩成小模型：缓存怎样分配，缓存不够时谁让位。两个引擎各自的组成与差别见页尾章节。

## 看缓存块怎样被分走又归还

<Engine />

每个请求按需拿缓存块，不用预先占一整段连续空间；完成后立刻归还。块数不够时，有人要先让位。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [13. 读一个最小推理引擎：nano-vllm](/docs/ai/llm-inference/13-nano-vllm)
- [18. vLLM 与 SGLang：引擎怎样组织这些技术](/docs/ai/llm-inference/18-vllm-sglang)
- [推理引擎与框架](/docs/ai/inference-engines/)

引擎的核心是一个循环：腾空间、补请求、算一轮。具体框架在分配和抢占策略上各有选择。下一站：[多卡并行怎么切](/docs/ai/study-map/parallel)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
