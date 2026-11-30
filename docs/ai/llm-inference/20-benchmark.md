<script setup>
import { withBase } from 'vitepress'
</script>

# 20. 性能测试与分析

前面每一篇都在说“某项优化能让某个指标变好”。这一篇回答怎样证明：怎样做一次有解释力的压测，怎样找到吞吐与延迟的拐点，怎样用分析工具定位瓶颈，以及怎样防止升级后性能悄悄退化。读完你应该能设计一组对照实验，留下可复现的记录；能用 torch.profiler 给一段训练或推理代码分段计时，看懂汇总表；并把一次性能变化归因到具体的机制上，而不是只得到“快了 20%”这样一个数字。后半部分的分析工具对训练脚本同样适用。

## 先固定条件，再改变一个因素

性能测试最常见的问题不是工具不对，而是**条件不一致**：两次测试用的模型版本、对话模板、输出长度、并发方式不同，得出的“提升”无法解释。

一次可复现的测试，至少要记录这些信息：

```yaml
model: 模型标识与版本
template: 对话模板与分词器版本
engine: 引擎名称与精确版本、镜像摘要
device: GPU 型号、数量、显存、互联方式
software: 驱动、CUDA 版本、注意力后端
precision: 权重、激活、KV 的数据类型
limits: 最大上下文、max_num_seqs、token 预算
generation: 温度、top_p、max_tokens、停止条件、是否开启思考模式
cache: 前缀缓存冷热状态
load: 输入输出长度分布、并发数或请求到达率
quality: 固定的质量样本与通过情况
```

然后每次只改变一个因素。比如比较两个引擎，就保持模型、精度、负载完全相同；评估 FP8 KV，就只改 `--kv-cache-dtype` 这一项。

![同一个请求的客户端计时与服务端分段定位](/ai/inference-series/measurement-path.svg)

## 先确认回答对，再测快不快

压测之前，先发几个请求，确认输出正常：

```bash
curl --fail http://127.0.0.1:8000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model": "Qwen/Qwen3-8B",
       "messages": [{"role": "user", "content": "用三句话解释 KV cache。"}],
       "max_tokens": 256, "temperature": 0, "stream": true}'
```

检查回答是否完整、结束原因是正常停止还是被长度截断、思考内容和正文是否分开。Qwen3 这类模型默认会先输出一段思考过程，开不开思考模式，输出长度可能差好几倍。如果两组对比的输出长度不同，速度比较就没有意义。

## 用 vLLM 自带的压测工具

vLLM 提供了 `vllm bench serve` 命令，可以对任何兼容 OpenAI 接口的服务（包括 SGLang）发起压测：

```bash
vllm bench serve \
  --model Qwen/Qwen3-8B \
  --dataset-name random --random-input-len 2000 --random-output-len 200 \
  --num-prompts 200 --max-concurrency 16 \
  --percentile-metrics ttft,tpot,itl,e2el --metric-percentiles 50,95,99
```

它报告的几个指标和第 5 篇的定义一一对应：

- **TTFT**：首 token 延迟。
- **TPOT**：每个请求的 `(端到端延迟 − TTFT) ÷ (输出 token 数 − 1)`，排除了第一个 token。
- **ITL**：所有请求所有相邻两次流式返回之间的间隔，汇总成分布，能看出偶发的长停顿。
- **E2EL**：端到端延迟。

还可以用 `--goodput ttft:1000 tpot:50` 这样的参数直接统计满足 SLO 的有效吞吐。

需要注意，`random` 数据集用的是随机 token，不会触发前缀缓存，也不代表真实的输出长度分布。最终评估要用接近业务的数据：真实的系统提示、真实的输入长度分布、真实的输出长度。

如果只想测单个请求的首字和流式间隔，可以用这个只依赖 Python 标准库的小脚本。它按正文的第一个片段计算 TTFT，不会把思考内容误当成正文，并单独标出错误和截断：

<a :href="withBase('/ai/inference-series/measure_stream.py')" download>下载 measure_stream.py</a>

