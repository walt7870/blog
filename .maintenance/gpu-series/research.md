# 显卡与 AI 加速卡系列资料核对

核对日期：2026-12-08（Asia/Shanghai）。产品目录表示公开型号与规格，不证明当前地区库存、公开报价或实际交付。文中模型容量与生成带宽计算为教学估算，未进行 GPU 实机性能测试，也未采用不同厂商的市场宣传数字进行排名。

## 参考材料与采用方法

小红书分享笔记 `6b068dc700000000160192e0`：读取公开链接时转入登录页，未得到正文和图片。NVIDIA 篇以官方产品目录、代际名称及产品规格表为依据，没有转述未读取的笔记。

按产品家族梳理代际、场景、典型容量，以及从单芯片到整机/机柜的尺度，厂商篇采用相同的资料助手案例。横向对比用统一的单卡/单设备规格、相同工作负载和实测指标，不把多芯板卡或整柜算力当作单芯片数据。

## NVIDIA

| 查询入口 | 核对内容 |
| --- | --- |
| [GeForce RTX 50 系列](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/) | 5090、5080、5070 Ti、5070、5060 Ti、5060、5050；当前目录和旧代际对比 |
| [RTX 5090](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/) | Blackwell、32 GB GDDR7 |
| [RTX 5070 家族](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/) | 5070、5070 Ti |
| [专业桌面 GPU](https://www.nvidia.com/en-us/products/workstations/professional-desktop-gpus/) | Blackwell RTX PRO 6000、5500、5000、4500、4000、2000；上一代 Ada 专业 GPU |
| [RTX PRO 6000 家族](https://www.nvidia.com/en-us/products/workstations/professional-desktop-gpus/rtx-pro-6000-family/) | 96 GB GDDR7 ECC；工作站及服务器不同形态 |
| [数据中心产品](https://www.nvidia.com/en-us/data-center/products/) | HGX、GB200、GB300、RTX PRO Server、Vera Rubin NVL72 |
| [A100](https://www.nvidia.com/en-us/data-center/a100/) | 40/80 GB |
| [L4](https://www.nvidia.com/en-us/data-center/l4/) | 24 GB，300 GB/s，72 W |
| [L40S](https://www.nvidia.com/en-us/data-center/l40s/) | 48 GB GDDR6 ECC，864 GB/s，350 W |
| [H100](https://www.nvidia.com/en-us/data-center/h100/) | SXM 80 GB、3.35 TB/s，NVL 94 GB、3.9 TB/s |
| [H200](https://www.nvidia.com/en-us/data-center/h200/) | H200 系列；141 GB |
| [GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72/) | 系统与单卡维度 |
| [Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) | 公布单 GPU 288 GB HBM4、19.2 TB/s；发布页的预测性能不采用 |

早期 Tesla、GTX、地区变体属于存量识别条目。地区变体不填未核对的容量与带宽，实际采购核对官方料号与供应条款。B200/B300 的公开 HBM 容量仅用于指定 HGX 平台说明。

## AMD

| 查询入口 | 核对内容 |
| --- | --- |
| [Radeon RX](https://www.amd.com/en/products/graphics/desktops/radeon.html) | RX 9000 系列 |
| [RX 9070 XT](https://www.amd.com/en/products/graphics/desktops/radeon/9000-series/amd-radeon-rx-9070xt.html) | 16 GB、最高 640 GB/s |
| [Radeon PRO](https://www.amd.com/en/products/graphics/workstations/radeon-pro.html) | W7000、W6000 |
| [Instinct](https://www.amd.com/en/products/accelerators/instinct.html) | MI200、MI300、MI350、MI400 产品目录 |
| [MI300](https://www.amd.com/en/products/accelerators/instinct/mi300.html) | MI300X 192 GB、5.3 TB/s，MI325X 256 GB、6 TB/s，MI300A APU |
| [MI350](https://www.amd.com/en/products/accelerators/instinct/mi350.html) | MI350X/MI355X 288 GB、8 TB/s；MI350P PCIe 页面预告 |
| [MI400](https://www.amd.com/en/products/accelerators/instinct/mi400.html) | MI430X、MI450X、MI455X、Helios；MI455X 432 GB HBM4，23.3 TB/s；不将目录列出视为独立零售供货 |

## Intel 与 Apple

- [Intel compute-runtime](https://github.com/intel/compute-runtime) 官方项目核对 Level Zero、OpenCL 和 Xe GPU 计算架构。Intel 主要硬件目录及 newsroom 在本机网络返回 HTTP 403，Arc A/B、Arc Pro、Flex/Max 和 Gaudi 保留公开代际及代表型号，未确认 2026 年 12 月完整实时产品清单和渠道供应数据。
- [Apple Mac](https://www.apple.com/mac/) 官方当前产品入口；具体 M 系列型号与内存配置按设备查询。集成设备不将统一内存即时可用量当作独占显存。

## 华为昇腾

| 查询入口 | 核对内容 |
| --- | --- |
| [昇腾社区](https://www.hiascend.com/) | Ascend 950PR、950DT，Atlas 950/900 A3 SuperPoD，850E、650E、800 服务器，300I/300V 与 200I A2 |
| [加速卡](https://www.hiascend.com/hardware/accelerator-card) | Atlas 350 采用 Ascend 950PR，112 GB HBM、1.4 TB/s、425 TFLOPS FP16/BF16、1561 TFLOPS mxFP4、PCIe 5.0 x16、最大 600 W，具体卡间拓扑决定灵衢带宽 |
| [AI 服务器](https://www.hiascend.com/hardware/ai-server) | Atlas 650E：8×950DT、8×96 GB HBM，规格表带宽速率最大 4.0 TB/s，风冷与双机 16 NPU 全互联 |
| [超节点](https://www.hiascend.com/hardware/cluster) | Atlas 950 SuperPoD：最大 1024×950DT，16 计算柜加 4 互联柜；官方页面中全局内存与每 NPU 片上内存是不同指标 |
| [边缘模块](https://www.hiascend.com/hardware/accelerator-module-A2) | Atlas 200I A2 的 8/20 TOPS INT8 和 4/8/12 GB LPDDR4X |
| [CANN](https://www.hiascend.com/software/cann) | 异构计算软件栈 |

## 摩尔线程

| 查询入口 | 核对内容 |
| --- | --- |
| [产品中心](https://www.mthreads.com/product/category/all) | S5000、S4000、S3000、S2000、S80、S70、X300、S50、S30、S10、KUAE、E300、AIBOOK、AICUBE、SGX5000 |
| [S80](https://www.mthreads.com/product/S80) | 16 GB GDDR6，448 GB/s，PCIe Gen5；图形和媒体能力 |
| [S3000](https://www.mthreads.com/product/S3000) | 32 GB，448 GB/s，服务器 GPU |
| [S4000](https://www.mthreads.com/product/S4000) | 48 GB，768 GB/s，MTLink；智算应用 |
| [S5000](https://www.mthreads.com/product/S5000) | PH100、“平湖”架构，FP8 至 FP64、第四代 MUSA；未将厂商与未指名的国际产品对比当作通用性能结论 |

## 其他国内计算厂商

| 查询入口 | 核对内容 |
| --- | --- |
| [沐曦](https://www.metax-tech.com/) | 曦思 N100/N260/N300、曦云 C500/C550/C500X/C588/C600、各服务器及超节点 |
| [C500](https://www.metax-tech.com/prod.html?cid=107&id=21)、[C550](https://www.metax-tech.com/prod.html?cid=107&id=35)、[C588](https://www.metax-tech.com/prod.html?cid=107&id=67) | 分别为 64/64/128 GB；C500 为 PCIe、C550 为 OAM |
| [天数智芯](https://www.iluvatar.com/) | 天垓 100/150/300、智铠 100 |
| [壁仞](https://www.birentech.com/) | 当前公开主页确认公司及数据中心产品定位，旧 BR100/BR104 作为公开代际代表，具体在售 SKU 未确认 |
| [海光](https://www.hygon.cn/)、[DCU 开发社区](https://developer.hpccube.com/) | 通用 DCU 体系，具体产品规格与交付清单待供应商确认 |
| [寒武纪](https://www.cambricon.com/)、[MLU370-X8](https://www.cambricon.com/index.php?m=content&c=index&a=lists&catid=406) | MLU220、270、370 家族，X8 双芯板卡 48 GB、614.4 GB/s、250 W |
| [燧原](https://www.enflame-tech.com/)、[S60](https://www.enflame-tech.com/s60) | S60 推理卡、云燧集群、TopsRider |
| [昆仑芯](https://www.kunlunxin.com/)、[R200](https://www.kunlunxin.com/product/274.html) | K100/K200、R100/R200、RG800、R480-X8；R200 16/32 GB GDDR6，512 GB/s |
| [景嘉微](https://www.jingjiamicro.com/)、[JM1100 生态推介会](https://www.jingjiamicro.com/news/85.html) | JM11/JM1100 专业图形与 GIS 应用 |

## 云端与端侧

- [Google Cloud TPU 架构](https://cloud.google.com/tpu/docs/system-architecture-tpu-vm)：TPU v4/v5p/v5e/v6e/TPU7x，矩阵单元与内存。
- [AWS Trainium](https://aws.amazon.com/ai/machine-learning/trainium/)：Trainium2、3、公开 Trainium4 与 Trainium3SR；不采用宣传速度作为跨平台性能结论。
- [Qualcomm 平台入口](https://www.qualcomm.com/products)：端侧系统，按芯片型号核对 Adreno、Hexagon 和具体平台支持。

## 后续维护

下一次更新优先查厂商最新产品目录和具体型号规格，补齐未公开或未能读取的料号。已发布与已交付分开记录，若增加性能对比，必须保留同模型、精度、软件版本、输入输出长度和设备数量。
