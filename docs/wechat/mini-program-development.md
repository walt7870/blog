---
title: 04. 小程序：开发、审核与发布
description: 从能预览的预约页到备案、登录、域名、审核发布，建立一个可维护的小程序开发闭环。
---

# 04. 小程序：开发、审核与发布

小程序适合把预约、下单这类服务做成可反复使用的入口。**页面能跑起来只是第一步：数据要靠服务端保存，发布前要完成备案和审核。** 办理顺序见[预约小程序路线](./booking-mini-program)，本篇讲开发中的各个环节。

## 第一个可以预览的预约页

在微信开发者工具新建小程序项目，选 JavaScript 基础模板，保留项目的 `app.js`。在小程序源码根目录（以项目的 `miniprogramRoot` 为准）把 `app.json` 的 `pages` 首项设为 `"pages/booking/index"`。在 `pages/booking/` 下添加以下两个文件。这个练习完全在设备上运行。

`index.wxml` 显示两个候选时段，并把用户点击的时段交给页面逻辑。

```xml
<view>请选择上门时间</view>
<button wx:for="{{slots}}" wx:key="*this" data-slot="{{item}}" bindtap="selectSlot">
  {{item}}
</button>
<view wx:if="{{selected}}">已选时段：{{selected}}</view>
```

`index.js` 保存本页当前选择。

```js
Page({
  data: { slots: ['周六上午', '周六下午'], selected: '' },
  selectSlot(event) {
    this.setData({ selected: event.currentTarget.dataset.slot })
  }
})
```

点击“编译”，依次选择两个时段，页面应始终显示最后一次选择。用有项目权限的 AppID 点击“预览”，扫码在真机重复操作。此时重新编译会清空选择，门店也没有收到预约。正式提交时才需要调用服务端，由服务端检查剩余名额、占用时段并返回可再次查询的预约编号。找不到页面时先对照 `pages` 的路径、文件名和源码根目录。

