# 百万上下文短路线（2026-12-09）

轩辕的编程宇宙的[第六集](https://www.bilibili.com/video/BV1ukno6YEsF/)长 17 分 20 秒。视频详情列出的《AI大模型底层技术原理》六集依次讲神经网络、词向量到 Transformer、Transformer、KV Cache、Prompt Cache、百万上下文。核对合集元数据、第四至六集公开预览关键帧与[配套教程第 26 课](https://www.xuanyuancode.com/ai-llm/lessons/tf-07-sparse)，公开视频接口未返回字幕，未作逐句转录。

第六集用多个观察者和成组共享的画面区别查询头与缓存，后半段把压窄单个位置和跨位置压缩区分开。第四集画出逐层 KV 复用，第五集转到请求之间的相同前缀。采用“先数历史记录，再改变读取范围”的讲法；正文用手册一般条款和住院例外另写案例，保留原视频链接。架构 05、06、12 及 DeepSeek 08 已覆盖机制，推理 03、10 已覆盖两类缓存，保留既有篇号与分工，仅在架构导读中串联。

- [GQA 论文](https://arxiv.org/abs/2305.13245)及既有 facts-layer 记录。固定每头宽度和层数，32 个查询头分别配 32、8、1 组 KV；共享键下两个查询得到 (3,1) 与 (1,3)。128 KiB × 1,000,000 / 1,048,576 KiB/GiB = 122.0703125 GiB，属于外推的单请求净 KV。
- [V3.2 配置](https://huggingface.co/deepseek-ai/DeepSeek-V3.2/blob/main/config.json)和 [V4-Flash 配置](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/main/config.json)本次经镜像读取。前者 index_topk=2048、kv_lora_rank=512、qk_rope_head_dim=64；后者窗口 128、index_topk=512，compress_ratios 包含 0、4、128，max_position_embeddings=1048576。重叠压缩窗口的实现见同目录 facts-families-b 的 V4 记录。
- 实验固定同一查询、同一层的四处线索和示意顺序，只改变主注意力的候选集合。计数为 1、1、2、2 条证据。无模型推理、准确率或加速测试。
- 独立模拟新手审稿复算点积与缓存单位，指出例外本身已能回答单一的是非题、压缩步长与窗口宽度易混、预填充与单步索引复杂度口径需分开。已按三项修改。未组织真实读者试读。
