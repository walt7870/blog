---
search: false
---

# 17. DeepSeek：MLA、MoE 与 MTP

DeepSeek 的架构、训练与推理技术已整理为[独立系列](../deepseek/index.md)。下面保留原章节入口，便于按问题继续阅读。大模型家族的横向比较可接着看[其他主流开源模型](./18-open-models.md)。

## 先看哪些代改了结构

详见[01. DeepSeek 的版本与技术演进](../deepseek/01-evolution.md)。

## V2：MLA 和 DeepSeekMoE 第一次组合

详见[01. DeepSeek 的版本与技术演进](../deepseek/01-evolution.md)。

## MLA 的账：省下显存，多花计算

详见[02. MLA：把 KV 缓存压成潜向量](../deepseek/02-mla.md)。

## V3 的 MoE：256 个专家怎样选 8 个

详见[03. DeepSeekMoE：细粒度专家、路由与参数账](../deepseek/03-moe.md)。

## 671B 和 37B 的参数账

详见[03. DeepSeekMoE：细粒度专家、路由与参数账](../deepseek/03-moe.md)。

## MTP：训练时多看一步，推理时拿来起草

详见[04. MTP：多 token 预测与投机解码](../deepseek/04-mtp.md)。

## FP8 训练是训练配方，不是架构

详见[05. FP8 与训练工程：精度、通信和 DualPipe](../deepseek/05-training-systems.md)。

## R1 和 V3.1：同一个架构，换训练

详见[06. R1 与 GRPO：推理能力怎样训练出来](../deepseek/06-r1-grpo.md)。

## V3.2：在 MLA 上加一个闪电索引器

详见[07. NSA 与 DSA：长上下文怎样少算一些位置](../deepseek/07-sparse-attention.md)。

## V4：放弃潜向量，改用压缩注意力

详见[08. V4 与 V4.1：压缩注意力、mHC 和条件记忆](../deepseek/08-v4-memory.md)。

## 各代规格

详见[01. DeepSeek 的版本与技术演进](../deepseek/01-evolution.md)。
