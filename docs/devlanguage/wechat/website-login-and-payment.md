---
title: 07. 网站与微信内 H5：授权、登录与网页能力
description: 说明网站应用审核、PC 扫码登录、微信内 H5 授权以及网站会话的安全边界。
---

# 07. 网站与微信内 H5：授权、登录与网页能力

网站开发最容易把两类能力混在一起：用户登录属于微信开放平台的网站应用，收款属于微信支付商户体系。一个网站可以先接入扫码登录，之后再申请支付；登录成功也不代表已经具备收款资格。支付的完整交易链路放在[08. 微信支付：支付、退款与对账](./wechat-pay)中。

![网站扫码登录与小程序登录的身份流转](/wechat/identity-and-login.svg)

[查看大图](/wechat/identity-and-login.svg)

## 先判断用户在哪里

| 场景 | 登录入口 | 支付入口 | 典型参数或凭证 |
| --- | --- | --- | --- |
| PC 浏览器 | 网站应用微信扫码登录 | Native 支付，可生成扫码支付二维码 | 网站应用 `AppID`、OAuth `code` |
| 微信内 H5 | 公众号网页授权或已有业务会话 | 符合准入条件的商户可接 JSAPI 支付 | 公众号 `AppID`、用户 `openid` |
| 小程序 | `wx.login` | 小程序支付 | 小程序 `AppID`、用户 `openid` |

登录能力和支付能力可以组合，但每种组合都需要对应的 `AppID` 与商户号关系、用户身份和前端运行环境。不要把 PC 网站二维码支付改写成小程序支付，也不要把前端拿到的支付参数当成已支付凭证。

网站按实际提供的功能选择相应配置；只提供 PC 扫码登录时，先配置第一项。

| 配置 | 作用 | 常见错误 |
| --- | --- | --- |
| 网站应用授权域名 | 限制 PC 扫码登录的 `redirect_uri` | 域名、协议或端口与回调实际值不一致 |
| 公众号网页授权域名 | 允许微信内 H5 获取网页授权 | 把网站应用的域名配置误当成公众号授权域名 |
| 业务域名与 JS 接口安全域名 | 按后台规则设置网页业务域名；调用 JS-SDK 需校验 JS 接口安全域名 | 页面可打开，但签名或 JS-SDK 初始化失败 |

这些配置都应在正式域名、HTTPS 证书和反向代理规则确定后再填写。开发环境可以使用体验域名或受控测试入口，不能让测试回调地址和正式会话共享同一个密钥与数据库。

## PC 网站扫码登录

### 1. 生成授权请求

服务端生成随机 `state` 并存入短期会话，然后把浏览器重定向到：

```text
https://open.weixin.qq.com/connect/qrconnect
  ?appid=WEBSITE_APPID
  &redirect_uri=URLENCODED_CALLBACK
  &response_type=code
  &scope=snsapi_login
  &state=RANDOM_STATE#wechat_redirect
```

用户同意后浏览器回到注册的回调地址；按网站登录指南，拒绝时不会重定向，原登录页应允许重新发起。符合条件且已登录的桌面微信也可能提示在本机直接确认。`redirect_uri` 的域名必须与网站应用配置的授权域名匹配。生产环境使用 HTTPS，回调只接受预期的 Host、路径和协议。`state` 校验失败时立即终止登录，不要根据 URL 中的 `openid` 或昵称直接登录。

### 2. 用 code 换取令牌

服务端调用：

```text
GET https://api.weixin.qq.com/sns/oauth2/access_token
  ?appid=WEBSITE_APPID
  &secret=WEBSITE_APPSECRET
  &code=CODE
  &grant_type=authorization_code
```

成功响应通常包含 `access_token`、`expires_in`、`refresh_token`、`openid`、授权范围以及满足条件时的 `unionid`。服务端随后按业务规则绑定用户并创建自己的会话。微信令牌的生命周期不等于业务会话的生命周期，业务会话应由自己的 Cookie、令牌轮换和注销策略控制。

回调处理要同时检查 `state`、回调来源、`code` 是否已消费和登录会话是否仍然存在。`code` 只能使用一次，用户刷新回调页时应跳转到干净 URL，不能再次调用换票接口。服务端日志记录 request ID 和错误码即可，禁止记录 `AppSecret`、完整授权 URL 或可复用的令牌。

## 微信内 H5 授权

微信内 H5 可通过已获网页授权权限的服务号等账号接入。在微信内访问 `https://open.weixin.qq.com/connect/oauth2/authorize`，携带公众号 `appid`、编码后的 `redirect_uri`、`response_type=code`、对应 `scope` 和会话 `state`，以 `#wechat_redirect` 结束。`snsapi_base` 只用于静默取得用户标识，`snsapi_userinfo` 会涉及用户授权和可获取信息范围。授权域名、JS 接口安全域名和网页业务域名可能是不同配置项，应该逐项核对。

网页需要调用 JS-SDK 时，服务端根据当前页面 URL 生成短期签名，前端使用 `wx.config` 完成校验。参与 JS-SDK 签名的 URL 含查询参数，忽略 `#` 及其后部分。把签名失败和用户未授权分成两类错误，才能正确恢复。

## 网站登录后的业务边界

网站自己的会话应包含业务用户 ID、登录时间、会话版本和必要的设备风险信息。`access_token` 只用于调用微信接口，不能作为前端长期登录凭证。用户注销、解绑微信或更换主体时，服务端应撤销自己的会话并按业务规则处理绑定关系。

微信回调页面只负责完成一次登录交换，然后跳转到不带 `code` 的干净 URL。用户刷新页面不会重复消费 `code`。登录失败需要保留重试按钮和可定位的 request ID，不能让用户只能回到首页重新猜测原因。

网站会话建议使用 `HttpOnly`、`Secure` 和合适的 `SameSite` 属性，敏感操作增加业务二次确认或风险校验。跨站请求保护使用一次性 `state` 和自己的 CSRF 策略，微信授权成功只说明微信完成了授权，不代表用户已经通过业务权限检查。

## 开通条件的边界

| 能力 | 主要开通对象 | 典型材料或配置 | 与已有小程序的关系 |
| --- | --- | --- | --- |
| 网站扫码登录 | 微信开放平台网站应用 | 网站应用审核、授权域名、`AppID`/`AppSecret` | 可在同一开放平台下关联 `UnionID`，不能复用小程序 `AppID` |
| 微信内 H5 授权 | 公众号 | 网页授权域名、网页业务域名、授权作用域 | 与小程序登录独立，用户关联需要 `UnionID` 或显式绑定 |

开通页面和接口权限会随账号类型、主体和版本调整。提交前重新核对控制台状态、授权域名、回调路径和 HTTPS 证书。完整的支付开通、支付方式与交易验收见[08. 微信支付：支付、退款与对账](./wechat-pay)。

官方入口见[网站应用微信登录开发指南](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html)、[微信开放平台介绍](https://developers.weixin.qq.com/doc/oplatform/open/intro.html)和[微信开放文档](https://developers.weixin.qq.com/)。
