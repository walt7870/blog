# 技术内容基础清单

记录每个模块已经讲了什么、图讲到什么程度、下一步深化什么。新学到的内容先在这里找到归属，再并入对应文章。

状态：**交互** 有可操作的图；**静图** 只有静态图示；**偏薄** 有提及但没讲透；**缺** 站内没有。
“偏薄”和“缺”依据 2026-11-29 的站内关键词检索和章节标题判断，不是逐篇通读的结论；动手前先读原文。

## 怎么往里加内容

1. 在下表找到主题，改它指向的文章；表里没有的主题先加一行。
2. 版式：正文提出问题 → 一句话说明图里看什么、怎么操作 → 图 → 从图能得出的结论 → 需要时附折叠自测。图内只留读图必需的说明，不和正文重复。
3. 同一件事一篇文章里只保留一个演示。已有演示能讲清就改它，不再叠加。
4. 只有现有文章装不下、且属于某个模块的独立主题时才新建文章，放进该模块目录和侧栏。不建跨模块的专区。
5. 改完把本表的状态和“下一步”一起更新。

## 模型原理（`docs/ai/llm-architecture/`）

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| 生成主流程 | 03-overview | 交互 | — |
| 注意力与因果掩码 | 05-attention | 交互 | — |
| MHA、GQA、MLA 演进 | 06-multi-head | 静图 | 各方案缓存大小的对比图 |
| 混合专家 | 11-moe | 交互 | — |
| 线性注意力与混合架构 | 13-linear-hybrid | 静图 | 固定状态与增长缓存的对比动图 |
| 多模态结构 | 14-multimodal | 交互（切块） | 图文向量拼接过程 |
| 架构演进脉络 | 20-comparison | 静图 | 时间线 |

## 推理部署（`docs/ai/llm-inference/`、`docs/ai/inference-engines/`）

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| Prefill 与 Decode | 02-prefill-decode | 交互 | — |
| KV 缓存与显存 | 03-kv-cache、04-memory-budget | 交互 | — |
| 带宽与算力瓶颈 | 06-gpu-roofline | 交互 | — |
| 连续批处理、抢占 | 09-continuous-batching | 交互 | — |
| PagedAttention、前缀缓存 | 08、10 | 静图 / 交互 | 分页分配过程动图 |
| 投机解码 | 15-speculative-decoding | 交互 | 与 P/D 分离组合时的问题（偏薄） |
| 多卡并行 | 16-distributed | 交互 | MoE 专家分发的通信过程 |
| P/D 分离与路由 | 17-pd-disaggregation | 交互 | 缓存双向传输；路由策略单独展开（偏薄）；注意力与前馈分离（缺） |
| 各推理引擎 | inference-engines/01–09 | 静图 | 跟随版本更新 |
| 量化 | 14-quantization | 静图 | 低位权重与激活量化的对比 |
| 性能分析工具 | 20-benchmark | 偏薄 | 训练和推理的 profiler 实操 |
| K8s 部署、GPU 切分与调度 | 21-production、inference-engines/08 | 偏薄 | GPU 虚拟化与调度 |
| 卡间互联与存储网络 | 16-distributed、model-training/08 | 偏薄 | 拓扑图 |
| 端侧部署与模型格式 | 22-edge | 静图 | 转换链路 |

## 语音技术（`docs/basic/acoustics/`）

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| 傅里叶变换与频谱 | fourier（01 篇链入） | 交互 | — |
| 降噪与增强 | noise-reduction | 静图 | 降噪对识别的影响；模型型语音增强（偏薄）；人声分离（缺） |
| VAD | vad/index、vad/silero-vad | 交互 | 模型结构演进；区分对话对象 |
| 识别原理与 CTC | speech-recognition | 交互 | 传导器与注意力解码器的对齐图 |
| 识别模型与微调 | asr-models、model-training/14、15 | 静图 | 跟随新模型更新 |
| 说话人与语音鉴伪 | speaker | 交互（鉴伪） | 声纹向量聚类图 |
| 语音合成与编解码 | speech-synthesis | 交互（残差量化） | 自回归波形生成的来历（缺）；数字人驱动（缺） |
| 对话打断与全双工 | voice-interaction | 交互（打断） | 全双工模型结构（偏薄） |

## 训练、应用与研发实践

| 主题 | 归属模块 | 状态 | 下一步 |
| --- | --- | --- | --- |
| 分布式训练 | model-training/08 | 静图 | MoE 训练要点 |
| 强化学习训练 | model-training/12 | 静图 | 跟随工程进展更新 |
| Agent 框架、研发范式、Skill | ai/vibe-coding、ai/coding-agent-series、ai/skill | 静图 | 按新材料补充 |

## 其他工程主题

| 主题 | 归属模块 | 状态 |
| --- | --- | --- |
| WebRTC | basic/protocol/application-realtime | 偏薄 |
| 异地组网 | basic/protocol 或 network-proxy | 偏薄 |
| 支付链路 | wechat/wechat-pay、design | 偏薄（现有内容以接入和设计为主） |
| Java 在线诊断（Arthas） | devlanguage/java | 缺 |
| 容器工具 | container | 已有基础内容，按需补 |

## 补充顺序建议

先补 P/D 分离与路由、语音增强与分离、性能分析与部署调度这三块：它们已经有归属文章，缺口最明确。
