# 微信生态开发专题维护记录

正文在 `docs/devlanguage/wechat/`，从“开发与架构 → 开发语言”进入。适用范围是中国大陆常见开发与经营场景。开通条件核对日期为 2026-11-24，地区、类目、应用资质、费率和结算周期按具体账号重新确认。

## 阅读设计和核实基线

- 总览、01、02 用同一家门店的公告、预约和实物销售划分平台原生操作和自建业务。备案与官网审核按不同对象解释。[微信公众平台](https://mp.weixin.qq.com/) · [网站应用审核规范](https://developers.weixin.qq.com/doc/oplatform/Website_App/operation.html)
- 03、07 追踪电脑网站与微信内网页的不同授权对象，核查网站审批、域名、作用域、一次性 code 与服务端会话。[开放平台](https://developers.weixin.qq.com/doc/oplatform/open/intro.html) · [网站登录](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html) · [网页授权](https://developers.weixin.qq.com/doc/service/guide/h5/auth.html)
- 04、09 从预约页面的本地选时段，到测试云环境中的单名额条件更新。准入、体验版本、隐私和订阅另分环节。小程序界面示例与云端示例可分别运行。[小程序登录](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html) · [云开发](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html) · [数据库更新返回值](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/reference-sdk-api/database/collection/Collection.update.html)
- 05 区分公众平台发文、菜单事件、被动回复与网页调用，并用路径、查询串和片段演示签名 URL。[服务号 JS-SDK](https://developers.weixin.qq.com/doc/service/guide/h5/jssdk.html)
- 06 从视频号发内容、小店商品上架及关联直播，到商家自行发货或通过 API 驱动仓库。08 另用自建订单演算部分退款，区分接口受理、退款成功和银行结算。[微信小店 API](https://developers.weixin.qq.com/doc/channels/API/introduction.html) · [支付成功通知](https://pay.weixin.qq.com/doc/v3/merchant/4012791861) · [申请退款](https://pay.weixin.qq.com/doc/v3/merchant/4012791903) · [查询退款](https://pay.weixin.qq.com/doc/v3/merchant/4013071041)
- 10 面向自建服务解释回调、幂等、权限、对账和恢复。11 是相邻产品选读，用小游戏、移动应用、企业微信、搜索和广告的入口与身份解释适用范围。[小游戏](https://developers.weixin.qq.com/minigame/dev/guide/) · [企业微信](https://developer.work.weixin.qq.com/)

## 图稿、审查与验证

`node .maintenance/wechat-ecosystem/diagrams.mjs` 可重新生成 `public/wechat/` 的七张 SVG，分别展示业务记录归属、入口选型、登录身份、公众号事件、小店订单、小程序支付和预约验收。机制相同的章节共用图。开通材料、实际代码与相邻产品的对照直接保留为表格或可运行示例。

两轮独立模拟读者审查围绕能否从零开始、申请主体和材料、原生经营与自建预约、不同订单来源、退款确认、文题对应展开。根据阅读反馈补入可运行的预约页、公众号事件、商家订单与退款举例，并校正扫码登录的两项审核结果和前端状态重置的表述。此处为模拟试读。微信后台申请、云环境部署、支付和退款需要持有对应账号，在本次博客验收中未办理。

逐页记录由 `.maintenance/content-audit/reviews/` 管理。复验应覆盖分类入口和专题共 13 个路由、实际站点 base、Pagefind 结果跳转，以及桌面和手机浅深色。公开发布时同时比较线上旧页面、已有资源和新增文件。
