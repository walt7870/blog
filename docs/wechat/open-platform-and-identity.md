---
title: 03. 开放平台与跨应用身份
description: 同一位顾客在公众号、小程序和网站上怎样认出来：AppID、openid、UnionID 与账号绑定。
---

# 03. 开放平台与跨应用身份

**同一位用户在公众号、小程序和网站应用里，通常是三个不同的 `openid`。** 要认出是同一个人，需要把应用绑定到同一开放平台账号并取得 `UnionID`，或让用户验证原有的业务账号。

## 三种标识各管什么

| 标识 | 范围 | 用法 |
| --- | --- | --- |
| `openid` | 一个用户在一个应用内 | 与 `AppID` 一起唯一 |
| `unionid` | 一个用户在一个开放平台账号内 | 用来关联多个应用，**可能为空** |
| `user_id` | 你的业务系统 | 订单、权限和数据归属的主键 |

![网站应用和小程序各自识别用户，再关联会员](/wechat/identity-and-login.svg)

[查看大图](/wechat/identity-and-login.svg)

按用户所在环境选登录方式：

| 用户在哪里 | 登录方式 | 注意 |
| --- | --- | --- |
| 小程序 | `wx.login` → `code2Session` | 不能嵌网站的授权地址 |
| 微信内网页 | 服务号网页授权（部分已认证的特定类型公众号也支持） | 只有 `snsapi_userinfo` 才返回 `unionid` |
| 电脑浏览器 | 网站应用扫码登录 | 见[扫码登录路线](./website-scan-login) |
| 移动应用 | 开放平台移动应用登录 | 单独申报和审核 |

## 把小程序用户接到网站上

1. 在开放平台创建网站应用，确认审核通过、登录权限获批。
2. 把小程序、公众号等绑定到同一开放平台账号。小程序的入口在微信开发者平台「我的业务 → 开放平台 → 绑定关系 → 小程序」。[UnionID 机制说明](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/union-id.html)
3. 用测试用户确认目标接口确实返回了 `UnionID`。
4. 登录时先按「`AppID` + `openid`」查找，查不到再按 `UnionID` 查找。
5. 仍然查不到时，让用户登录原账号或验证已登记的联系方式，再绑定。

不要凭昵称、头像、设备指纹或相似手机号自动合并账号，只点一下“确认”也证明不了账号归属。两个账号都有订单时暂停合并，保留各自的订单归属。绑定开放平台不会合并应用权限，每个应用仍使用自己的 `AppID`。

::: details 身份映射表怎么建
| 字段 | 约束 |
| --- | --- |
| `user_id` | 业务用户主键，不随微信应用变化 |
| `appid` + `openid` | 联合唯一 |
| `unionid` | 允许为空 |
| `source` | 小程序、公众号、网站等，用于排查 |
| `bound_at`、`last_seen_at` | 支持注销、解绑和审计 |

用户注销、解绑或主体迁移时，撤销自己的会话并保留身份历史。
:::

::: details 各种令牌和凭证能做什么
| 凭证 | 用途 | 限制 |
| --- | --- | --- |
| 小程序 `code` | 换取小程序身份 | 只能用一次 |
| `session_key` | 服务端解密或校验部分用户数据 | 不下发到小程序，不当业务登录态 |
| 网站授权 `code` | 换取网站应用令牌 | 只能用一次，不是用户 ID |
| `access_token` | 用户授权令牌与应用级接口令牌，分开缓存 | 不放前端长期保存 |
| 业务会话 | 识别自己的 `user_id` | 不跨环境、跨主体使用 |
:::

::: details 验收时记录什么
用同一个测试微信号依次访问公众号、小程序和网站，记录各自的 `AppID`、`openid`、`unionid` 和请求编号。再测用户拒绝、二维码过期、刷新回调页、换设备登录、两个账号需要合并，并确认测试与正式应用的身份互不命中、解绑后旧会话失效。
:::

::: details 软件公司替多家商户开发时：第三方平台
给开发者分配成员权限适合维护自家应用。服务商持续替多家商户发布小程序或管理公众号时，应了解开放平台的**第三方平台**：商户保有自己的账号并向服务商授权，服务商按授权方 `AppID` 保存凭据，取消授权后停止操作。代开发流程是先在开发小程序上传代码、转为模板，再提交到各个已授权小程序分别审核。代收款项属于另一套支付服务商模式。[代商家开发小程序流程](https://developers.weixin.qq.com/doc/oplatform/Third-party_Platforms/2.0/product/how_to_dev.html)
:::

官方资料：[开放平台介绍](https://developers.weixin.qq.com/doc/oplatform/open/intro.html) · [网站应用登录指南](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html) · [小程序登录](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html)
