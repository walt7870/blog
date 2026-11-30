---
title: 声音怎样变成文字
description: 声音怎样变成文字？用可操作的动画理解声音怎样变成文字，附自测题和对应章节。
author: Walt
date: 2026-11-29
---

<script setup>
import Asr from '../../../.vitepress/theme/components/study/stations/Asr.vue'
import QuickCheck from '../../../.vitepress/theme/components/study/QuickCheck.vue'

const questions = [
 {
  "ask": "帧结果是“好 好 ∅ 好”，折叠后是什么？",
  "options": [
   "好",
   "好好",
   "好好好"
  ],
  "answer": 1,
  "hint": "先合并相邻重复，再删空白。",
  "why": "前两个合并成一个，空白后面的“好”保留。"
 },
 {
  "ask": "热词加分越大越好吗？",
  "options": [
   "是",
   "不是，可能把别的词也改成热词"
  ],
  "answer": 1,
  "hint": "把滑杆拖到最右。",
  "why": "需要同时检查误触发。"
 }
]
</script>

# 声音怎样变成文字

一句话被切成几百帧，帧数远多于字数。模型需要一种办法，把逐帧的判断对齐成一串文字。下面演示其中常见的 CTC（连接时序分类）方法：每帧输出一个字或空白符 ∅。∅ 表示这一帧不输出新字，它和静音是两回事。

## 点格子，看文字怎样折叠出来

<Asr />

先切换三个示例，比较“中间有空白”和“漏了空白”。再看下半部分：热词是在候选之间加分。声音输入给模型前，通常先变成[傅里叶那一站](/docs/basic/acoustics/fourier)讲的时频特征。

## 试一试

<QuickCheck :questions="questions" />

## 继续深入

- [08. 语音识别原理](/docs/basic/acoustics/speech-recognition)
- [09. 主流识别模型](/docs/basic/acoustics/asr-models)
- [语音识别模型训练](/docs/ai/model-training/14-asr-training)

识别要解决对齐问题，CTC 用空白符和折叠规则解决；业务词汇靠热词等手段补强。下一站：[语音合成与神经编解码](/docs/ai/study-map/tts)。也可以回到[学习地图](/docs/ai/study-map/)标记进度。