```bash
python measure_stream.py \
  --url http://127.0.0.1:8000/v1/chat/completions \
  --model Qwen/Qwen3-8B --prompt '用三句话解释 KV cache。' \
  --max-tokens 256 --requests 8 --concurrency 2
```

## 五组有解释力的实验

| 实验 | 固定什么 | 改变什么 | 观察什么 |
| --- | --- | --- | --- |
| 单请求基线 | 模型、精度、长度、采样 | 引擎或版本 | TTFT、TPOT、冷启动时间 |
| 冷热前缀 | 长文档 + 不同的问题 | 首次请求与重复前缀 | 命中 token 数、TTFT 的变化 |
| 并发扫描 | 输入输出长度分布 | 并发 1、2、4、8、16…… | 吞吐的拐点、P95/P99 延迟、抢占次数 |
| 长短混合 | 同一组请求 | 到达顺序、token 预算 | 正在生成的请求的 ITL 尖刺 |
| 单项优化 | 质量集与负载 | 量化、投机解码等一个开关 | 质量、显存、TTFT、TPOT、Goodput |

做缓存实验时，要分别测真正的冷请求（重启服务或清空缓存后）、完全重复的请求、共享文档换问题的请求。两个引擎比较时，一个是热缓存、另一个是冷缓存，结论就是错的。

## 找到吞吐与延迟的拐点

并发扫描是容量规划最重要的实验。把并发从 1 开始逐步加倍，每一档记录系统吞吐和延迟分位数，画成一张图：

![并发扫描示意：随着并发增加，吞吐先快速上升后趋于平缓，P99 延迟在拐点之后急剧上升](/ai/llm-inference/concurrency-sweep.svg)

典型的形状是：低并发时，吞吐随并发近似线性增长，延迟几乎不变（第 6 篇：Decode 访存受限，批变大几乎不增加步长）；接近某个点后，吞吐增长变慢，延迟开始明显上升（KV 读取占比变大、开始抢占、排队）；再往后，吞吐不再增长，延迟急剧恶化。

图中标出的**拐点**，就是在满足延迟目标的前提下这套部署的容量。错误率或尾延迟失控时就该停止加压，这个转折本身就是要找的容量信息。

## 两种发压方式

**固定并发**（闭环）：始终保持 N 个请求在途，完成一个再发一个。服务变慢时，发压也自然变慢。它适合观察“某个并发下的表现”，但会掩盖真实的排队问题。

**固定到达率**（开环）：按每秒 R 个请求的节奏发送，不管之前的请求有没有完成，可以用泊松分布模拟真实用户的随机到达。它能暴露系统扛不住时队列越来越长、延迟失控的情况，更接近线上。`vllm bench serve` 的 `--request-rate` 参数就是这种方式。

稳定状态下，可以用**利特尔定律**做一个交叉检查：系统内平均请求数 = 平均到达率 × 平均停留时间。比如每秒到达 10 个请求、每个平均停留 3 秒，系统里平均就有 30 个请求在途。如果你的并发上限是 16，这个负载必然会排队。

## 定位瓶颈：从现象到机制

压测告诉你“慢了”，分析告诉你“为什么慢”。先根据现象缩小范围：

| 现象 | 先拆解什么 | 下一步验证 |
| --- | --- | --- |
| 第一次很慢，之后正常 | 模型加载、编译、图录制、冷缓存 | 分别记录冷启动和热请求 |
| TTFT 高，出字正常 | 排队、分词、Prefill、对话模板 | 对比短输入和长输入，冷热前缀 |
| 生成中途偶尔停顿 | 长 Prefill 插入、抢占、CPU 空隙 | 长短混合实验，查看抢占计数 |
| 并发高时吞吐下降 | KV 容量、抢占重算、CPU 调度 | 降低并发，看缓存使用率和等待队列 |
| 量化后反而变慢 | 内核选择、反量化开销、批大小 | 查看启动日志里实际使用的内核 |
| 多卡反而变慢 | 卡间互联、通信占比 | 能放进单卡时做单卡对照 |
| 结构化输出出错 | Schema 支持、截断、与投机解码的组合 | 先关闭其他功能，用简单 Schema 逐项恢复 |

