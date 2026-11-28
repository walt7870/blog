---
title: 09. 微信云开发、云托管与自建服务端
description: 云开发、云托管和自建服务端怎样选，并用一个预约实验验证名额不被重复占用。
---

# 09. 微信云开发、云托管与自建服务端

**先看业务需要什么后端，再决定运行在哪里。** 三种方式都能承载业务；身份、订单状态、权限和对账无论放在哪里都要自己设计。

## 三种后端形态

| 形态 | 适合 | 平台提供 | 仍要自己负责 |
| --- | --- | --- | --- |
| 云开发 | 小程序、小游戏、公众号网页的轻量服务 | 数据库、存储、云函数等 | 数据模型、权限规则、业务状态、成本 |
| 云托管 | 已有服务端代码，希望托管在微信云 | 容器部署、弹性伸缩 | 应用本身、数据库设计、回调幂等、发布 |
| 自建服务端 | 多端复杂业务，或已有基础设施 | 完全自控 | 全部基础设施与运维 |

资源规格、计费和免费额度经常调整，开通前看当前计费页。

下面几种情况通常保留自建服务端：多个端和内部系统共用同一业务；订单与对账需要消息队列和人工补偿；已有统一身份、审计或风控；需要专用网络、数据库或跨云容灾；有长任务或大量文件处理。小程序也可以把云函数当接口层，再调用自己的服务。

无论放在哪里，前端只提交业务输入；服务端重新校验用户、价格、库存和权限。数据库安全规则限制直接访问，关键写操作放在服务端。

## 让两个顾客争用同一个测试名额

第 04 篇的页面把“周六上午”保存在手机上。现在假设该时段只有一名师傅，两台手机都可以选它，但数据库只允许一位顾客预约。可以在绑定本小程序的独立云开发测试环境中做一次实验。

1. 在云开发控制台创建集合 `booking_slots`，权限选为仅管理端可读写。在集合里新建一条 JSON 记录 `{"_id":"sat-am","bookedBy":""}`。其中空字符串表示该名额仍可预约。
2. 在开发者工具的云函数目录新建 Node.js 云函数 `reserveSlot`，保留模板中的 `wx-server-sdk` 依赖，把下方代码放入函数目录的 `index.js`。选择目标测试环境，上传并部署，在云端安装依赖。

```js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const slots = cloud.database().collection('booking_slots')

exports.main = async ({ slotId }) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID || slotId !== 'sat-am') throw new Error('请从测试小程序选择有效时段')

  const change = await slots.where({ _id: slotId, bookedBy: '' })
    .update({ data: { bookedBy: OPENID } })
  if (change.stats.updated === 1) return { status: '已预约', slotId }

  const current = await slots.doc(slotId).get()
  return { status: current.data.bookedBy === OPENID ? '已预约' : '名额已满', slotId }
}
```

3. 在小程序 `app.js` 的 `onLaunch` 中调用 `wx.cloud.init({ env: '你的测试环境ID' })`。编译后在开发者工具的**小程序调试器**中执行下列调用。接入页面时，可以把同一调用放到“确认预约”按钮的处理函数中，仅在用户确认后提交。

```js
wx.cloud.callFunction({ name: 'reserveSlot', data: { slotId: 'sat-am' } })
  .then(({ result }) => console.log(result.status))
  .catch(() => console.error('未取得预约结果，请核对环境、部署状态和测试记录后重试'))
```

第一次应得到“已预约”，同一用户重复提交仍得到“已预约”。换另一个有体验权限的微信账号，在同一环境预览并提交，应得到“名额已满”。允许写入的条件和写入动作在同一次数据库更新中执行；服务端从微信调用上下文取用户标识，只把预约结果返回客户端。若函数报错，先查环境里是否确实存在初始记录。恢复测试时由管理员把测试记录的 `bookedBy` 清空。[云函数调用身份](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloud/reference-sdk-api/utils/Cloud.getWXContext.html) · [条件更新与返回值](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloud/reference-sdk-api/database/collection/Collection.update.html)

这个练习只保存一个时段的归属。正式业务应为每个日期、时段和服务人员分配独立记录；需要同时写预约单和扣减名额时，应在同一事务中完成。订金到账与退款再按[微信支付](./wechat-pay)的交易结果更新。

## 环境与密钥

开发、体验和正式版本的业务数据要隔离（可以共用同一小程序 `AppID`）。`AppSecret`、商户私钥和 API v3 密钥放在密钥管理系统里，不进前端包和日志。

::: details 每个环境要记录什么
- 环境 ID、绑定的 `AppID`、域名和回调地址。
- 数据库、对象存储、日志和定时任务的范围。
- 云函数版本、环境变量和依赖锁文件。
- 测试账号、测试订单和清理方式。

正式环境不复用体验环境的用户数据、商户号和回调地址。
:::

::: details 云函数里调用微信接口和支付
云函数调用部分微信能力时可以省去 `access_token` 管理，使用前确认调用主体、环境权限和配额。涉及支付时仍要保存自己的订单号、校验金额、处理通知、查单、退款和对账。外部回调先验签、落库，再异步处理；函数超时重试时靠事件 ID、订单号和状态版本保证不重复处理。
:::

::: details 从云开发迁移到自建服务端
1. 导出用户、身份映射、订单、支付和文件，核对数量与校验值。
2. 实现同等的接口、回调和权限规则，先用只读流量验证。
3. 双写或事件同步期间按事件 ID 和版本号去重，记录差异，不覆盖原记录。
4. 切换后保留旧回调和查询，直到未完成订单、退款和重试队列清空。
5. 关闭旧环境前完成备份、密钥轮换和回退演练。

迁移结束时应能说清每条订单的最终状态、对应的平台单号和尚未处理的事件。
:::

官方资料：[云开发介绍](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloud/basis/getting-started.html) · [云托管介绍](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloudrun/src/basic/intro.html)
