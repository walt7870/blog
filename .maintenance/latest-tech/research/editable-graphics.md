# 让模型输出可编辑的图形：资料与实测记录

对外页面：`docs/latest-tech/editable-graphics/`（导读、01-forma、02-unlimited-svg）。图示与截图在 `public/latest-tech/editable-graphics/`。

## Forma（01 篇）

- 仓库 `wrong-nebula/forma`，2026-12-02 建仓；核对时（2026-12-06）v0.4.6，约 1.17 万 star，GPL-3.0-or-later。npm 包 `forma-3d` 0.4.6 已发布（`npm view`），WASM 版本未运行。
- 实测环境：macOS，Apple M4，rustc 1.98.1，`cargo build --release` 46 秒，`forma` 3.1 MB（仓库 release 配置已含 `opt-level="z"`、LTO、strip）。对照 Blender 5.2.2 LTS（`--factory-startup` 后台模式）。
- 法兰：`OK [13.32ms]`，WT=ok NM=0 g=5 vol=2.576，section loops=6；进程总计约 25 ms。Blender 同件进程 5.7 s，布尔 0.66 s，体积 2.576。
- 400 孔板（20×20、孔半径 0.2）：批量 `cut(at=[...])` 正确，g=400，vol=175.028（与 Blender 一致）。安静机器上 CPU 时间：100 孔约 1.2 s，196 孔约 6 s，400 孔约 14 s（首次在高负载下墙钟 50 s，不采用）。`pattern_linear` 写法 32 s 后非流形失败，切割体 bbox 已核对为 ±9.7。Blender Manifold 布尔 0.9 s/进程 15 s，Exact 布尔 65 s。
- MCP 事务：第 1 行建 `newpart`、第 2 行移动 `keep`、第 3 行 bevel 选择器匹配 0 条边报错 → inspect 显示仅有原位 `keep`。
- 导出：GLB 导入 Blender（mm→m，材质名保留，默认无 UV，`unwrap()`/`uv()` 后有 UV 层）；3MF 用 trimesh（水密、mm、体积一致）；STEP 用 OCP（cadquery-ocp）`BRepCheck` 有效，法兰 5 个圆柱面，齿轮 6 个减重孔为圆柱面、中心孔与齿形为平面片。
- 齿轮齿厚与渐开线理论对比（m=2，z=24）：节圆处 3.025 vs 3.142 mm，其余半径差约 0.1 mm。
- `text3d`：5×7 点阵，lint 报 59 个分离壳，仅 A–Z、0–9、空格和 `- . _ :`。
- 未复现：README 的 token 节省与多模型通过率；WASM/边缘部署；配套引擎 BoneDry、Hullyeah、Jolteon。

## Unlimited SVG（02 篇）

- 仓库 `baidu/Unlimited-SVG`（MIT），2026-12-01 发布；核对时约 3.6k star。Hugging Face `baidu/Unlimited-SVG`：权重单文件 6,672,547,088 字节（BF16，约 3.34B 参数）。配置：DeepSeek-V2 解码器 12 层、hidden 1280、64 个路由专家每 token 选 6 个、2 个共享专家、首层稠密；`max_position_embeddings` 32768。
- 官方 README：输入 pad 到 2048×2048 灰底，DeepEncoder 压成 1024 个视觉 token；官方推理只说明 x86-64 Linux + NVIDIA GPU（BF16）；默认贪心解码，`max_new_tokens=30000`；照片类建议温度 0.5–0.8，图表类 0–0.3。
- 官方博客（unlimited-svg.github.io，2026-12-07 读取）：技术报告“coming soon”；分层、遮挡推理只有描述，无训练方法、无评测数字、无基线对比。
- 本机运行（MPS）的改动：`.cuda()`/`autocast("cuda")` 重定向到 MPS；加载后释放官方加载方式保留的整份 state_dict；编码器全局注意力的相对位置偏置在 2048 输入下为 12×16384² ≈ 6 GB，改为按 2048 个 query 分块计算（数学等价）；`PYTORCH_ENABLE_MPS_FALLBACK=1`（抗锯齿双三次插值不支持 MPS）。
- 本机 MPS 结果：上述改动后约 2.4 token/s，输出从第一个 token 起即乱码（`</text>` 后接一长串 0），未定位原因，改动本身也是嫌疑之一。对外写作“本次未跑通”。
- 实测通道：Hugging Face Space `akhaliq/Unlimited-SVG-ZeroGPU`（官方 README 的 Release 段链接），客户端按其前端流程：2048 灰底补边 → `/upload` → `/generate`（温度 0）。每次调用上限 3,060 token。注意 `gradio_client` 默认会带上本机保存的 HF token，三次调用计入站长账号的免费 ZeroGPU 日额度，第四次报 `ZeroGPUQuotaExceeded`。
- 场景图：951 字节、386 token（模型分词器），9 个按对象命名的 `<g id>`；太阳为完整圆（约 (741,261) r≈122，真值 (740,260) r=120）先于山书写；山左下角真值 (380,700) 被房子遮住，模型放在 x=451（遮挡补全失败）；房身/门底 800→777，屋檐 530→512。SSIM 0.965（VTracer 0.997，11 条路径、8,137 字节、4,147 token）。单次调用墙钟 12.8 s。
- 柱状图：1,329 字节、405 token，6 组、9 个 `<text>`（含中文标题），半角括号变全角；柱高 337/468/282/518 对应真值 320/450/280/510（+5.3%/+4.0%/+0.7%/+1.6%）。画布写成 1024²，内容在 y 128–896，去掉了灰色补边。SSIM 0.955（VTracer 0.995，140 条路径、37 KB、20,520 token）。单次调用 13.4 s。
- 齿轮渲染：一次调用用满 3,060 token（墙钟 72.9 s，约 42 token/s），截止时仍在 `<defs>`（7 个线性渐变、4 个复用路径），无可见元素；额度用完，未续写。VTracer 184 条路径、99 KB、52,584 token（超过 32,768 上下文），SSIM 0.963。
- 编辑演示：两份场景 SVG 的太阳各上移 110 px（模型给 `<g id="sun">` 加 transform，VTracer 给太阳那条路径加 transform），Chrome 渲染后截取右上区域。
- 脚本与原始产物在 `editable-graphics/`：`space_client.py`（演示空间客户端）、`analyze_svg.py`（结构统计与 SSIM）、`render_svg.mjs`（Chrome 栅格化）、`compose.py`（三联对比图）、`make_tests.py`（生成测试图）、`infer_mps.py`（Mac 尝试，未跑通）、Forma 测试脚本与 Blender 对照 `bpy_test.py`；`tests/` 为测试图，`outputs/` 为模型原始输出。

## 测试图

自绘，不含第三方素材：`scene.png`（1024²，太阳被山遮挡、房屋、树冠压住树干）、`chart.png`（1024×768，含中文标题与数值标签的柱状图）、`gears.png`（Forma 渲染的齿轮，带明暗）。对照组 VTracer 1.0.0 默认参数。还原度：Chrome 渲染 SVG 后与原图计算 SSIM（scikit-image）和平均绝对误差。
