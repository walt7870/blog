# 04. AMD：Radeon 与 Instinct

购买游戏电脑时常看到 AMD Radeon RX，训练和推理服务器中则会出现 Instinct MI300X、MI355X 或 MI455X。AMD 的产品亦分为图形计算与数据中心计算。理解 Radeon、Radeon PRO、Instinct 与软件平台 ROCm 的关系，就能找到具体场景对应的硬件。

## Radeon 图形产品的命名

| 架构 | 常见系列与型号 | 市场位置 |
| --- | --- | --- |
| GCN（旧代） | RX 400/500（RX 470、RX 580、RX 590），Vega 56/64、Radeon VII | 存量游戏及通用计算 |
| RDNA | RX 5000（5500 XT、5600 XT、5700 XT） | 第一代 RDNA 游戏 GPU |
| RDNA 2 | RX 6000（6600、6700 XT、6800 XT、6900 XT、6950 XT） | 图形与硬件光追 |
| RDNA 3 | RX 7000（7600、7600 XT、7700 XT、7800 XT、7900 GRE、7900 XT、7900 XTX） | 游戏与内容创作 |
| RDNA 4 | RX 9000（RX 9060 系列、9070、9070 XT 等） | 图形、光追与 AI 加速能力 |

RX 9070 XT 公布的显存为 16 GB GDDR6，显存带宽最高 640 GB/s；RX 7900 XTX 为 24 GB。游戏选型需要同时看分辨率、画质功能、游戏帧率与功耗，本地模型则特别关注显存是否能够容纳权重与缓存。

Radeon PRO W6000、W7000 系列面向工作站，例如 W7800、W7900。面向工作站 AI 的 Radeon AI PRO R9700 属于另一产品线。对于专业绘图或 AI 应用，应先确认厂商认证、驱动和目标软件支持的完整型号。集成在 Ryzen 处理器中的 Radeon 核显又是另一种设备，通常共享系统内存。

## Instinct 数据中心的架构

AMD 以 CDNA 架构打造 Instinct 计算加速器，重点是矩阵及向量运算、高带宽内存和数据中心互连。

| 架构 / 系列 | 代表产品 | 公开规格与定位 |
| --- | --- | --- |
| CDNA / MI100 | MI100 | 早期数据中心 AI 与 HPC |
| CDNA 2 / MI200 | MI210、MI250、MI250X | 高性能科学计算与训练 |
| CDNA 3 / MI300 | MI300A、MI300X、MI325X | MI300A 为 CPU/GPU 共享内存 APU；MI300X 192 GB HBM3、5.3 TB/s；MI325X 256 GB HBM3e、6 TB/s |
| CDNA 4 / MI350 | MI350X、MI355X、目录预告 MI350P PCIe | 大容量 HBM3e、FP8/MXFP4 等低精度能力，MI350X/355X 系列公开 288 GB、8 TB/s |
| MI400 | MI430X、MI450X、MI455X，Helios 系统 | 官网已公布系列，MI455X 为 432 GB HBM4、23.3 TB/s，Helios 面向机柜级扩展 |

Instinct MI300X 既可以作为单 GPU 规格比较，也可以在 OAM（OCP 加速器模块）八卡平台上部署。MI325X 八卡平台约 2 TB 的总 HBM 容量，需要并行策略来利用。

Helios 是 AMD 公布的机柜级平台，采用 72 颗 MI450X 或 MI455X 等 GPU 的配置。它与 NVIDIA 的 NVL72 属于相近的系统比较层级，交付时间及具体配置须向供应商确认。

## ROCm 与 CUDA 的关系

ROCm 是 AMD 的 GPU 计算软件平台，包含 HIP 编程接口、数学库、多卡通信库 RCCL 与运行时。HIP 提供 CUDA 风格的编程接口，移植工具可以辅助迁移，编译成功之后仍要验证自定义内核、量化算法和多卡通信。

假设团队从 NVIDIA 上部署的 8B 资料助手迁移到一台 Instinct 服务器，先按 ROCm 的兼容列表固定操作系统、驱动和框架版本，确认 PyTorch 的 GPU 操作能运行，再加载相同模型与量化配置。分别测首次请求、稳定吞吐、结果质量和长时间运行。如果原 CUDA 自定义算子没有 HIP 实现，需要替换内核或使用框架支持的实现。

消费者级 Radeon 也可用于部分 AI 工作流，但 ROCm 对消费卡、Windows、Linux 和不同框架的支持范围存在差异。购买前需按完整型号及版本查兼容矩阵。

下一篇看个人电脑里同样常见的 Intel 与 Apple GPU。[05. Intel、Apple 与集成 GPU](./05-intel-apple.md)。