然后用工具看细节：

- **引擎指标。** vLLM 和 SGLang 都暴露 Prometheus 格式的指标：运行中和等待中的请求数、KV 缓存使用率、前缀命中率、抢占次数、TTFT 和 TPOT 的直方图。这是线上最先看的东西。
- **PyTorch Profiler。** 记录一小段时间里每个算子的耗时，GPU 上还能看到 CPU 和 GPU 两条时间线、哪些内核最久、内核之间有没有空隙。下一节动手跑一次。
- **Nsight Systems。** NVIDIA 的系统级分析工具，能看到 CUDA 内核、内存拷贝、NCCL 通信和 CPU 线程在时间轴上的关系，适合定位“GPU 在等什么”。
- **Nsight Compute。** 针对单个内核的深入分析，能看到它的算术强度、带宽利用率，落在 Roofline 的哪个位置。

分析时要把客户端观察到的时间和服务端日志对应起来，用请求 ID 串起来。只看一个“GPU 利用率”数字，分不清是在排队、在计算还是在传输。`nvidia-smi` 显示的 GPU 利用率只表示“这段时间里有内核在运行”，不表示算力被用满，Decode 时它可能显示 100%，实际算力利用率只有个位数。

## 动手看一次：torch.profiler

假设一个训练脚本比预期慢。可能是读数据慢，也可能是前向、反向或参数更新慢，只看总耗时分不出来。**torch.profiler** 记录一段时间里调用过的算子（`aten::mm` 是矩阵乘法这一类 PyTorch 底层操作）及其耗时。再用 `record_function` 给自己的代码段起名，结果里就能按“读数据、前向、反向”来看。

记录本身有开销，轨迹文件也增长得很快，所以训练时只录中间几步。下图是下面例子用的采样安排，看每一步处于哪种状态。

![第 0 步跳过，第 1 步预热且结果丢弃，第 2 到 4 步记录并在结束时导出，之后不再记录](/ai/llm-inference/profiler-window.svg)

开头几步常混着初始化和首次分配，`wait` 把它们让过去；`warmup` 吸收 profiler 刚启动时的额外开销；只有 `active` 的数据留下来。代码骨架是这样：

```python
from torch.profiler import profile, ProfilerActivity, record_function, schedule

with profile(activities=[ProfilerActivity.CPU],
             schedule=schedule(wait=1, warmup=1, active=3, repeat=1),
             on_trace_ready=lambda p: p.export_chrome_trace("train_trace.json")) as prof:
    for _ in range(5):
        with record_function("data"):
            batch = load_batch()
        with record_function("forward"):
            loss = compute_loss(model, batch)
        with record_function("backward"):
            loss.backward()
        with record_function("optimizer"):
            optimizer.step()
            optimizer.zero_grad()
        prof.step()          # 漏掉这一行，采样安排不会前进

print(prof.key_averages().table(sort_by="self_cpu_time_total", row_limit=8))
```

<a :href="withBase('/ai/llm-inference/profile_demo.py')" download>下载 profile_demo.py</a> 是一份不需要下载模型和数据的完整版本：两层带注意力的小网络，“读数据”用生成随机数加 `sleep(0.2)` 模拟。在自己的虚拟环境里运行：

```bash
python3 -m venv .venv && .venv/bin/pip install torch
.venv/bin/python profile_demo.py train               # 数据读取故意很慢
.venv/bin/python profile_demo.py train --fast-data   # 去掉 sleep
.venv/bin/python profile_demo.py infer
```

下面的结果在一台 Apple M4 笔记本上用 CPU 实测（macOS，Python 3.12.14，PyTorch 2.15.0，限定 4 线程，在隔离虚拟环境中运行），每种情况跑 5 次，列出范围。

**训练：先看分段。** 三个记录步的合计耗时：

| 阶段 | 数据慢 | 去掉 sleep |
| --- | --- | --- |
| data | 652—662 ms | 约 21 ms |
| forward | 51—64 ms | 约 37 ms |
| backward | 70—86 ms | 64—67 ms |
| optimizer | 16—23 ms | 15—17 ms |

