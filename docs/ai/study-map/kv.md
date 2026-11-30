---
title: KV 缓存：算过的不再算
description: 算过的东西，怎样不再算第二遍？用可操作的动画理解KV 缓存：算过的不再算，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import KvCache from '../../../.vitepress/theme/components/study/stations/KvCache.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "有了 KV 缓存，生成新 token 时还需要用到旧 token 的信息吗？",
  "options": [
   "需要，要读取缓存",
   "不需要"
  ],
  "answer": 0,
  "hint": "绿色格子表示什么？",
  "why": "省掉的是重复计算，注意力仍要读全部历史。"
 },
 {
  "ask": "并发条数翻倍、内容互不相同，缓存占用大约？",
  "options": [
   "不变",
   "翻倍"
  ],
  "answer": 1,
  "hint": "拖动“同时多少条”。",
  "why": "每条序列各有一份。有公共前缀时可以共享那一部分。"
 }
]
</script>

# KV 缓存：算过的不再算

上一站讲过，注意力里每个词都有供别人匹配的 K 和被取走的 V。生成第 100 个字时，前 99 个字的 K、V 没有变。如果每次都从头计算，会做大量重复劳动。

## 看格子怎样亮起来

<KvCache />

左边每一步把整行重算一遍，亮过的格子堆成三角形；右边每步只算对角线上的一格。下半部分用真实的模型结构参数算缓存大小，试着把长度和并发都拖大。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [03. KV Cache：用显存换计算](/docs/ai/llm-inference/03-kv-cache)
- [04. 显存账本：权重、KV 与工作区](/docs/ai/llm-inference/04-memory-budget)
- [08. PagedAttention：把 KV Cache 分页管理](/docs/ai/llm-inference/08-paged-attention)
- [10. 前缀缓存与 RadixAttention](/docs/ai/llm-inference/10-prefix-cache)

KV 缓存用显存换掉重复计算。于是显存怎么分、缓存怎么复用，成了推理优化的中心问题。下一站：[调度：空位怎样不闲着](/docs/ai/study-map/sched)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
