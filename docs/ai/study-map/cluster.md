---
title: 瓶颈在算力还是带宽
description: 瓶颈在哪，怎么测、怎么部署？用可操作的动画理解瓶颈在算力还是带宽，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Cluster from '../../../.vitepress/theme/components/study/stations/Cluster.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "批大小为 1 时，换一张算力翻倍、带宽不变的卡，这个模型里速度会？",
  "options": [
   "翻倍",
   "基本不变"
  ],
  "answer": 1,
  "hint": "此时圆点在斜线还是平顶上？",
  "why": "受带宽限制，提高算力帮不上。"
 },
 {
  "ask": "增大批大小有什么代价？",
  "options": [
   "缓存占用和单次耗时可能增加",
   "没有代价"
  ],
  "answer": 0,
  "hint": "每条序列都要有自己的缓存。",
  "why": "吞吐提高的同时，显存压力和时延会上升。"
 }
]
</script>

# 瓶颈在算力还是带宽

显卡标称算力很高，生成时却常常用不满。原因是权重要先从显存搬到计算单元。于是速度有两条上限：算力（每秒能做多少次运算，TFLOP/s 即每秒万亿次浮点运算），和带宽乘以“每搬 1 字节能做几次运算”。下图叫 Roofline（屋顶线）图，两条线合起来像屋顶，横纵坐标每一大格相差固定倍数。一批请求越多，同一份权重被用的次数越多，圆点就越靠右。FP16 和 INT8 表示每个权重占 2 字节和 1 字节。

## 让圆点沿着屋顶走

<Cluster />

批很小时，圆点在斜线上：搬一次权重只服务少数请求。批变大后，同一份搬运被更多请求分摊，直到顶到算力上限。真实瓶颈要用压测和分析工具确认。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [06. GPU 与 Roofline：Decode 为什么打不满算力](/docs/ai/llm-inference/06-gpu-roofline)
- [14. 量化：让每一步搬更少的字节](/docs/ai/llm-inference/14-quantization)
- [20. 性能测试与分析](/docs/ai/llm-inference/20-benchmark)
- [21. 生产部署与运维](/docs/ai/llm-inference/21-production)
- [22. 端侧推理：在手机和笔记本上运行模型](/docs/ai/llm-inference/22-edge)

先判断瓶颈，再决定优化什么：加批、量化、换硬件或改算子解决的是不同问题。下一站：[傅里叶变换与频谱](/docs/basic/acoustics/fourier)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
