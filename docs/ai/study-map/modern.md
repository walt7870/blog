---
title: 混合专家与多模态
description: 今天的模型在骨架上改了什么？用可操作的动画理解混合专家与多模态，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Modern from '../../../.vitepress/theme/components/study/stations/Modern.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "单张显卡部署、权重全部常驻显存时，8 个专家每次启用 2 个，显存里要放几个专家的权重？",
  "options": [
   "2 个",
   "8 个"
  ],
  "answer": 1,
  "hint": "下一个 token 可能找别的专家。",
  "why": "任何专家都可能被选中，权重要随时可用。"
 },
 {
  "ask": "图片边长翻一倍、切块大小不变，图像块数量变成几倍？",
  "options": [
   "2 倍",
   "4 倍",
   "8 倍"
  ],
  "answer": 1,
  "hint": "把滑杆从 224 拖到 448。",
  "why": "长和宽各翻一倍。"
 }
]
</script>

# 混合专家与多模态

今天的大模型在 Transformer 骨架上常见两种扩展：让每个 token 只用一部分专家，让图片和声音也变成能处理的向量。

## 少算一点，多看一点

<Modern />

图中先看亮起的专家怎样随 token 改变，再调启用个数。多模态部分只演示切块这一步，后面通常还要经过视觉编码器和投影层，也有模型采用别的结构。声音的处理思路类似，见下方章节。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [11. 混合专家 MoE：总参数与激活参数](/docs/ai/llm-architecture/11-moe)
- [14. 多模态大模型的结构：图像和语音怎样变成 token](/docs/ai/llm-architecture/14-multimodal)
- [20. 主流架构对比与演进趋势](/docs/ai/llm-architecture/20-comparison)

混合专家减少单个 token 的计算量；多模态靠把别的信号变成向量接进同一套结构。下一站：[读题与作答：Prefill 和 Decode](/docs/ai/study-map/basic)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
