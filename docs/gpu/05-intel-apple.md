# 05. Intel、Apple 与集成 GPU

办公室电脑可能没有单独买显卡，却能驱动两台显示器和硬件解码视频；MacBook 也可以运行大语言模型。它们常使用集成 GPU。在独立显卡之外，还有 Intel Arc 和用于服务器计算的专用加速设备。

## Intel 的显卡产品

| 产品线 | 代表型号 | 用途 |
| --- | --- | --- |
| 核显 | Intel HD、UHD、Iris Xe、Core Ultra 内置 Arc GPU | 日常显示、视频、轻量图形与计算，共享内存 |
| Arc A 系列（Alchemist / Xe-HPG） | A310、A380、A580、A750、A770 | 桌面游戏、创作和媒体处理 |
| Arc B 系列（Battlemage / Xe2） | B570（10 GB）、B580（12 GB） | 新一代消费独立显卡 |
| Arc Pro | A40/A50/A60，B50/B60 等 | 工作站与专业应用，产品规格及驱动认证单独查询 |
| Data Center GPU | Flex（如 140、170）、Max（如 1100、1550） | 存量服务器中的媒体、图形虚拟化或 HPC |
| Intel Gaudi | Gaudi、Gaudi2、Gaudi3 | 专用 AI 训练与推理加速器 |

Intel 为 GPU 计算提供 oneAPI、Level Zero 和 OpenCL 等软件接口，PyTorch 等框架存在面向 Intel GPU 的后端。Gaudi 的设备与软件栈（SynapseAI 等）独立于 Arc 显卡，并不能直接视作另一型号的 Arc GPU。

例如电脑已有一张 Arc B580，计划离线跑 8B 模型，可以先检查 llama.cpp 的计算后端（如 Vulkan 或 SYCL）是否能识别该卡，选择实际支持的量化模型并记录速度。对于依赖 CUDA 专用算子的应用，需要单独核对 Intel 设备的替代实现。

## Apple Silicon 的 GPU 与统一内存

Apple M 系列 SoC 将 CPU、GPU、Neural Engine 和内存控制系统集成在一起。M1、M2、M3、M4、M5 等基础款及 Pro、Max、Ultra 变体在 GPU 核心数、内存容量、带宽上不同。选购时应直接查看当前 Mac 的具体配置。

统一内存允许 CPU 和 GPU 在同一个物理内存池中访问数据，某些计算过程可以减少重复复制。若 Mac 配有 32 GB 统一内存，系统、应用、GPU 和模型需要共同占用这部分空间，不能直接把全部 32 GB 当成独占显存。

Metal 是 Apple 的图形和计算接口，MLX 是面向 Apple Silicon 的机器学习框架。运行本地模型还可以使用支持 Metal 的 llama.cpp 等工具。Apple Neural Engine 面向特定机器学习计算和框架，不是能运行任意 CUDA 程序的 GPU。

## 独显还是集成设备

如果办公电脑的目标是高清视频、浏览器和轻量模型，已有核显或 Mac GPU 可能已经足够。以 4 bit 8B 模型约 4 GB 权重为例，是否能流畅运行，仍取决于量化额外开销、系统剩余内存与内存带宽。遇到高并发服务、超大模型或训练任务时，独立加速设备和服务器系统通常有更合适的内存与扩展能力。

Intel 产品在当前公开目录中的具体新型号及供货状态需结合地区查询。与其只看 GPU 核心数，不如先按用途测试软件支持。下一篇进入面向 AI 计算的华为昇腾体系。[06. 华为昇腾](./06-huawei.md)。
