---
title: Transformer 怎样生成下一个字
description: 一句话进去，下一个字是怎么出来的？用可操作的动画理解Transformer 怎样生成下一个字，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Backbone from '../../../.vitepress/theme/components/study/stations/Backbone.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "生成 100 个新 token，这个“打分再选一个”的过程大约要走几次？",
  "options": [
   "1 次",
   "100 次",
   "取决于层数"
  ],
  "answer": 1,
  "hint": "看看上面每转一圈，文字增加了几个。",
  "why": "不考虑投机解码等加速时，每个新 token 走一次。"
 },
 {
  "ask": "把温度调得很低，结果会怎样？",
  "options": [
   "更随机",
   "更集中在最高分的词",
   "模型变快"
  ],
  "answer": 1,
  "hint": "拖动温度，看各条的长短。",
  "why": "概率向高分词集中。"
 }
]
</script>

# Transformer 怎样生成下一个字

聊天模型看起来是一口气写出整段话，实际每次只决定下一个 token。看清这个循环，后面讲缓存、调度和加速时才知道它们作用在哪一步。

## 一个字是怎么出来的

<Backbone />

留意最后一步：选出的词接到末尾，又成为下一轮的输入。真实模型每个位置有成千上万维向量，候选是整个词表。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [01. Transformer：大模型共同的骨架](/docs/ai/llm-architecture/01-transformer)
- [03. 全景：从一句话到下一个 token](/docs/ai/llm-architecture/03-overview)
- [04. 分词与词嵌入：文字怎样变成向量](/docs/ai/llm-architecture/04-tokenizer-embedding)
- [08. 残差连接与归一化](/docs/ai/llm-architecture/08-residual-norm)
- [10. 输出层与解码：从 logits 到文字](/docs/ai/llm-architecture/10-output-decoding)

生成就是“算分、选词、接上去”的循环，中间的多层结构负责把分算准。下一站：[注意力：每个词看向哪里](/docs/ai/study-map/attention)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
