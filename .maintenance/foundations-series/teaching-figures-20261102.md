# 教学图示试点：2026-11-02

范围为04、06、07三篇文章。目标是让读者观察“参数改变预测、偏差转成损失、学习率决定落点”，形成同一案例的渐进链路。旧视频保留，尚未把新画面编入视频。

| 文章 | 图示与可观察结果 | 验证 |
| --- | --- | --- |
| 04 | 预测实验保留三样本与原有滑条，增加2千克样本的代入式、残差和随w变化的刻度；轴测装置用Anatomy构图生成 | w=2、b=1时预测5、残差0；复位后残差-5 |
| 06 | 残差绝对值构成正方形边长，颜色区分面积与一半面积 | -2与2均得2；4得8；0得0；键盘箭头调整通过 |
| 07 | 固定单条样本与偏置，显示两个端点，用虚线明确连接关系 | 学习率0.1损失2→0.72；学习率1损失2→18；复位通过 |

轴测图使用 Anatomy 的 `kit/iso-kit.mjs` 在本地生成，来源提交 `1482e8469b0a9e0d8cc18ea2740a01423d29ae80`，许可证见 `anatomy-license.txt` 与 SVG 内声明。重现时设置 `ANATOMY_DIR` 指向该版本的本地检出后运行 `node .maintenance/foundations-series/anatomy-instrument.mjs`。代码只在制作时调用，浏览器不加载上游运行库。仪器装置是解释参数控制的示意，不对应真实训练硬件；滑条、图线和读数由项目 Vue 组件与数学函数驱动。

## 验收记录

- Node24 `npm run docs:build` 通过，包含Pagefind索引；原有高亮语言和大分块警告仍在。
- `node .maintenance/foundations-series/check-math.mjs`、`node .maintenance/foundations-series/check-resources.mjs`、`node .maintenance/foundations-series/check-teaching-figures.mjs` 通过。
- 浏览器1440×900、390×900各浅深色，三篇共12组；验证整页无横向溢出、实验数值、按钮、复位、键盘、中文搜索跳转和无页面运行错误。截图位于 `evidence/teaching-figures/`，进行了视觉复核；这是模拟视口，不等同实体手机和真实新手试读。
- 初次浏览三篇及完成这些二维操作期间没有请求Three.js或MP4；静态SVG为7272字节，gzip本地估算2070字节，线上压缩与传输未测。两项新增交互不引入新运行依赖。
- 技能仓库 `product-ui-design/references/teaching-figures.md` 沉淀选型、计算一致性、资源与验收方法，原有全局链接可读取；仓库验证通过。图示制作、动画、文章、声音和视频各自的验证范围不可混用。
