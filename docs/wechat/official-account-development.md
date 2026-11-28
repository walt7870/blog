---
title: 05. 公众号：消息、网页与触达
description: 账号类型差异、菜单与消息服务器、网页授权、JS-SDK 和消息提醒的接入要点。
---

# 05. 公众号：消息、网页与触达

**发图文在后台就能完成；要接收事件、调用接口或在网页里识别用户，才需要开发。** 菜单进网页服务的办理顺序见[公众号网页服务路线](./menu-web-service)。

## 先分清账号类型

原来的“订阅号”现在称为**公众号**，**服务号**单独列出，开发文档也分开了。本专题标题和泛指处的“公众号”包含两者，涉及权限时会分别写明。[公众号开发文档](https://developers.weixin.qq.com/doc/subscription/guide/)

| 能力 | 需要核对 |
| --- | --- |
| 用接口创建菜单 | 公众号仅限已认证的企业主体；服务号可调用。这是接口限制，后台配置菜单以后台实际功能为准。[菜单接口](https://developers.weixin.qq.com/doc/subscription/api/custommenu/api_createcustommenu.html) |
| 用接口发布内容 | 自 2025 年 7 月起，个人主体、未认证企业主体和不支持认证的账号被收回发布类接口权限。[发布能力](https://developers.weixin.qq.com/doc/subscription/guide/product/publish.html) |
| 网页授权 | 已认证服务号，以及已认证的政府、事业单位、媒体类型公众号。[网页授权](https://developers.weixin.qq.com/doc/service/guide/h5/auth.html) |

选类型前先想清楚：是否主要发内容，是否要在菜单里提供服务，是否要在网页里识别用户。

## 一个菜单按钮会触发什么

网页型菜单打开网址，小程序型菜单跳到已关联的小程序，事件型菜单把点击事件推送给你的服务器。用已关注账号的手机点真实菜单测试。

![点击事件型菜单时各方的消息方向](/wechat/account-events.svg)

[查看大图](/wechat/account-events.svg)

## 接收消息和事件

开发配置（`AppSecret`、IP 白名单、服务器地址、Token、消息加密方式）已迁到**微信开发者平台**，按账号进入开发密钥和消息推送配置。[迁移说明](https://developers.weixin.qq.com/doc/subscription/guide/dev/migration.html)

三条必须做到：

1. **验签。** 配置服务器地址时的验证请求用 `signature`；安全模式下接收消息用 `msg_signature` 验签并解密。[消息加解密](https://developers.weixin.qq.com/doc/subscription/guide/dev/push/encryption.html)
2. **5 秒内响应。** 超时后微信会重试，共三次。来不及处理时先回复 `success` 或空字符串，业务放到队列里。[被动回复](https://developers.weixin.qq.com/doc/service/guide/product/message/Passive_user_reply_message.html)
3. **去重。** 普通消息按 `MsgId`，事件按 `FromUserName` + `CreateTime`，避免重复发券或建单。

::: details URL 验证算法与处理细节
URL 验证是一个 GET 请求：把 Token、`timestamp`、`nonce` 按字典序排列、拼接后计算 SHA-1，与 `signature` 一致才原样返回 `echostr`。

正式消息记录请求摘要、解析结果和处理状态，敏感内容尽量少存。未开通或未知的事件记录后忽略。回调路由与内部管理接口分开，消息内容不直接拼进 SQL、模板或脚本。
:::

::: details access_token 与接口调用
应用级 `access_token` 是短期凭证，由一个服务统一刷新和缓存，避免多个进程互相覆盖。调用封装保留 `errcode`、`errmsg`、接口路径和自己的请求编号，并区分权限未开通、参数错误、频率受限和平台暂时不可用。[接口调用说明](https://developers.weixin.qq.com/doc/service/guide/dev/api/)
:::

## 网页授权与 JS-SDK

两者是两件事：**网页授权**用来识别用户，**JS-SDK** 用来在网页里调用微信能力。

- 网页授权域名在公众平台「设置与开发 → 账号设置 → 功能设置」填写。流程和参数见 [07 微信内 H5 授权](./website-login-and-payment#微信内-h5-授权)。它不能用于电脑网站扫码登录。
- JS 接口安全域名在微信开发者平台配置。[域名管理](https://developers.weixin.qq.com/doc/oplatform/developers/basic_func/domain.html)
- 签名用的 URL 保留协议、路径和查询参数，去掉 `#` 及其后内容。

例如从 `/booking?id=8#detail` 切到 `#time`，签名 URL 不变；`id` 变成 `9` 就要重新签名。[JS-SDK 说明](https://developers.weixin.qq.com/doc/service/guide/h5/jssdk.html)

::: details 签名接口怎样设计
```text
POST /wechat/jssdk-signature
请求：当前页面 URL、请求编号
响应：appId、timestamp、nonceStr、signature
```
服务端只为本账号的安全域名签名，缓存 `jsapi_ticket`。前端用返回值调用 `wx.config`，在 `wx.ready` 之后调用接口，拿不到 `AppSecret`、`access_token` 或票据。初始化失败时保留普通网页功能。
:::

## 消息提醒

订单状态以自己的订单查询页为准，微信消息只作提醒。发送失败、用户取消关注或权限变化时，业务订单不能停在“等待消息送达”。菜单或图文跳小程序时，参数只带场景编号；小程序里仍按自己的 `wx.login` 识别用户。

::: details 公众号验收清单
| 链路 | 验证 | 失败时 |
| --- | --- | --- |
| 服务器配置 | 验签通过并原样返回验证字符串 | 核对 Token 和加密方式 |
| 事件回调 | 重复推送只处理一次 | 按去重键记录处理状态 |
| 网页授权 | 授权与拒绝都能处理 | 清理 `code`，提供其他访问方式 |
| JS-SDK | 页面 URL 与签名 URL 一致 | 回退普通网页 |
| 消息提醒 | 发送结果可查 | 有限重试，订单页保留最终状态 |
:::
