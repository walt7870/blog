---
title: 路线：网站扫码登录
description: 从准备官网、申请网站应用到完成授权回调和验证，一条路线办完网站微信扫码登录。
---

# 路线：网站扫码登录

**已有备案小程序，网站扫码登录仍要在[微信开放平台](https://open.weixin.qq.com/)单独申请网站应用，并取得它的微信登录权限。** 整条路线分三段：先开通，再接代码，最后验证。[在全景图上看它经过哪里](./?task=web-login)

## 一、开通：拿到两项审批结果

| 步骤 | 你要做的 | 过关标志 |
| --- | --- | --- |
| 1. 备官网 | 上线可在电脑访问的完整网站 | 审核人员能看到功能和主体信息 |
| 2. 提交应用 | 开放平台「管理中心 → 网站应用」 | 申请进入审核 |
| 3. 核对结果 | 查看应用状态和接口权限 | **应用审核通过**，且**微信登录权限获批** |
| 4. 配置应用 | 填授权回调域名，取得密钥 | 拿到网站应用自己的 `AppID`、`AppSecret` |

::: details 官网和申请材料清单
- **官网**展示实际功能、用户协议、主体与版权信息、备案信息和联系方式。小程序、公众号主页和仅供手机使用的 H5 页面不能充当申报官网。
- **材料**：先添加与应用匹配的服务类目，再提交应用名称、图标、简介、官网地址和《微信开放平台网站信息登记表》（公章与主办单位、开放平台认证主体一致），流程图等其他材料按申请页要求提供。核心功能需要登录时准备受限测试账号；官网运营主体与申请主体不同时补充授权材料。
- **主体资格**按类目核对。个人可申请的类目、认证要求、费用和办理时间，以当次申请页为准。[网站应用审核规范](https://developers.weixin.qq.com/doc/oplatform/Website_App/operation.html)
:::

## 二、接入：一次登录怎样走完

<WechatFlow name="web-login" />

`AppSecret` 和换到的令牌只留在服务端。网站用自己的会话识别用户。`code` 只能使用一次，所以回调处理完要跳到不带 `code` 的页面。

::: details 第 2 步：授权地址
```text
https://open.weixin.qq.com/connect/qrconnect
  ?appid=WEBSITE_APPID
  &redirect_uri=URLENCODED_CALLBACK
  &response_type=code
  &scope=snsapi_login
  &state=RANDOM_STATE#wechat_redirect
```
`redirect_uri` 的域名要与网站应用配置的授权域名一致，生产环境使用 HTTPS。
:::

::: details 第 6 步：服务端换取身份
```text
GET https://api.weixin.qq.com/sns/oauth2/access_token
  ?appid=WEBSITE_APPID
  &secret=WEBSITE_APPSECRET
  &code=CODE
  &grant_type=authorization_code
```
日志记录请求编号和错误码，不记录 `AppSecret`、完整授权地址或令牌。字段说明见 [07 网站与微信内 H5](./website-login-and-payment)。
:::

## 三、验证：四种情况都要走一遍

| 测试情况 | 应该看到 |
| --- | --- |
| 手机确认登录 | 回到网站并处于登录状态，地址栏没有 `code` |
| 用户拒绝，或二维码过期 | 停在登录页，可以重新发起 |
| 刷新回调页面 | 不重复换取身份，不出现重复账号 |
| 小程序老顾客首次登录网站 | 关联成功后看到原预约；无法确认时要求验证原账号 |

最后一项需要把两个应用绑定到同一开放平台账号并取得 `UnionID`，或让顾客验证原会员账号。做法见 [03 开放平台与跨应用身份](./open-platform-and-identity)。

## 卡住时查哪里

| 现象 | 检查 |
| --- | --- |
| 选不到业务类目 | 主体类型、认证状态、行业资质 |
| 应用已过审，扫码页提示无法访问 | 登录权限、是否用了网站应用的 `AppID`、授权域名、`snsapi_login` |
| 回调后提示登录失败 | `state` 是否匹配、`code` 是否已用过、`AppID` 与密钥是否属于同一应用 |
| 登录成功但看不到原预约 | 两个应用的身份是否关联到同一会员 |
