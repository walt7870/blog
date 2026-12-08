# 09. 云端专用芯片与端侧 NPU

在采购服务器之外，还可以通过云服务租用训练或推理芯片；手机的拍照增强、语音识别也可能调用专用 NPU。它们能减少特定任务的延迟或功耗，但使用方式和普通独立显卡不同。

## 云端的专用计算体系

| 产品与厂商 | 主要公开家族 | 使用方式 |
| --- | --- | --- |
| Google Cloud TPU | TPU v4、v5e、v5p、v6e、TPU7x（Ironwood）等 | 通过 TPU 虚拟机或 Pod 运行，查地区和可用类型 |
| AWS Trainium | Trainium、Trainium2、Trainium3，以及公布的新代际 Trainium4 | 面向训练与推理，通过 EC2 等云服务、Neuron SDK 使用 |
| AWS Inferentia | Inferentia、Inferentia2 | 面向 AI 推理，通过 Inf 系列云实例及 Neuron SDK 使用 |
| Intel Gaudi | Gaudi2、Gaudi3 | 数据中心专用训练和推理加速器 |
| 其他云端专用芯片 | Microsoft Maia、Meta MTIA、Google 等自研芯片 | 厂商内部基础设施或指定云服务，外部获取方式需要核实 |
| 专用高吞吐推理架构 | Groq LPU、Cerebras WSE 系列等 | 通过提供商服务或专门系统访问，硬件和软件栈由厂商指定 |

TPU 的矩阵单元可以按规律向相邻的计算单元传递数据，适合密集矩阵乘法。Trainium 使用自己的计算编译工具与运行时。某些专用推理系统利用片上 SRAM（静态随机存储器）或不同的内存组织降低数据搬运延迟。具体可使用的模型、精度和性能依赖软件栈。

## 端侧芯片

| 设备平台 | 主要计算资源 |
| --- | --- |
| Qualcomm Snapdragon | Adreno GPU、Hexagon NPU |
| MediaTek Dimensity | 集成图形 GPU、APU/NPU |
| Apple A/M 系列 | 集成 GPU、Neural Engine 和 CPU |
| Intel Core Ultra、AMD Ryzen AI | 核显与面向机器学习的 NPU，能力按具体处理器查规格 |
| 华为麒麟、昇腾边缘设备及其他端侧芯片 | 各自的图形与 AI 计算单元，使用对应系统或厂商接口 |

端侧 AI 常见任务包括摄像头图像处理、唤醒词识别、降噪和小模型推理。设备通常要兼顾电池、散热、后台任务和共享内存。Android NNAPI、厂商 SDK、ONNX Runtime 的设备执行提供程序等可以帮助调用相应资源，支持范围与系统、芯片和模型有关。

## 资料助手部署在哪里

一位个人用户希望资料保持本机，可以优先考虑集成 GPU 或独立显卡。团队希望快速验证多人服务，可以租用云 GPU 或云端专用实例，从相同模型与请求指标开始比较。平台专用编译器能够支持目标模型时，专用芯片可能有成本优势。反过来，若必须运行某个只有 CUDA 版本的自定义算子，就需要评估迁移成本及实际支持。

用云服务做实验时还要确认计费单位、可用区、实例内存、存储、网络、配额和模型产物的迁移方式。设备峰值算力只是整个部署成本的一部分。

有了这张产品地图，就可以按实际工作负载进行横向比较。[10. 综合对比与选型](./10-comparison.md)。
