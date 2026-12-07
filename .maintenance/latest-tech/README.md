# 最新技术栏目维护

## 2026-12-07 新增系列“让模型输出可编辑的图形”

新增 `docs/latest-tech/editable-graphics/`：导读、01 Forma（智能体写脚本生成 3D 零件）、02 Unlimited SVG（图片重画成分层 SVG），栏目导读补入口，侧边栏新增同名分组。两篇均为实测：Forma v0.4.6 在 Apple M4 上源码构建，对照 Blender 5.2.2；Unlimited SVG 经官方 README 链接的 Hugging Face 演示空间运行，对照 VTracer 1.0.0。事实、数字、未复现范围和原始产物见 `research/editable-graphics.md` 与 `research/editable-graphics/`。齿轮渲染图因演示空间额度用完未生成完，正文已标明未完成；Mac 本地运行未跑通，正文如实记录。

图示六张（三组横向版与手机版）在 `public/latest-tech/editable-graphics/`，另有 Forma 渲染图与 SVG 对比图五张。`npm run docs:build` 通过；`check-editable-graphics.mjs` 在 1440/390 下完成栏目到三页的跳转、按视口选择图源、正文图片加载，以及“矢量图”“Forma”两个中文搜索词的结果跳转；`script/check-pages.mjs` 对三页和栏目导读在 1440/390、浅/深共 16 种布局检查无横向溢出、坏图和页面错误。图示文字边界在 Chrome 渲染后人工查看。未进行真实读者试读，未部署、提交或推送。

## 2026-11-02 控件回归与表达修订

针对读者反馈，报告示例把“观察到的结果”改为“假设的结果”，补充风险判断及会随选择变化的来源、复核内容；组合态说明改为验证两项已组合的方案。四种状态都是本地预设，不执行检索和模型调用。生成过程原先的三项状态指示看似标签却不能操作，改为四个可点击、可聚焦的步骤按钮；保留顺序推进和复位。输入、输出及缓存色块补充对象名称，区分数据与状态，保持普通逐步生成的缓存时序。

Node24 构建通过。`check-interactions.mjs` 覆盖四种复选框组合、Space 键、四个步骤的直接跳转和 Enter 键、逐步推进、终点禁用、复位和切换输入长度；1440/390、浅/深模式均通过，未发现运行错误或整页溢出。`check-navigation.mjs` 的栏目导航、搜索与响应图源通过。`check-pages.mjs` 八组页面中七组通过，首项只有既有的根路径 favicon 404；具体截图在 `/tmp/blog-latest-tech-polished` 和 `/tmp/blog-latest-tech-reading`。未进行真实读者试读，未部署。

## 2026-11-02 阅读体验修订

重新梳理 Harness² 和 DeepInfer 两篇，以报告任务与一次生成请求贯穿。Harness² 增加四种组合的候选方案对照，所有结果均标为模拟；解释独立验证和反例。DeepInfer 增加输入长度与四步生成演示，并显示普通逐步生成中已处理输入、已生成内容与缓存状态的关系：Prefill得到首个输出时缓存已有输入，处理该输出后才增加对应缓存。色块是示意分组，不能用于推算token数或性能。

两项交互均在 Vue 本地完成，无模型请求、外部依赖或持续动画。Node24 全站构建及 Pagefind 索引通过。`check-interactions.mjs` 验证各方案、步进、缓存、输入长度、键盘和禁用状态，桌面/手机、浅/深共四组，未见页面错误和整页溢出，也没有请求视频或 Three.js；截图位于 `/tmp/blog-latest-tech-reading`。`check-navigation.mjs` 验证两种视口的正文跳转、搜索和图源。`script/check-pages.mjs` 的八种页面布局无溢出或坏图，但首项记录原有根路径 favicon 404，脚本以1退出。未进行真实读者试读，未运行模型或部署。

以下是首版资料与验收记录；页面内容或组件变化后的验收以上述修订为准。

2026-11-02 建立，入口 `docs/latest-tech/`。栏目介绍具体新项目的工作机制、适用对象与版本边界；稳定的通用机制链接到既有 Agent 和大模型推理专题。顶部入口与首页专题数据共用 `.vitepress/topics.ts`，侧边栏使用 `/docs/latest-tech/` 公共前缀。

两篇按官方仓库在核对日的 HEAD 编写，逐项证据、版本及未复现范围见 `research/facts.md`。Harness² 的报告场景是虚构教学例子，DeepInfer 的性能与硬件数字为作者报告的实验条件。没有访问模型服务、运行真实基准或在所需硬件上构建。

## 图示与验收

- 四张静态 SVG 位于 `public/latest-tech/`：两张横向版、两张手机版，内置配色，不加载远程字体、脚本或第三方播放器。手机用 `picture` 按视口选择，source 保留实际宽高。
- Node24 `npm run docs:build` 通过，含 Pagefind 索引；构建仍提示原有语法高亮语言回退与大型分块。
- `node .maintenance/latest-tech/check-diagrams.mjs` 在 Chrome 使用实际字体检查四图文字边界与文字碰撞，并生成截图供人工核查；另以实际手机视口截图复核两张图及箭头。
- `node .maintenance/latest-tech/check-navigation.mjs` 完成桌面和手机从栏目到两篇的跳转、按视口选择图源及中文搜索进入文章，未出现页面运行错误。
- `node script/check-pages.mjs` 对三页分别在1440/390、浅/深主题检查：12种布局均无横向溢出或坏图片；其中首个页面额外记录了既有的根路径 `/favicon.png` 404，因此脚本整体返回1。该根路径来自既有站点配置，本批未改变；其余11项通过。截图位于 `/tmp/blog-latest-tech-final`。
- 图示和页面用模拟视口验证，未声称覆盖实体设备、真实读者试读或线上环境。未部署、提交或推送。
