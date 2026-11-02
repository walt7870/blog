# 嵌入式音视频整合核对

核对日期：2026-11-02

来源文章：[音视频基础](https://mp.weixin.qq.com/s/pSOl24kcRrpcdEWn6pgIog)。原文为 12 个小节的入门清单，覆盖媒体播放链路、视频/音频参数、FFmpeg/GStreamer、直播协议、容器、H.264/H.265、AAC、转封装和转码。全文未复制进仓库；以下只记录整合决策与核对结论。

## 落点

| 原文范围 | 处理位置 | 决策 |
| --- | --- | --- |
| 01、02、03 | `docs/embedded/multimedia/01-media-pipeline.md`、`02-parameters-and-memory.md` | 新专题缺少视频与媒体格式主线，拆成媒体对象、时间戳、参数和内存格式 |
| 04、10、11、12 | `docs/embedded/multimedia/05-ffmpeg-gstreamer-practice.md` | 需要命令行验证和嵌入式 Pipeline，不塞入声学基础页 |
| 05、06、07 | `docs/embedded/multimedia/04-live-streaming.md`、`03-codecs-and-formats.md` | 直播链路与容器/交付格式分开；实时协议页只补入口与分层表 |
| 08、09 | `docs/embedded/multimedia/03-codecs-and-formats.md` | 编码器、GOP、音频 Codec 与容器一起解释 |
| PCM、ALSA、采集/播放 | `docs/basic/acoustics/capture-playback.md` | 只补“PCM 之后”的边界，不重复已有采集与 AEC 说明 |
| V4L2、ALSA、DRM/KMS、BSP | `docs/embedded/linux-embedded.md` | 补标准子系统入口和验证顺序，不把设备树节点当作硬件能力证明 |
| RTSP、RTP、RTMP、HLS、WebRTC | `docs/basic/protocol/application-realtime.md` | 已有 WebRTC，补媒体协议分层和专题入口 |

## 事实与修正

- 容器（MP4/MKV/FLV）和 Codec（H.264/H.265/AAC）是不同层次；扩展名不能证明播放器支持内部轨道。
- PTS 表示呈现时间，DTS 表示解码顺序；B 帧可能使两者不同。整数时间戳必须结合轨道 `time_base` 解释。
- NV12 是 YUV 4:2:0 的半平面内存布局。无 padding 的 8 bit 单帧约为 `width × height × 1.5` 字节；驱动的 stride 与 `sizeimage` 可能更大。
- PCM 原始吞吐为 `采样率 × (位深 / 8) × 声道数`。48 kHz、16 bit、双声道为 192000 B/s；这是 PCM 数据率，不是 AAC/MP3 码率。
- H.265 的压缩效率、编码成本和兼容性必须绑定质量目标、编码器、硬件和播放器比较；不写成“必然更清晰”或固定的浏览器结论。
- RTSP 负责会话控制，媒体常由 RTP 承载；RTP 可能走 UDP，也可能交错在 TCP。HTTP-FLV 是 HTTP 持续传输 FLV 的交付方式，HLS 是播放列表和媒体分片，不是单一视频文件。
- FFmpeg 的 `-c copy` 只表示复制压缩码流；转封装仍受目标容器、Codec、时间戳和 bitstream filter 约束。`-re` 是按输入时间戳限速，不等同于真实摄像头采集。
- “FFmpeg/GStreamer 已安装”不等于已启用 RK3588 的硬件编解码；V4L2、MPP、DRM/KMS、ALSA、颜色转换和内存传递要在目标板分层验证。

## 未纳入正文的内容

原文的图片、视频时间标记、平台推广文字和未给出实验环境的性能结论未直接复制。需要真实板卡、摄像头、网络或播放器的步骤只写验证入口和观察指标，没有把命令示例表述成目标硬件已实测。
