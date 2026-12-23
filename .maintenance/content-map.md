# 技术内容基础清单

记录每个模块已经讲了什么、图讲到什么程度、下一步深化什么。新学到的内容先在这里找到归属，再并入对应文章。

状态：**交互** 有可操作的图；**静图** 只有静态图示；**偏薄** 有提及但没讲透；**缺** 站内没有。
按关键词检索判断的缺口可能误判（本轮有两处原文已覆盖），动手前先读原文。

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
| MHA、MQA、GQA、MLA | 06-multi-head | 静图、共享 K 下两个查询头的点积算例 | 从架构导读的百万 token 路线进入 |
| 长上下文的存储、筛选和压缩 | 12-efficient-attention、deepseek/08-v4-memory | 成本图、掩码图、单层候选数实验、CSA/HCA 缓存图 | 精确引用和跨条款问题的模型表现需实测 |
| 混合专家 | 11-moe | 交互 | — |
| 线性注意力与混合架构 | 13-linear-hybrid | 交互 | — |
| 多模态结构 | 14-multimodal | 交互（切块）+ 静图（拼接） | — |
| 架构演进脉络 | 20-comparison | 静图（时间线） | 有新架构时补节点 |

## 推理部署（`docs/ai/llm-inference/`、`docs/ai/inference-engines/`）

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| Prefill 与 Decode | 02-prefill-decode | 交互 | — |
| KV 缓存与显存 | 03-kv-cache、04-memory-budget | 交互 | — |
| 带宽与算力瓶颈 | 06-gpu-roofline | 交互 | — |
| 连续批处理、抢占 | 09-continuous-batching | 交互 | — |
| PagedAttention、前缀缓存 | 08、10 | 交互 | — |
| 投机解码 | 15-speculative-decoding | 交互 + 静图 | 与 P/D 组合的支持情况随引擎版本更新 |
| 多卡并行 | 16-distributed | 交互 + 静图（专家分发） | — |
| P/D 分离与路由 | 17-pd-disaggregation（路由打分见 inference-engines/08） | 交互 | 缓存回传、路由、注意力与前馈分离已于 2026-11-30 补充；跟进 vLLM 回传开关与版本要求 |
| 各推理引擎 | inference-engines/01–09 | 静图 | 跟随版本更新 |
| 量化 | 14-quantization | 静图（两条路线对比） | — |
| 性能分析工具 | 20-benchmark | 静图 + CPU 示例 | GPU、多卡与推理服务的分析步骤待实机验证 |
| K8s 部署、GPU 切分与调度 | 21-production、inference-engines/08 | 静图 | 在 GPU 集群上验证配置；跟进 DRA 状态 |
| 实时服务多节点扩容（反向隧道接入、按会话准入、分级压测、滚动重启） | 21.1-scale-out-realtime-speech | 静图（接入结构、发声线程故障） | 发声部分多进程的尝试未通过启动检查，查清后补 GPU 与单线程 CPU 谁先到顶 |
| 卡间互联与存储网络 | model-training/08（16-distributed 链入） | 静图 | — |
| 端侧部署与模型格式 | 22-edge | 静图（转换链路） | 各链路待实机验证 |

## 语音技术（`docs/basic/acoustics/`）

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| 傅里叶变换与频谱 | fourier（01 篇链入） | 交互 | — |
| 降噪与增强 | noise-reduction | 静图 | — |
| VAD | vad/index、vad/silero-vad | 交互 + 静图 | 补 Silero 内部结构的一手说明 |
| 识别原理与 CTC | speech-recognition | 交互 + 静图（对齐路径） | — |
| 识别模型与微调 | asr-models、model-training/14、15 | 静图 | 跟随新模型更新 |
| 说话人与语音鉴伪 | speaker | 交互 | — |
| 语音合成与编解码 | speech-synthesis | 交互 + 静图 | — |
| 对话打断与全双工 | voice-interaction | 交互 + 静图 | 复核原表中其他全双工产品的描述 |

## 训练、应用与研发实践

| 主题 | 归属模块 | 状态 | 下一步 |
| --- | --- | --- | --- |
| 分布式训练 | model-training/08 | 静图（含 MoE 训练） | — |
| 强化学习训练 | model-training/12 | 静图 | 跟随工程进展更新 |
| Agent 框架、研发范式、Skill | ai/vibe-coding、ai/coding-agent-series、ai/skill | 静图 | 按新材料补充 |

## 其他工程主题

| 主题 | 归属文章 | 状态 | 下一步 |
| --- | --- | --- | --- |
| WebRTC | basic/protocol/webrtc | 静图 + 回环示例 | 跨网络与中继场景待实测 |
| 异地组网 | network-proxy/mesh-networking | 静图 | 配置与命令待实测 |
| 认证与授权（OAuth 2.0、OIDC、令牌、单点登录） | design/auth（wechat 只讲微信自己的参数与审批） | 静图 + 外链课程实验 | OAuth 2.1 与 MCP 授权规范更新时核对；图示由 `.maintenance/auth-series/diagrams.mjs` 生成 |
| 支付链路 | design/architecture/payment-flow（wechat/wechat-pay 链入） | 静图 | 清算与结算定义待补权威出处 |
| 项目经验：AI 代人操作的权限设计 | design/architecture/agent-permissions | 静图 | 重新授权、代码仓库真实账号、对话防护的线上验证有结果后更新 |
| 项目经验：AI 原生统一授权与协作平台（架构、演进、反馈闭环、弯路） | design/architecture/ai-collaboration-platform | 静图 | 反馈闭环端到端指标、事件合并与订阅页有结果后更新 |
| AI 原生协作平台的设计方法（身份委托、能力目录、确认、规则检查） | ai/engineering/ai-native-platform | 静图 | 与项目经验页同步；新的设计调整先改项目页再提炼到这里 |
| Java 在线诊断（Arthas） | devlanguage/java/jvm/arthas | 静图（macOS 实跑） | Linux、容器与 redefine 待实测 |
| 容器工具 | container | 已有基础内容 | 按需补 |
| 模型生成可编辑图形（Forma、Unlimited SVG） | latest-tech/editable-graphics | 静图 + 实测对比图 | 齿轮渲染图待额度恢复后续写；Mac 本地推理未跑通；Forma 配套引擎未测 |
| 显卡与 AI 加速卡 | gpu/ | 静图 + 型号和规格对比 | 按公开产品目录更新代际与型号状态；实际采购、兼容性和性能需实测 |

## 当前待办

2026-11-30 完成一轮补充后，剩下的多是需要实机或新资料的事项，见各行“下一步”。跟随版本更新的内容（推理引擎、识别模型、训练工程、研发实践）在有新材料时处理。
