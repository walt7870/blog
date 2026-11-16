# DeepSeek 内容整理记录

日期：2026-11-16。正式目录 `docs/ai/deepseek/`，导读 + 12 篇。

## 范围与抽取原则

初始关键词盘点命中 36 个 Markdown 文件，详见 `inventory.json`。盘点包括 DeepSeek、MLA、MoE、MTP、GRPO、DSA 等相关词，命中数量不是全文审查数量。核心原文（DeepSeek 架构长文、DeepInfer、Harness）及相关技术段落用于提取；新系列 13 页完成正文连读与术语、案例、数字、边界检查。其他模型的横向对照、框架支持清单和通用推导保留原专题，通过链接承接。

未把站内所有 DeepSeek 字样机械删除。旧架构 17 号页面保留 11 个标题锚点，15 号兼容入口继续到 17 号；DeepInfer/Harness 保留旧地址跳转并传递 hash。原有未提交的 DeepInfer 内容纳入本系列，相关交互组件与资源保留。

## 章节与问题

| 篇目 | 改造目的 |
| --- | --- |
| [01. DeepSeek 的版本与技术演进](../../docs/ai/deepseek/01-evolution.md) | 先区分结构、训练和运行软件，避免蒸馏学生套用教师配置 |
| [02. MLA：把 KV 缓存压成潜向量](../../docs/ai/deepseek/02-mla.md) | 从缓存写入、读取与矩阵吸收解释空间/计算取舍 |
| [03. DeepSeekMoE：细粒度专家、路由与参数账](../../docs/ai/deepseek/03-moe.md) | 把细粒度、共享、分组路由、均衡及参数账连起来 |
| [04. MTP：多 token 预测与投机解码](../../docs/ai/deepseek/04-mtp.md) | 分开训练目标、推理草稿、接受回退与检查点存储 |
| [05. FP8 与训练工程：精度、通信和 DualPipe](../../docs/ai/deepseek/05-training-systems.md) | 用分块数值与微批次解释精度、通信和流水线 |
| [06. R1 与 GRPO：推理能力怎样训练出来](../../docs/ai/deepseek/06-r1-grpo.md) | 用可执行奖励例子解释组内比较、R1 阶段与蒸馏 |
| [07. NSA 与 DSA：长上下文怎样少算一些位置](../../docs/ai/deepseek/07-sparse-attention.md) | 分开 NSA/DSA、Prefill/Decode，说明索引器训练和漏检 |
| [08. V4 与 V4.1：压缩注意力、mHC 和条件记忆](../../docs/ai/deepseek/08-v4-memory.md) | 分开压缩缓存、残差混合、输入输出计算与条件记忆 |
| [09. 推理系统：并行、算子与版本边界](../../docs/ai/deepseek/09-inference-systems.md) | 解释请求缓存、专家设备和算子版本之间的依赖 |
| [10. DeepInfer：大模型怎样在加速卡上运行](../../docs/ai/deepseek/10-deepinfer.md) | 迁移交互导读并补齐 DSpark、有界重放与服务边界 |
| [11. DeepSeek Harness：让模型连接工具与工作环境](../../docs/ai/deepseek/11-harness.md) | 迁移工具运行框架，保留反馈演示和权限执行边界 |
| [12. 读懂检查点：配置、参数与验证](../../docs/ai/deepseek/12-inspection.md) | 从检查点身份一路到可复算数字和真实任务验收 |

## 图示与资源

新增 7 张独立 SVG，源稿 `diagrams.mjs`，输出 `public/ai/deepseek/`。沿用项目 svg-kit 的字体/配色，图只描述逻辑数据与参数关系。总览中的推理引擎是通用逻辑位置，不暗示 DeepInfer 当前支持所有历史模型。推理并行图对线路交叉设置跨线弧，汇总输出不穿过专家节点。

MLA、路由、参数比例、DSA、V4 压缩、GRPO 复用既有图；DeepInfer 保留桌面与手机图源，Harness 保留局部滚动详图。迁移入口不添加图：职责仅为保留 URL/锚点并引导读者进入新系列。

## 验收记录

见 `validation.md`。构建与静态链接检查不代替浏览器交互、真实读者试读或模型硬件实测。所有数字与来源边界见 `sources.md`。

## 工作区边界

发布使用保留 Git 历史的隔离工作树，只纳入本专题文件和线上已有资源；具体提交与发布结果见发布记录。工作区原有阅读、基础训练交互、作品集、网络代理、最新技术等改动保持原样；导航共享文件只添加本专题树和修改本专题指向，不将其他会话改动记为本次完成。
