---
title: 07. 网站与微信内 H5：授权、登录与网页能力
description: 电脑网站扫码登录与微信内网页授权的区别、接口参数和网站会话的安全要求。
---

# 07. 网站与微信内 H5：授权、登录与网页能力

**电脑网站扫码登录和微信内网页授权是两套能力：** 前者在开放平台申请网站应用，后者用具备网页授权权限的服务号等账号。登录和收款也分开开通。

## 先判断用户在哪里

| 场景 | 登录 | 收款 |
| --- | --- | --- |
| 电脑浏览器 | 网站应用扫码登录 | Native 支付（扫码付款） |
| 微信内网页 | 服务号网页授权 | JSAPI 支付 |
| 小程序 | `wx.login` | 小程序支付 |

网站应用的 `AppID` 只用于登录。支付下单要使用可与商户号绑定的应用类型的 `AppID`，见 [08 微信支付](./wechat-pay#先确定收款方和支付产品)。

## 电脑网站扫码登录

开通步骤、时序和验证方法见[网站扫码登录路线](./website-scan-login)，这里是接口要点。

::: details 授权地址
```text
https://open.weixin.qq.com/connect/qrconnect
  ?appid=WEBSITE_APPID
  &redirect_uri=URLENCODED_CALLBACK
  &response_type=code
  &scope=snsapi_login
  &state=RANDOM_STATE#wechat_redirect
```
`redirect_uri` 的域名要与网站应用配置的授权域名一致，生产环境使用 HTTPS。用户同意后浏览器回到回调地址；拒绝时不会重定向，原登录页要能重新发起。已登录桌面微信的用户可能看到本机快速确认。
:::

::: details 用 code 换取令牌
```text
GET https://api.weixin.qq.com/sns/oauth2/access_token
  ?appid=WEBSITE_APPID
  &secret=WEBSITE_APPSECRET
  &code=CODE
  &grant_type=authorization_code
```
成功响应含 `access_token`、`expires_in`、`refresh_token`、`openid` 和授权范围，满足条件时含 `unionid`。[网站应用登录指南](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html)
:::

## 微信内 H5 授权 {#微信内-h5-授权}

适用账号是已认证服务号，以及已认证的政府、事业单位、媒体类型公众号。授权地址以 `https://open.weixin.qq.com/connect/oauth2/authorize` 开头，带该账号的 `appid`、编码后的 `redirect_uri`、`response_type=code`、`scope` 和 `state`，以 `#wechat_redirect` 结尾。参数顺序按官方示例书写，顺序错误可能导致授权页打不开。[网页授权](https://developers.weixin.qq.com/doc/service/guide/h5/auth.html)

| `scope` | 效果 | `unionid` |
| --- | --- | --- |
| `snsapi_base` | 静默取得 `openid` | 不能指望返回 |
| `snsapi_userinfo` | 需用户同意 | 账号绑定开放平台后返回 |

服务端先校验 `state`，用 `code` 换网页授权令牌和 `openid`，按「该账号 `AppID` + `openid`」查找会员。这个令牌对应单个用户，与管理菜单用的应用级令牌分开保存。

## 域名分别配置

| 配置 | 在哪里用到 |
| --- | --- |
| 网站应用授权回调域 | 电脑扫码登录 |
| 网页授权域名 | 微信内网页授权 |
| JS 接口安全域名 | 网页调用 JS-SDK |
| 业务域名 | 按后台规则影响微信内页面的展示，不是授权的前提 |

只做电脑扫码登录时配第一项。域名、HTTPS 证书和反向代理确定后再填写；测试与正式环境不共用密钥和数据库。JS-SDK 签名规则见 [05](./official-account-development#网页授权与-js-sdk)。

## 网站会话

微信授权成功后，建立网站自己的会话：

- 会话包含业务用户 ID、登录时间和会话版本，Cookie 设 `HttpOnly`、`Secure` 和合适的 `SameSite`。
- `access_token` 只用于调用微信接口，不当前端登录凭证。
- 回调处理完跳到不带 `code` 的地址；刷新页面不重复换取身份。
- 登录失败给出重试按钮和请求编号。日志不记录 `AppSecret`、完整授权地址和令牌。
- 授权成功不等于有业务权限，敏感操作照常校验。注销、解绑时撤销会话。

官方资料：[网站应用登录指南](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html) · [开放平台介绍](https://developers.weixin.qq.com/doc/oplatform/open/intro.html)
