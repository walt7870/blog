# 微信生态开发专题维护记录

正文在 `docs/wechat/`，从“开发与架构 → 微信生态开发”进入。适用范围是中国大陆常见开发与经营场景。开通条件核对日期为 2026-11-24，地区、类目、应用资质、费率和结算周期按具体账号重新确认。

## 阅读设计和核实基线

- 总览、01、02 用同一家门店的公告、预约和实物销售划分平台原生操作和自建业务。备案与官网审核按不同对象解释。[微信公众平台](https://mp.weixin.qq.com/) · [网站应用审核规范](https://developers.weixin.qq.com/doc/oplatform/Website_App/operation.html)
- 03、07 追踪电脑网站与微信内网页的不同授权对象，核查网站审批、域名、作用域、一次性 code 与服务端会话。[开放平台](https://developers.weixin.qq.com/doc/oplatform/open/intro.html) · [网站登录](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html) · [网页授权](https://developers.weixin.qq.com/doc/service/guide/h5/auth.html)
- 04、09 从预约页面的本地选时段，到测试云环境中的单名额条件更新。准入、体验版本、隐私和订阅另分环节。小程序界面示例与云端示例可分别运行。[小程序登录](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html) · [云开发](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html) · [数据库更新返回值](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-sdk-api/database/collection/Collection.update.html)
- 05 区分公众平台发文、菜单事件、被动回复与网页调用，并用路径、查询串和片段演示签名 URL。[服务号 JS-SDK](https://developers.weixin.qq.com/doc/service/guide/h5/jssdk.html)
- 06 从视频号发内容、小店商品上架及关联直播，到商家自行发货或通过 API 驱动仓库。08 另用自建订单演算部分退款，区分接口受理、退款成功和银行结算。[微信小店 API](https://developers.weixin.qq.com/doc/store/shop/API/) · [支付成功通知](https://pay.weixin.qq.com/doc/v3/merchant/4012791861) · [申请退款](https://pay.weixin.qq.com/doc/v3/merchant/4012791903) · [查询退款](https://pay.weixin.qq.com/doc/v3/merchant/4013071041)
- 10 面向自建服务解释回调、幂等、权限、对账和恢复。11 是相邻产品选读，用小游戏、移动应用、企业微信、搜索和广告的入口与身份解释适用范围。[小游戏](https://developers.weixin.qq.com/minigame/dev/guide/) · [企业微信](https://developer.work.weixin.qq.com/)

## 图稿、审查与验证

`node .maintenance/wechat-ecosystem/diagrams.mjs` 可重新生成 `public/wechat/` 的八张 SVG，分别展示业务记录归属、入口选型、网站登录开通、登录身份、公众号事件、小店订单、小程序支付和预约验收。01 先给出办理路径，申请材料、开发配置和故障排查按需展开。

两轮独立模拟读者审查围绕能否从零开始、申请主体和材料、原生经营与自建预约、不同订单来源、退款确认、文题对应展开。根据阅读反馈补入可运行的预约页、公众号事件、商家订单与退款举例，并校正扫码登录的两项审核结果和前端状态重置的表述。此处为模拟试读。微信后台申请、云环境部署、支付和退款需要持有对应账号，在本次博客验收中未办理。

逐页记录由 `.maintenance/content-audit/reviews/` 管理。复验应覆盖分类入口和专题共 13 个路由、实际站点 base、Pagefind 结果跳转，以及桌面和手机浅深色。公开发布时同时比较线上旧页面、已有资源和新增文件。

## 2026-11-24 发布结果

- 正文版本 `aa9cc51`。隔离工作树使用 Node 24 完成 `npm run docs:build`，Pagefind 收录 741 个页面。已发布至[微信生态开发总览](https://www.niuwancheng.cn/blog/docs/wechat/)。
- 发布前的 1,935 个非哈希文件全部保留。原有 756 个采用文章布局的页面中只有开发语言分类正文因新增入口变化。除站点地图和构建清单外，原有非 HTML、非 assets 文件摘要一致。发布后 1,954 个非哈希文件的路径与构建产物完全相同。
- 本地及公网分别运行 `script/check-pages.mjs`，分类页和专题共 13 页 × 1440/390 宽 × 浅/深色，各 52 项通过。另用浏览器走通首页菜单、分类、侧栏、中文搜索结果及预约实验锚点。七张 SVG 从正文点击放大后检查中文文字包围盒、连线、画布和截图。桌面及手机实测宽度分别为 1440 和 390。
- 提取文中 JavaScript 在 Node 模拟页面事件和云函数依赖，验证选时段、两人争用、同一人重试、空身份和无效时段。未使用真实微信账号调用云函数或完成资金交易。
- 隔离工作树审计：本次 13 页均已逐页记录，站内引用错误为零。全站审查仍有其他页面 1 页待审、16 页哈希过期、3 项未关闭和全局主题待复核。

## 归类与网址调整（2026-11-27）

专题单列为「开发与架构 → 微信生态开发」，正文从 `docs/devlanguage/wechat/` 移到 `docs/wechat/`，使用独立侧边栏。上文早先记录中的页面路径以此为准。`docs/devlanguage/wechat/` 保留 12 个已发布地址的跳转页（`search: false`，脚本跳转保留查询参数与锚点，禁用脚本时由 meta refresh 跳转），不要删除或在其中新增正文。同批改动把总览改为全景图与办理指引（节点和路线数据在 `.vitepress/theme/components/wechat/mapData.mjs`，改正文时同步），并新增网站扫码登录路线页；其余 11 篇尚未按新结构改写。

## 路线页、改写与事实复核（2026-11-27 完成，2026-11-28 发布）

6 条办理路线各有独立页面，时序数据在 `.vitepress/theme/components/wechat/flows.mjs`，由 `WechatFlow.vue` 渲染；改正文时同步 `mapData.mjs` 与 `flows.mjs`。02–11 按“结论在前、主线可见、材料与参数折叠”改写。`public/wechat/` 中不再引用的 4 张 SVG 已于 2026-11-29 删除；`diagrams.mjs` 仍会写出它们，运行后不要提交无引用的产物。

按官方页面复核后修正：付款码支付仍为 V2；网页授权限已认证服务号及部分认证类型公众号，`unionid` 仅 `snsapi_userinfo` 返回；订阅号现称公众号；公众号开发配置迁至微信开发者平台；发布类与菜单接口的账号限制；图文插入小程序无需关联；小程序发布前需备案，手机号快速验证按次收费，隐私同意需同步；网站应用需登记表并先添加类目；通知验签后 5 秒内应答；交易账单中的退款不代表退款成功；Native 可绑定应用类型与 H5 支付主体限制；小店仅企业与个体工商户入驻；小店和云开发文档链接已迁移。

未能用官方页面确认、正文只作提示或保持原有概括表述的内容：小店类目保证金现行金额，视频号创建、角色分配、认证和移动端开播条件，后台手工配置菜单与手工发表的账号限制，各类消息能力的账号适用范围，小游戏版号与防沉迷细则，微信搜索与广告回传，移动应用包名签名要求，开放平台登录后页面的表单、费用与审核时长，开放平台绑定的主体要求。带货说明页版本为 2024-11-19，是否有更新版本未确认。没有使用真实微信账号联调、部署云函数或发起支付。

本地验收：Node 24 全站构建通过；18 个微信页面在 5 种宽度与浅深色下无溢出和时序图裁切，99 个带锚点的链接有效；12 个旧地址跳转、搜索框点击、导航与图片放大正常。11 篇正文直接可见汉字（不含折叠区与代码）较 2026-11-24 发布版由约 1.88 万减到约 0.82 万。
