---
title: 注意力：每个词看向哪里
description: 每个词该看上下文里的谁？用可操作的动画理解注意力：每个词看向哪里，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Attention from '../../../.vitepress/theme/components/study/stations/Attention.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "开着因果掩码时，“追着”能看到“毛线球”吗？",
  "options": [
   "能",
   "不能"
  ],
  "answer": 1,
  "hint": "看热力图第二行右侧。",
  "why": "后面的位置被遮住了。"
 },
 {
  "ask": "注意力表一行的数字加起来是多少？",
  "options": [
   "100%",
   "词的个数",
   "不一定"
  ],
  "answer": 0,
  "hint": "把任意一个词下面的百分比加一加。",
  "why": "softmax 的结果总和为 1。"
 }
]
</script>

# 注意力：每个词看向哪里

“它很好奇”里的“它”指谁？要回答这个问题，就得让当前这个词去别的词那里取信息。注意力决定向谁取、取多少。

## 点一个词看看

<Attention />

每个词有三个向量：提问用的 Q（query）、供别人匹配的 K（key）、被取走的内容 V（value）。当前词拿自己的 Q 和各个词的 K 打分，分数经 softmax 变成比例，再按比例把各个词的 V 加起来。生成文字时只能看自己和前面的词，所以表格右上角是空的。多头注意力同时做好几套这样的分配。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [05. 注意力：每个 token 怎样看上下文](/docs/ai/llm-architecture/05-attention)
- [06. 多头注意力与 KV 头：MHA、MQA、GQA、MLA](/docs/ai/llm-architecture/06-multi-head)
- [09. 位置编码：RoPE 与长上下文](/docs/ai/llm-architecture/09-position)
- [12. 长上下文与高效注意力：整本手册放进上下文要付什么代价](/docs/ai/llm-architecture/12-efficient-attention)
- [13. 线性注意力、状态空间模型与混合架构：用固定大小的状态代替 KV Cache](/docs/ai/llm-architecture/13-linear-hybrid)

注意力是一张按行归一的分配表。词越多，这张表越大，这正是长上下文昂贵的来源之一。下一站：[混合专家与多模态](/docs/ai/study-map/modern)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
