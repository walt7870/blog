# 03. NVIDIA 数据中心 GPU

在云服务器的配置页里看到 T4、A10、A100、H100、H200、L40S、B200，到了机房又有 HGX、DGX、GB300 NVL72 等名称。这些名称既可能指一颗芯片、一张卡，也可能指一整套计算系统。先弄清产品形态，再理解架构代际和适用场景。

## 从 Tesla 到 Rubin

| 代际 | 常见型号或系统 | 主要定位与变化 |
| --- | --- | --- |
| Kepler（2012） | Tesla K20、K40、K80 | 早期 CUDA 科学计算及深度学习，K80 是双 GPU 板卡 |
| Maxwell（2014） | Tesla M4、M40、M60 | 通用计算、推理、图形虚拟化 |
| Pascal（2016） | Tesla P4、P40、P100 | P4/P40 偏推理，P100 引入 HBM2 与 NVLink |
| Volta（2017） | V100 | Tensor Core 加速矩阵运算，常见旧训练服务器 |
| Turing（2018） | T4 | 16 GB 低功耗推理、视频与图形云实例 |
| Ampere（2020） | A2、A10、A16、A30、A40、A100 | 低功耗推理、图形、训练等多条线；A100 支持多实例 GPU（MIG） |
| Ada Lovelace（2022） | L4、L40、L40S | 推理、图形与视频，L40S 同时面向生成式 AI |
| Hopper（2022） | H100、H200、GH200 | FP8 与 Transformer Engine；H200 增大显存容量；GH200 连接 Grace CPU 与 Hopper GPU |
| Blackwell（2024 起） | B200、B300，GB200、GB300，RTX PRO Blackwell Server | FP4 等低精度计算；多 GPU 与机柜级互联 |
| Rubin（公开平台） | Vera Rubin NVL72、Rubin GPU | 厂商公布面向 HBM4 与下一代机柜级计算的系统，采购需查具体交付配置 |

地区和供应条件会影响实际能看到的产品。存量市场还可能出现 A800、H800、H20、L20 等区域产品，其互连、计算、内存配置可能不同于 H100、A100 等标准型号，须按具体料号查规格及适用条件。

## 单卡规格怎样看

下面列出若干明确形态的产品。数据为公开峰值规格，显存带宽为设备内部数据传输能力。

| 型号和形态 | 显存 | 主要用途 |
| --- | --- | --- |
| A100 40 GB / 80 GB | HBM2 / HBM2e | 通用训练和推理 |
| A10 | 24 GB GDDR6 | 图形、推理、虚拟化 |
| L4 PCIe | 24 GB GDDR6，300 GB/s | 72 W 低功耗推理与视频 |
| L40S PCIe | 48 GB GDDR6 ECC，864 GB/s | 渲染、训练和推理 |
| H100 SXM | 80 GB HBM3，3.35 TB/s | 大模型训练与推理 |
| H100 NVL | 每 GPU 94 GB HBM3，3.9 TB/s | 面向更大模型的 PCIe GPU 互联配置 |
| H200 SXM | 141 GB HBM3e，4.8 TB/s | 容量与带宽密集型任务 |
| B200（HGX 平台） | 公开规格 180 GB HBM3e | 训练与高吞吐推理 |
| B300（Blackwell Ultra） | 公开规格 288 GB HBM3e | 长上下文与高容量推理 |
| Rubin GPU（Vera Rubin NVL72 公布配置） | 每 GPU 288 GB HBM4，19.2 TB/s | 新一代高密度系统 |

SXM 是 NVIDIA 用于服务器的专用 GPU 模块形态。PCIe 显卡与服务器接口较接近，SXM 模块则需要配套底板与散热、电源设计。H100 SXM 的规格不能直接外推到所有 H100 PCIe 版本。

## 平台并非单张卡

![单卡、八卡 HGX、DGX 整机与 NVL72 机柜之间的包含关系](/gpu/nvidia-system.svg)

HGX 是提供给服务器厂商的多 GPU 平台，DGX 是 NVIDIA 提供的整机或系统系列。GB200、GB300 将 Grace CPU 与 Blackwell GPU 紧密连接。以 GB200 NVL72 为例，机柜包含 36 颗 Grace CPU 和 72 颗 Blackwell GPU，通过 NVLink 连接；NVL72 的数字是机柜中的 GPU 数量。Vera Rubin NVL72 则使用不同一代 CPU 与 GPU，比较时应检查每 GPU 和整柜两种指标。

NVLink 和 NVLink Switch 提供 GPU 之间的高速互连；跨节点还涉及以太网、InfiniBand（高速网络协议与设备）和集合通信库 NCCL。MIG 能把支持该功能的部分 GPU 划分成独立硬件实例，实际支持的配置因卡与驱动而异。

## 8B 资料助手为何不一定要 H200

企业计划给客户提供资料助手。L4 可能满足量化 8B 模型的低并发服务和视频辅助任务；L40S 有更大的显存用于 KV 缓存和更长输入；H100/H200 适合更高并发、较大模型或更复杂的训练任务。仅从显示出的 TFLOPS 无法决定每秒服务多少人。

把实际输入长度、最大输出、并发和延迟目标写成测试负载，分别测首 token 时间、单用户生成速度、总输出吞吐、显存峰值与功耗。若模型根本不需要跨卡，一个成本较低的单卡系统可能更好维护。如果模型必须跨卡，则进一步测通信与故障恢复。

NVIDIA 的 GPU 家族依赖 CUDA 和相应数学库、NCCL 与驱动。不同代际的框架最低计算能力要求不同，旧 Tesla 卡可能已经无法运行最新版框架的某些内核。下一篇看 AMD 如何用另一套产品架构解决这些问题。[04. AMD：Radeon 与 Instinct](./04-amd.md)。
