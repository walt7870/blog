# 验收记录

日期：2026-11-16。只记录实际完成的检查；页面首次检查通过与最终版本全部验收通过分开。

## 已通过

- Node.js 24.22.0：`npm run docs:build` 成功；Pagefind 1.4.0 索引 733 页。最终 13 个新页面 HTML 存在，7 张图的构建输出与源文件逐字节一致。日志临时保存在 `/tmp/blog-deepseek-build-final.log`。
- `git diff --check` 通过。
- `node script/audit-site.mjs` 全站 783 页扫描，本地链接错误 0。此数字是静态扫描数量，不是内容审阅数量。
- 12 篇正文 H1 与侧栏名称逐项一致；原架构 17 号页的 11 个二级标题逐项保留。15 号兼容页传递 hash 到 17 号；DeepInfer/Harness 的脚本目标与手动入口带站点 base。
- 第 06 篇纯 Python 奖励函数和第 12 篇参数复算实际执行，通过；结果见 `sources.md`。其余路由代码明确为伪代码。
- 对构建后的 Pagefind 使用 Node 离线加载（文件读取替代 fetch，无网络）：DeepSeek、潜向量、条件记忆、DeepInfer、Harness 五组查询均在前十条中命中新系列。潜向量、条件记忆、DeepInfer 首条是对应新文章。这不等于完成浏览器搜索组件与点击跳转验证。
- 新图 7 张，源文件总计 31,062 字节，每张低于 10 KB；没有新增依赖或重型交互。此为文件大小，不是线上传输量。
- `node .maintenance/llm-architecture/check-svg.mjs public/ai/deepseek /tmp/blog-deepseek-svg` 最终离线渲染全部通过文字边界检查。查看图示截图，修正 MTP 输入连线、专家汇总绕线和请求返回线交叉。未将修改前的截图当成最终图示证据。

## 首轮页面检查

`script/check-pages.mjs` 对 21 路由，1440/390 宽度、浅/深色，共 84 项检查通过：整页横向溢出 0、坏图 0、页面错误及 HTTP 错误 0。包括新系列 13 页、旧入口 4 页、AI/架构/编程总览与 MoE 页。

截图在 `/tmp/blog-deepseek-pages/`；为释放磁盘，PNG 已压为 JPEG。人工查看了桌面正文布局拼图与手机首屏浅深色截图，并对离线新图检查连线与文字。手机长表/代码的正文滚动、图示放大、真实视口读数尚未单独操作核验。

首轮之后修改了 MLA 的术语与边界、MoE 参数公式、GRPO 奖励示例与条件、DSA 实现细节、Muon 用途解释、15 号跳转目标，以及总览/MTP/并行图。对应页面的旧截图只用于记录首轮结果，不能证明这些最终修改已通过页面视觉复验。

## 首轮中断与最终复验

后续使用内置浏览器打开 `http://127.0.0.1:5186/blog/docs/ai/deepseek/` 时，地址权限检查拒绝访问，返回未获得该地址访问授权。没有换浏览器、端口或其他网络方式绕过。后续只继续本地构建、静态索引读取和离线 SVG 检查。

2026-11-16 发布轮已重新完成最终浏览器复验：隔离工作树 Node.js 24 构建通过，Pagefind 729 页；21 路由 × 1440/390 × 浅深色共 84 项全部通过，整页溢出、坏图、运行异常和 HTTP 错误均为 0。截图 `/tmp/blog-deepseek-release-pages/`，已查看新系列逐页桌面布局拼图、手机首屏与深色截图。

实际测得视口为 1440×900 与 390×900。浏览器已操作顶部专题入口、导读链接、相邻篇、旧架构 15→17（保留 hash）、17→新 MLA、Harness/DeepInfer 旧地址（保留 hash）；普通 SVG 放大与 Escape 关闭正常。手机 Harness 详图和步骤条、检查点篇表格与代码均可局部滚动，整页无横向溢出。

DeepInfer 四阶段推进、长短输入切换、输出与缓存数量、重置通过；Harness 五阶段、末步禁用与重置通过。“潜向量”“条件记忆”“DeepInfer”在桌面/手机搜索界面均能命中新系列并点击到对应章节。测试脚本首轮错误地以 textbox 查找 search 输入、并读取查询刷新前的旧结果；按实际输入类型和结果更新条件修正后通过，没有修改产品搜索组件。交互证据 `/tmp/blog-deepseek-interactions-local/`，可用 `check-interactions.mjs` 复验。

隔离静态扫描 778 页、站内死链 0；仅本专题已验的 21 页更新 verified。全局审查仍有作品集等既有过期或未审记录与未验的主题 hash；不宣称全站内容审查门禁通过，不刷新其他页面哈希。逐页记录在 `../content-audit/reviews/zzzzzzzzzzzzzzzzzzzzzz-deepseek.json`。

发布前完整线上非哈希文件对比缺失 0；仅补回线上已有的未入库 gradient-learning-rate.mp4。未进行真实读者试读或目标 GPU/NPU 训练、性能实测。提交与线上发布结果见后续发布记录。