需要把它接到数据库时，继续做[云函数预约实验](./cloud-development#让两个顾客争用同一个测试名额)。

## 从项目到线上版本

```text
注册主体与 AppID → 开发、真机联调 → 小程序备案（发布前完成）
  → 上传体验版 → 提交审核 → 发布 → 观察错误和反馈
```

备案可以和开发同时进行。[备案指引](https://developers.weixin.qq.com/miniprogram/product/record/record_guidelines.html)

| 位置 | 负责 | 不能做 |
| --- | --- | --- |
| 小程序前端 | 页面状态、输入校验、调用接口 | 保存 `AppSecret`、决定金额、确认支付成功 |
| 业务服务端 | 身份、权限、库存、订单、回调 | 把微信接口原始响应直接当业务模型 |

接口按业务动作命名，例如 `POST /appointments`。价格、库存和可预约时间由服务端重新查询。

::: details 上线前要准备的配置和验证方式
| 项目 | 准备 | 验证 |
| --- | --- | --- |
| 账号 | 主体、管理员、`AppID`、类目与资质、隐私保护指引、备案 | 开发者工具能用目标 `AppID` 打开项目 |
| 本地工程 | 页面路由、分包、依赖锁定 | 真机预览能进首屏 |
| 服务端 | HTTPS 地址、登录与业务接口、带请求编号的日志 | 真机调用返回业务数据 |
| 合法域名 | 请求、上传下载、WebSocket、业务域名 | 用真机逐项请求 |
| 版本 | 体验版、测试账号、审核说明、回退版本 | 体验成员能扫码进入指定版本 |

开发者工具里的开发环境不能代替真机、体验版和正式环境验证。
:::

## 登录与会话

1. 小程序调用 `wx.login()` 取得一次性 `code`。
2. 前端把 `code` 交给自己的登录接口，服务端调用 `code2Session`。
3. 服务端按「`AppID` + `openid`」查找或创建业务用户。
4. 服务端签发自己的会话，前端只保存这个业务令牌。

`session_key` 只留在服务端。`code` 只能用一次，服务端要处理网络重试带来的重复提交。

::: details 换取身份的请求与错误处理
```text
GET https://api.weixin.qq.com/sns/jscode2session
  ?appid=APPID
  &secret=APP_SECRET
  &js_code=CODE
  &grant_type=authorization_code
```
`APP_SECRET` 从服务端密钥管理读取。登录失败应区分 `code` 过期、`AppID` 不匹配、用户状态异常和服务暂时不可用。令牌过期、注销和换设备时按会话版本撤销旧令牌。
:::

## 域名与环境

开发、体验和正式环境分开使用服务地址和数据。合法域名要求 HTTPS（或 WSS）并完成 ICP 备案。[网络使用说明](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/network.html) 域名配置通过只说明请求发得出去，鉴权、数据权限和支付回调仍要单独验证。

::: details 发布前逐项核对
- `request`、`uploadFile`、`downloadFile`、`socket` 合法域名。
- 业务域名、`web-view` 域名和小程序码指向的页面。
- 证书链、反向代理 Host、真机网络。
- 测试与正式 `AppID`、商户号的对应关系。
- 日志、对象存储和回调地址没有指向测试环境。
:::

## 手机号、隐私与提醒

- **手机号：** 快速验证组件面向非个人且已认证的小程序，按次收费。用户点击按钮后得到动态凭证，由服务端换取号码；它与 `wx.login` 的 `code` 不通用。不具备条件时让用户手工填写。[手机号组件](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html)
- **隐私：** 在隐私保护指引里声明用途还不够，还要把用户已同意隐私政策同步给微信（例如使用 `agreePrivacyAuthorization` 按钮），之后才能调用声明过的接口。[隐私授权开发指南](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)
- **提醒：** 在用户点击时调用 `wx.requestSubscribeMessage` 请求订阅与服务类目匹配的模板。用户拒绝后仍能预约和查询。

::: details 页面组织与分包
页面按业务任务划分，状态至少区分加载、空数据、失败、无权限和完成。公共组件只负责稳定的视觉和交互，支付与订单状态不藏在组件内部。包体或首屏资源偏大时按使用路径分包，并测量首次启动、进入分包和弱网表现。分包只改变下载时机，不改变服务端权限。
:::

::: details 小程序码与场景参数
用不限量接口生成时 `scene` 最多 32 个字符，码里只放短参数，活动和渠道信息存在服务端场景表。默认要求目标页面已经发布；设置 `check_path=false` 可跳过页面检查，页面数量另有上限。批量生成前确认页面路径、参数长度、调用频率和物料有效期。同一用户重复扫码不应重复创建预约，渠道统计区分“到达”和“完成”。[接口说明](https://developers.weixin.qq.com/miniprogram/dev/server/API/qrcode-link/qr-code/api_getunlimitedqrcode.html)
:::

## 审核、发布与回退

体验版用正常和异常数据各走一遍完整流程。提交审核时附功能说明、测试账号、隐私政策和必要资质。发布后在正式环境再验证登录、下单、支付通知和售后入口。

每次发布记录版本号、配置快照、数据库变更和回退方案。错误率上升或关键页面白屏时先停止放量，再回退代码或关闭入口。回退代码不会撤销已经创建的订单，订单和支付状态要单独核对。

::: details 预约案例验收清单
| 阶段 | 正常结果 | 异常结果 |
| --- | --- | --- |
| 进入 | 小程序码进入预期页面并记录渠道 | 过期或未知参数进入默认页 |
| 登录 | 同一用户得到稳定的业务用户 ID | `code` 重复使用时重新登录，不重复建会员 |
| 预约 | 服务端重新计算时间和价格 | 时段冲突时保留输入并给出其他选择 |
| 支付 | 服务端收到通知后更新订单 | 取消、通知延迟和重复通知不破坏订单 |
| 发布 | 正式 `AppID`、域名、商户号一致 | 测试配置混入时阻止发布 |
:::

官方资料：[开发指南](https://developers.weixin.qq.com/miniprogram/dev/framework/) · [登录](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html) · [小程序码](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/qr-code.html) · [开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/devtools.html)
