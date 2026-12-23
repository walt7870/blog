---
title: 认证与授权：OAuth 2.0 与 OpenID Connect
description: 从“为什么不能把密码交给别的应用”讲到单点登录，六篇文章配六集视频和六个可操作的实验。
---

# 认证与授权：OAuth 2.0 与 OpenID Connect

小周想把存在“拾光相册”里的照片，交给“快印”印成一本相册。快印需要读到照片，小周却不该把拾光的密码告诉它。怎样只给照片、只给几个小时、随时能收回，就是这个专题要解决的问题。

解决它的标准叫 OAuth 2.0，负责**授权**：一个应用能替用户做什么。“用拾光账号登录快印”是另一件事，叫**认证**：来的人是谁，由建在 OAuth 2.0 之上的 OpenID Connect（简称 OIDC）负责。两者共用一套跳转流程，发出的票却不同，很多登录漏洞就出在把两张票混着用。

![六篇文章沿一次授权从出发到收回依次展开](/auth/series-map.svg)

全部文章都用小周、快印、拾光这一个虚构案例，读过第一篇就能看懂后面的角色。需要的基础是知道浏览器跳转和 HTTP 请求大概是什么。

## 按顺序读，或者按问题找

| 文章 | 适合带着这个问题来 |
| --- | --- |
| [01. 认证与授权全景](./01-overview) | OAuth 和登录到底是什么关系 |
| [02. 授权码流程](./02-authorization-code) | 点一下“授权”，浏览器为什么要跳两次 |
| [03. 三道防护：PKCE、state 与回调地址](./03-pkce-state-redirect) | 授权码被截走、被掉包怎么办 |
| [04. OpenID Connect 登录](./04-openid-connect) | 拿到令牌能不能算登录成功 |
| [05. 令牌与会话](./05-tokens-and-sessions) | 账号已经停用，为什么接口还能访问 |
| [06. 单点登录与方案选择](./06-sso-and-choices) | 该用 OIDC、SAML、API Key 还是普通会话 |
| [附录：术语、错误码与上线清单](./appendix-reference) | 看到 `invalid_grant` 该查什么 |

已经在接入的读者，可以先看第 2 篇末尾的排错表，再回头补原理。要接微信登录，先读第 2、4 篇，再看[网站扫码登录](/docs/wechat/website-scan-login)，那里有平台自己的参数和审批步骤。

## 配套视频与实验

<!-- videos:start -->
六集收在 B 站合集[《认证与授权：OAuth 2.0 与 OpenID Connect》](https://space.bilibili.com/181407346/lists/9875855?type=season)，每天公开一集，日期写在链接后面；课程站可以直接看完全部六集。

| 集 | 主题 | 时长 | 观看 | 实验 |
| --- | --- | --- | --- | --- |
| 01 | 认证与授权全景 | 3:31 | [B 站](https://www.bilibili.com/video/BV1SuUmzHEMq)（12-24）· [课程站](https://www.niuwancheng.cn/auth-course/#ep1) | [交密码和交令牌的区别](https://www.niuwancheng.cn/auth-course/#lab1) |
| 02 | 授权码流程 | 3:39 | [B 站](https://www.bilibili.com/video/BV1TGUmznEit)（12-25）· [课程站](https://www.niuwancheng.cn/auth-course/#ep2) | [逐步走完授权码流程](https://www.niuwancheng.cn/auth-course/#lab2) |
| 03 | 三道防护 | 3:20 | [B 站](https://www.bilibili.com/video/BV1PBU2zCEEt)（12-26）· [课程站](https://www.niuwancheng.cn/auth-course/#ep3) | [三种攻击的攻防台](https://www.niuwancheng.cn/auth-course/#lab3) |
| 04 | OpenID Connect 登录 | 3:28 | [B 站](https://www.bilibili.com/video/BV1krU2zrEGR)（12-27）· [课程站](https://www.niuwancheng.cn/auth-course/#ep4) | [检查 ID Token](https://www.niuwancheng.cn/auth-course/#lab4) |
| 05 | 令牌与会话 | 3:16 | [B 站](https://www.bilibili.com/video/BV1NaU2zmE9U)（12-28）· [课程站](https://www.niuwancheng.cn/auth-course/#ep5) | [停用账号后还能用多久](https://www.niuwancheng.cn/auth-course/#lab5) |
| 06 | 单点登录与方案选择 | 3:14 | [B 站](https://www.bilibili.com/video/BV1NvU2z1E7a)（12-29）· [课程站](https://www.niuwancheng.cn/auth-course/#ep6) | [单点登录与选型](https://www.niuwancheng.cn/auth-course/#lab6) |
<!-- videos:end -->

实验都在浏览器里运行，请求和令牌是页面内模拟的，不连接真实账号。建议先看视频或正文，再到实验里故意改错一个参数，看流程断在哪一步。

## 读完应能做到

- 画出授权码流程，指出授权码和访问令牌各自走哪条路。
- 说明 PKCE、`state` 和回调地址匹配分别挡住哪一种攻击。
- 检查一段登录代码有没有把访问令牌当成登录证明。
- 估算停用一个账号后，旧令牌最长还能用多久。
- 为一个新系统选定登录和接口授权方案，并说出不需要哪些东西。
