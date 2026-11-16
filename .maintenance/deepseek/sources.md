# DeepSeek 系列事实核对

核对日期：2026-11-16。正文区分历史配置快照、官方公布结果、教学复算和实际运行证据。以下只保存来源定位与结论，不保存第三方全文。

## 架构与训练

| 范围 | 一手来源与站内已有核对记录 | 本次采用的结论与边界 |
| --- | --- | --- |
| V2/V3、MLA、MoE、MTP、FP8 | https://github.com/deepseek-ai/DeepSeek-V3 ；https://arxiv.org/abs/2405.04434 ；https://arxiv.org/abs/2412.19437 ；`.maintenance/llm-architecture/research/facts-families-b.md` | V3 主干 61 层、7168 维；MLA 512+64；256 路由专家选 8；1 共享专家；MTP 额外模块与存储元素分开计数。V2/V3 参数细节沿用 2026-10-28 的配置核对，V3 README 本次回读。 |
| 稀疏注意力 | https://arxiv.org/abs/2502.11089 ；https://github.com/deepseek-ai/DeepSeek-V3.2 ；上述架构核对记录 | NSA 与 DSA 分开；Prefill 的位置对复杂度与单步 Decode 分开；保留索引器 RoPE 布局纠错。raw README 的标题实际为 V3.2-Exp，不把它当作正式版全部配置的独立确认。 |
| R1/GRPO | https://github.com/deepseek-ai/DeepSeek-R1 ；https://arxiv.org/abs/2402.03300 ；https://arxiv.org/html/2501.12948v2 ；`.maintenance/model-training/research/facts-posttrain.md` | R1 README 本次回读；四阶段、蒸馏与论文修订版参数沿用站内核对。全组同分仅代表奖励优势为零，KL 等目标仍可能更新。 |
| TRL | https://huggingface.co/docs/trl/grpo_trainer ；同上后训练核对记录 | 默认值限定 TRL v1.16 快照；本次只运行纯 Python 奖励函数，没有安装 TRL 或执行训练。 |
| V4 | https://api-docs.deepseek.com/news/news260424 ；https://api-docs.deepseek.com/news/news260813 ；Transformers `models/deepseek_v4/modeling_deepseek_v4.py` | 本次回读预览发布页与当前实现片段，详细配置限定 2026-10/Transformers 5.21.0 快照。当前源码位置分量排列与旧记录不同，因此正文不固定写前/后 64 维。8 月正式发布日沿用既有记录。 |
| V4.1 | https://api-docs.deepseek.com/news/news260910 | 本次确认 CED、552B、输入激活 8B/输出 16B、原生视觉及旧 API 名称临时路由。模型卡/config 获取未成功，未把未核对的细节展开成确定结构。 |
| Engram | https://github.com/deepseek-ai/Engram | 确定寻址的条件记忆，与 MoE 条件计算、外部检索分开；公开演示模拟部分主干部件。不能据此断言任意 V4.1 检查点的具体集成参数。 |

## 系统与工具

| 来源 | 本次回读结论 |
| --- | --- |
| https://github.com/deepseek-ai/DualPipe | 双向流水线；实际模块需要实现 `overlapped_forward_backward`，调度时间表不能代替真实计算/通信重叠。 |
| https://github.com/deepseek-ai/FlashMLA | 2026-09-30 变更移除 Hopper 及 V3/V3.2/V4.0，KV 格式变化；旧模型需要兼容提交，README 给出的历史提交为 `ba89a3466e9470ad08ab39738d4e7bb66989e1e7`。正文不推荐直接安装当前主分支。 |
| https://github.com/deepseek-ai/DeepGEMM | 分组专家 GEMM、索引器与其他内核；SM90/SM100 的缩放布局要求不同。 |
| https://github.com/deepseek-ai/DeepEP | V2.5 移除 V1/NVSHMEM，使用 EPBuffer；部分能力为实验性，通信仍消耗设备资源。 |
| https://github.com/deepseek-ai/DeepInfer | 离线推理；公开模型 V4.1-Flash；NVIDIA SM100/Ascend 950；DSpark 默认最长草稿 5；有界重放保留 140 为特定配置，需覆盖窗口与回退；完整服务缓存、负载均衡等另需提供。未在目标设备构建或压测。 |
| https://github.com/deepseek-ai/deepseek-harness 及 `/blob/master/SAFETY.md` | 开发者预览，未经安全审计；工具/模型/循环插件化，Agent Teams 显式启用。未安装 npm 包，未核验依赖漏洞，不提供生产可用承诺。 |

## 数字与证据

纯 Python 复算：V3 KV 70,272 B/token；10 万 token 7.0272 GB；路由专家总量 653,908,770,816；每 token 路由专家 20,434,649,088；256 选 8 为 409,663,695,276,000；32 token 均匀独立路由覆盖率 0.6379。

主模型参数 671,026,404,352，加 14,848 个均衡偏置为 671,026,419,200；MTP 独有参数 11,610,067,968，检查点部分 13,463,426,304；合计 684,489,845,504。37.55B 与官方另一处 36.7B 的差异尚未确定具体统计原因，正文没有武断归因。

V3.2 与 V4-Pro 长期缓存元素增长率分别为 42,944、4,924，比例约 11.5%；不含不同精度、固定窗口与其他状态，因此不当作显存实测。

第 06 篇奖励函数运行结果 `[1.0, 0.0, 0.0, 0.0]`，依次覆盖正确答案、错误数字、重复且非法答案标签、缺少答案。第 12 篇复算脚本通过。以上没有证明模型训练、GPU/NPU 性能或在线服务可用性。