数据慢时 `data` 占了大约八成。这时换更快的算子几乎没有用，应该先处理读取：多进程加载、预取、提前分词。去掉 `sleep` 后 `data` 仍有约 21 ms，那是生成随机张量本身的开销。

汇总表里有两列时间容易混淆。**CPU total** 包含它调用的子操作，**Self CPU** 只算自己。某次运行中 `data` 一行的 CPU total 是 657.6 ms，Self CPU 是 615.5 ms，差的部分记在它内部的 `aten::normal_` 等操作上。找最耗时的算子按 Self 排序，看某个阶段一共多久看 total。

同一台机器后台任务较多时，这个脚本也跑出过计算阶段慢好几倍的结果。比较之前先看机器是否空闲，重复多次，报告范围。

**推理：再看一步里在做什么。** `infer` 模式先处理 1024 个 token（prefill），再逐个处理 32 个 token（decode），打开了 `record_shapes` 和 `with_flops`：

| 阶段 | 耗时 | 矩阵乘法计算量 |
| --- | --- | --- |
| prefill，1 次、1024 个 token | 16—19 ms | 约 12.9 GFLOP |
| decode，32 次、每次 1 个 token | 29—33 ms | 约 0.40 GFLOP |

表里的 `Total MFLOPs` 列给出全程合计 13,288，上表按两段的 token 数拆开。decode 的矩阵乘法量只有 prefill 的 1/32，耗时却更长，所以时间不能只按计算量估：每次只处理一个 token，同样要调用一遍所有算子、读一遍权重，还要搬运缓存。汇总表里还有一行值得注意：`aten::cat` 调用 128 次，占 Self CPU 约两成。它来自 decode 每一步把新的 K、V 拼到旧缓存后面，**每拼一次就复制一遍整个缓存**。推理引擎预先分好固定大小的显存块、往里写（[第 8 篇](./08-paged-attention.md)），其中一个好处就是不做这种复制。

`with_flops` 用公式估算矩阵乘法和二维卷积，注意力算子那一行显示 `--`，所以上面的计算量不含注意力本身。这组 CPU 数字说明的是读表方法，GPU 上两个阶段的耗时比例和瓶颈要在 GPU 上另测（原理见[第 6 篇](./06-gpu-roofline.md)）。

