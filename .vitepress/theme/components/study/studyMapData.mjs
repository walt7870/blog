// 学习地图数据：每一站的问题、过程示意、动画页与对应章节。
export const lines = [
 {
  "id": "model",
  "name": "模型线",
  "goal": "先认识模型长什么样",
  "tone": "violet",
  "stations": [
   {
    "id": "backbone",
    "name": "Transformer 骨架",
    "ask": "一句话进去，下一个字是怎么出来的？",
    "flow": [
     "文字",
     "切成 token",
     "层层加工",
     "猜下一个"
    ],
    "chapters": [
     {
      "text": "01. Transformer：大模型共同的骨架",
      "link": "/docs/ai/llm-architecture/01-transformer"
     },
     {
      "text": "03. 全景：从一句话到下一个 token",
      "link": "/docs/ai/llm-architecture/03-overview"
     },
     {
      "text": "04. 分词与词嵌入：文字怎样变成向量",
      "link": "/docs/ai/llm-architecture/04-tokenizer-embedding"
     },
     {
      "text": "08. 残差连接与归一化",
      "link": "/docs/ai/llm-architecture/08-residual-norm"
     },
     {
      "text": "10. 输出层与解码：从 logits 到文字",
      "link": "/docs/ai/llm-architecture/10-output-decoding"
     }
    ],
    "page": {
     "text": "Transformer 怎样生成下一个字",
     "link": "/docs/ai/study-map/backbone"
    }
   },
   {
    "id": "attention",
    "name": "注意力",
    "ask": "每个词该看上下文里的谁？",
    "flow": [
     "当前词",
     "和每个词打分",
     "按分数取信息",
     "新的表示"
    ],
    "chapters": [
     {
      "text": "05. 注意力：每个 token 怎样看上下文",
      "link": "/docs/ai/llm-architecture/05-attention"
     },
     {
      "text": "06. 多头注意力与 KV 头：MHA、MQA、GQA、MLA",
      "link": "/docs/ai/llm-architecture/06-multi-head"
     },
     {
      "text": "09. 位置编码：RoPE 与长上下文",
      "link": "/docs/ai/llm-architecture/09-position"
     },
     {
      "text": "12. 长上下文与高效注意力：整本手册放进上下文要付什么代价",
      "link": "/docs/ai/llm-architecture/12-efficient-attention"
     },
     {
      "text": "13. 线性注意力、状态空间模型与混合架构：用固定大小的状态代替 KV Cache",
      "link": "/docs/ai/llm-architecture/13-linear-hybrid"
     }
    ],
    "page": {
     "text": "注意力：每个词看向哪里",
     "link": "/docs/ai/study-map/attention"
    }
   },
   {
    "id": "modern",
    "name": "主流结构与多模态",
    "ask": "今天的模型在骨架上改了什么？",
    "flow": [
     "图像 / 声音",
     "变成 token",
     "混合专家",
     "输出"
    ],
    "chapters": [
     {
      "text": "11. 混合专家 MoE：总参数与激活参数",
      "link": "/docs/ai/llm-architecture/11-moe"
     },
     {
      "text": "14. 多模态大模型的结构：图像和语音怎样变成 token",
      "link": "/docs/ai/llm-architecture/14-multimodal"
     },
     {
      "text": "20. 主流架构对比与演进趋势",
      "link": "/docs/ai/llm-architecture/20-comparison"
     }
    ],
    "page": {
     "text": "混合专家与多模态",
     "link": "/docs/ai/study-map/modern"
    }
   }
  ]
 },
 {
  "id": "infer",
  "name": "推理线",
  "goal": "再看怎样跑得又快又省",
  "tone": "blue",
  "stations": [
   {
    "id": "basic",
    "name": "读题与作答",
    "ask": "为什么第一个字慢，后面一个个蹦？",
    "flow": [
     "整段提示词",
     "一次读完",
     "逐字生成",
     "直到结束"
    ],
    "chapters": [
     {
      "text": "01. 推理系统的分工",
      "link": "/docs/ai/llm-inference/01-inference-system"
     },
     {
      "text": "02. 自回归生成：Prefill 与 Decode",
      "link": "/docs/ai/llm-inference/02-prefill-decode"
     },
     {
      "text": "05. 衡量快慢：TTFT、TPOT 与 Goodput",
      "link": "/docs/ai/llm-inference/05-metrics"
     },
     {
      "text": "07. 一个请求的全链路",
      "link": "/docs/ai/llm-inference/07-request-path"
     }
    ],
    "page": {
     "text": "读题与作答：Prefill 和 Decode",
     "link": "/docs/ai/study-map/basic"
    }
   },
   {
    "id": "kv",
    "name": "KV 缓存与显存",
    "ask": "算过的东西，怎样不再算第二遍？",
    "flow": [
     "新 token",
     "查旧缓存",
     "只算新的一格",
     "缓存变长"
    ],
    "chapters": [
     {
      "text": "03. KV Cache：用显存换计算",
      "link": "/docs/ai/llm-inference/03-kv-cache"
     },
     {
      "text": "04. 显存账本：权重、KV 与工作区",
      "link": "/docs/ai/llm-inference/04-memory-budget"
     },
     {
      "text": "08. PagedAttention：把 KV Cache 分页管理",
      "link": "/docs/ai/llm-inference/08-paged-attention"
     },
     {
      "text": "10. 前缀缓存与 RadixAttention",
      "link": "/docs/ai/llm-inference/10-prefix-cache"
     }
    ],
    "page": {
     "text": "KV 缓存：算过的不再算",
     "link": "/docs/ai/study-map/kv"
    }
   },
   {
    "id": "sched",
    "name": "调度与算子",
    "ask": "很多请求一起来，GPU 怎么排队？",
    "flow": [
     "请求到达",
     "拼成一批",
     "完成就退出",
     "空位立刻补上"
    ],
    "chapters": [
     {
      "text": "09. 连续批处理与调度",
      "link": "/docs/ai/llm-inference/09-continuous-batching"
     },
     {
      "text": "11. 分块预填充与统一调度",
      "link": "/docs/ai/llm-inference/11-chunked-prefill"
     },
     {
      "text": "12. 注意力算子、算子融合与 CUDA Graph",
      "link": "/docs/ai/llm-inference/12-attention-kernels"
     },
     {
      "text": "15. 投机解码：先猜后验，一步推进多个 token",
      "link": "/docs/ai/llm-inference/15-speculative-decoding"
     }
    ],
    "page": {
     "text": "调度：空位怎样不闲着",
     "link": "/docs/ai/study-map/sched"
    }
   },
   {
    "id": "pd",
    "name": "P/D 分离与路由",
    "ask": "读题和作答能不能分给不同机器？",
    "flow": [
     "路由选机器",
     "P 机读题",
     "搬运缓存",
     "D 机作答"
    ],
    "chapters": [
     {
      "text": "17. P/D 分离：读题和答题放在不同的机器上",
      "link": "/docs/ai/llm-inference/17-pd-disaggregation"
     }
    ],
    "page": {
     "text": "P/D 分离与请求路由",
     "link": "/docs/ai/study-map/pd"
    }
   },
   {
    "id": "engine",
    "name": "推理引擎",
    "ask": "引擎怎样分配缓存，决定谁让位？",
    "flow": [
     "请求排队",
     "按块分缓存",
     "算一轮",
     "归还或暂停让位"
    ],
    "chapters": [
     {
      "text": "13. 读一个最小推理引擎：nano-vllm",
      "link": "/docs/ai/llm-inference/13-nano-vllm"
     },
     {
      "text": "18. vLLM 与 SGLang：引擎怎样组织这些技术",
      "link": "/docs/ai/llm-inference/18-vllm-sglang"
     },
     {
      "text": "推理引擎与框架",
      "link": "/docs/ai/inference-engines/"
     }
    ],
    "page": {
     "text": "推理引擎里发生了什么",
     "link": "/docs/ai/study-map/engine"
    }
   },
   {
    "id": "parallel",
    "name": "多卡并行与 MoE",
    "ask": "一张卡装不下，怎么切？",
    "flow": [
     "大模型",
     "按层 / 张量 / 专家切",
     "多卡通信",
     "合并结果"
    ],
    "chapters": [
     {
      "text": "16. 分布式推理：TP、PP、DP 与 EP",
      "link": "/docs/ai/llm-inference/16-distributed"
     },
     {
      "text": "11. 混合专家 MoE：总参数与激活参数",
      "link": "/docs/ai/llm-architecture/11-moe"
     }
    ],
    "page": {
     "text": "多卡并行怎么切",
     "link": "/docs/ai/study-map/parallel"
    }
   },
   {
    "id": "cluster",
    "name": "硬件与集群",
    "ask": "瓶颈在算力还是带宽？",
    "flow": [
     "GPU 带宽与算力",
     "压测定位",
     "量化与优化",
     "上集群"
    ],
    "chapters": [
     {
      "text": "06. GPU 与 Roofline：Decode 为什么打不满算力",
      "link": "/docs/ai/llm-inference/06-gpu-roofline"
     },
     {
      "text": "14. 量化：让每一步搬更少的字节",
      "link": "/docs/ai/llm-inference/14-quantization"
     },
     {
      "text": "20. 性能测试与分析",
      "link": "/docs/ai/llm-inference/20-benchmark"
     },
     {
      "text": "21. 生产部署与运维",
      "link": "/docs/ai/llm-inference/21-production"
     },
     {
      "text": "22. 端侧推理：在手机和笔记本上运行模型",
      "link": "/docs/ai/llm-inference/22-edge"
     }
    ],
    "page": {
     "text": "瓶颈在算力还是带宽",
     "link": "/docs/ai/study-map/cluster"
    }
   }
  ]
 },
 {
  "id": "speech",
  "name": "语音线",
  "goal": "从一段声波走到能对话",
  "tone": "green",
  "stations": [
   {
    "id": "signal",
    "name": "声音与频谱",
    "ask": "一段波形里，到底有哪些频率？",
    "flow": [
     "声波",
     "采样",
     "傅里叶变换",
     "频谱 / 时频图"
    ],
    "chapters": [
     {
      "text": "01. 声音与信号基础",
      "link": "/docs/basic/acoustics/sound-fundamentals"
     }
    ],
    "page": {
     "text": "傅里叶变换与频谱",
     "link": "/docs/basic/acoustics/fourier"
    }
   },
   {
    "id": "front",
    "name": "降噪与语音检测",
    "ask": "谁在说话，什么时候开始和结束？",
    "flow": [
     "麦克风",
     "消回声降噪",
     "判断有没有人声",
     "送去识别"
    ],
    "chapters": [
     {
      "text": "04. 降噪与前处理",
      "link": "/docs/basic/acoustics/noise-reduction"
     },
     {
      "text": "05. VAD 语音活动检测",
      "link": "/docs/basic/acoustics/vad/"
     }
    ],
    "page": {
     "text": "降噪与语音检测（VAD）",
     "link": "/docs/ai/study-map/front"
    }
   },
   {
    "id": "asr",
    "name": "语音识别",
    "ask": "声音怎样变成文字？",
    "flow": [
     "时频特征",
     "声学建模",
     "解码 + 热词",
     "文字"
    ],
    "chapters": [
     {
      "text": "08. 语音识别原理",
      "link": "/docs/basic/acoustics/speech-recognition"
     },
     {
      "text": "09. 主流识别模型",
      "link": "/docs/basic/acoustics/asr-models"
     },
     {
      "text": "语音识别模型训练",
      "link": "/docs/ai/model-training/14-asr-training"
     }
    ],
    "page": {
     "text": "声音怎样变成文字",
     "link": "/docs/ai/study-map/asr"
    }
   },
   {
    "id": "tts",
    "name": "语音合成与编解码",
    "ask": "文字怎样变回自然的声音？",
    "flow": [
     "文字",
     "声学表示",
     "声码器 / 解码器",
     "波形"
    ],
    "chapters": [
     {
      "text": "11. 语音合成",
      "link": "/docs/basic/acoustics/speech-synthesis"
     },
     {
      "text": "语音合成模型训练",
      "link": "/docs/ai/model-training/16-tts-training"
     }
    ],
    "page": {
     "text": "语音合成与神经编解码",
     "link": "/docs/ai/study-map/tts"
    }
   },
   {
    "id": "talk",
    "name": "实时对话与鉴伪",
    "ask": "怎样边听边说，又怎样分辨真假？",
    "flow": [
     "持续收音",
     "理解",
     "边生成边播放",
     "随时可打断"
    ],
    "chapters": [
     {
      "text": "10. 说话人识别与分离",
      "link": "/docs/basic/acoustics/speaker"
     },
     {
      "text": "流式语音系统技术实践",
      "link": "/docs/ai/speech-engineering/index"
     }
    ],
    "page": {
     "text": "实时对话与语音鉴伪",
     "link": "/docs/ai/study-map/talk"
    }
   }
  ]
 }
]