脚本导出的 `train_trace.json`、`infer_trace.json` 是时间线文件，拖进 [Perfetto](https://ui.perfetto.dev/) 可以逐段放大，看各阶段的先后和空隙。轨迹里可能带有路径、模块名和张量形状，上传到任何在线工具前先确认内部规定。接口说明见 [torch.profiler 文档](https://docs.pytorch.org/docs/2.15/profiler.html)。

## 换到 GPU、多卡和推理服务

本节命令按官方文档整理，**没有在 GPU 上实测**。

**单卡训练。** `activities` 加上 `ProfilerActivity.CUDA`，汇总表按 `self_cuda_time_total` 排序。GPU 内核是异步执行的，CPU 一侧某一段很短，只说明任务很快派发出去了，要在时间线上看 GPU 实际忙到什么时候。

**多卡训练。** 每个进程各录各的。把 `on_trace_ready` 换成 `torch.profiler.tensorboard_trace_handler("./traces")`，它按“主机名_进程号”给文件命名，多个进程可以写进同一目录。注意手动调用 `export_chrome_trace` 时，只能导出采样安排里最后一轮的数据。对照时间线时先看这几种形状：

| 时间线上看到的 | 常见原因 | 下一步 |
| --- | --- | --- |
| 每步开头 GPU 空着，CPU 在读数据 | 数据加载跟不上 | 单独测加载速度，调整进程数和预取 |
| 集合通信条很长，同时没有计算内核 | 通信没和计算重叠，或链路慢 | 核对并行切法和[互联拓扑](../model-training/08-distributed.md) |
| 多数卡早早进入通信等待，某一张卡很晚才到 | 掉队：这张卡数据更长、硬件降频或链路异常 | 按卡对比同一步的计算时长 |
| 大量很短的内核，中间都是缝 | CPU 派发慢，或代码里频繁同步（如反复 `.item()`） | 看缝隙处 CPU 在执行什么 |

**显存。** 想知道显存是谁占的、什么时候涨上去的，用 PyTorch 的[显存快照](https://docs.pytorch.org/docs/2.15/torch_cuda_memory.html)，生成的文件拖到 [pytorch.org/memory_viz](https://pytorch.org/memory_viz) 查看：

```python
torch.cuda.memory._record_memory_history()
train_a_few_steps()
torch.cuda.memory._dump_snapshot("my_snapshot.pickle")
```

它默认只看得到经过 PyTorch 分配器的 CUDA 显存。NCCL 等库自己申请的部分不在里面，所以快照合计会小于 `nvidia-smi` 的读数。接口名带下划线，换版本时对照该版本文档。

**Nsight Systems** 从系统层面录制，Python 之外的 CUDA 内核、NCCL 通信、操作系统调用都能放在一条时间轴上。基本用法是把原来的启动命令放到后面：

```bash
nsys profile --trace=cuda,nvtx,osrt,nccl -o train_report \
  torchrun --nproc-per-node=2 train.py
nsys stats train_report.nsys-rep
```

代码里用 `torch.cuda.nvtx.range_push("forward")` 和 `range_pop()` 标记阶段，作用类似 `record_function`。各选项见 [Nsight Systems 用户指南](https://docs.nvidia.com/nsight-systems/UserGuide/index.html)。训练脚本同样只跑少量步数。

**推理服务。** vLLM 0.32.0 在启动时用 `--profiler-config` 打开采样能力，再通过接口开始和停止：

```bash
vllm serve Qwen/Qwen3-8B \
  --profiler-config '{"profiler": "torch", "torch_profiler_dir": "./vllm_profile"}'

curl -X POST http://127.0.0.1:8000/start_profile
# 发少量请求
curl -X POST http://127.0.0.1:8000/stop_profile
```

每个 worker 各写一份轨迹和汇总表。[vLLM 的性能分析文档](https://github.com/vllm-project/vllm/blob/v0.32.0/docs/contributing/profiling.md)明确提醒：这个功能只面向 vLLM 的开发者和维护者，会明显拖慢推理，vLLM 的最终用户不应打开；要低开销时用 Nsight Systems。确实在参与引擎开发或配合排查时，也应另起实例回放少量请求，不在对外服务上开启。录太久会让轨迹很大，停止时写盘也要很久。SGLang 的对应接口见 [SGLang 篇](../inference-engines/02-sglang.md)。

## 防止性能悄悄退化

推理引擎、驱动、模型每次升级都可能带来性能变化。把压测变成一道回归检查：

1. 固定一套代表业务的基准负载和质量集，作为每次变更的必测项。
2. 每次升级前后各跑一次，对比关键指标的分位数，而不只是平均值。
3. 设定可以接受的退化范围，超出就阻止上线，再用分析工具定位原因。
4. 保留每次的完整记录和回退版本。

最后，**不能用一次测试的数字外推**。“在 H100 上用 8B 模型、输入 2000、输出 200 测得 TPOT 12 毫秒”只在这组条件下成立。换了模型、硬件、长度分布或并发，都需要重新测。

可信的性能测试先固定条件、确认输出正确，每次只改一个因素；用 `vllm bench serve` 等工具测 TTFT、TPOT、ITL 的分位数和 Goodput，用并发扫描找到吞吐与延迟的拐点；开环发压更接近线上。定位瓶颈时，从现象缩小范围，先看引擎指标或分段计时，确定是哪一段慢，再用 PyTorch Profiler 和 Nsight 工具看算子、内核和通信；分析时的计时带着采样开销，性能结论仍以关闭分析后的压测为准。

测试证明了部署方案可行，下一步是让它长期稳定地运行。下一篇讲[生产部署与运维](./21-production.md)。
