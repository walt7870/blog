---
title: 附录：术语、错误码与上线清单
description: OAuth 2.0 与 OpenID Connect 的常用术语、错误码对应的检查方向，以及客户端、授权服务器和接口的上线检查项。
---

# 附录：术语、错误码与上线清单

这一页供接入和排错时查阅，概念的来龙去脉在各篇正文里。

## 术语

| 名称 | 含义 |
| --- | --- |
| 认证 AuthN | 确认你是谁 |
| 授权 AuthZ | 决定你能做什么 |
| OAuth 2.0 | 让应用不拿密码就能访问用户数据的授权框架 |
| OpenID Connect / OIDC | 建在 OAuth 2.0 上的登录层 |
| 授权服务器 AS | 核对身份并签发令牌的一方 |
| 身份提供方 IdP / OP | 提供登录的一方，在 OIDC 里就是授权服务器 |
| 依赖方 RP | 使用登录结果的应用，在 OIDC 里就是客户端 |
| 授权码 | 经浏览器带回的一次性取件码 |
| 访问令牌 access token | 给接口看的票，说明能做什么 |
| 刷新令牌 refresh token | 用来换新访问令牌，只交给授权服务器 |
| ID Token | 给客户端看的登录证明，一定是 JWT |
| scope | 应用申请的权限范围 |
| claim | 令牌里的一条声明，例如 `sub`、`exp` |
| PKCE | 防止授权码被截走后使用 |
| state | 把回调绑定到当前浏览器会话 |
| nonce | 把 ID Token 绑定到本次登录 |
| JWT / JWKS | 带签名的 JSON 令牌 / 公钥列表 |
| SSO | 登录一次，进入多个系统 |
| SAML | 较早的企业登录标准，使用 XML |
| SCIM | 账号同步标准 |
| BFF | 由后端代管令牌，浏览器只拿会话 cookie |
| DPoP | 把令牌绑定到私钥，偷走也用不了 |

## 错误码

| 错误 | 出现在 | 常见原因 |
| --- | --- | --- |
| `invalid_request` | 授权、令牌端点 | 缺参数、参数重复或格式不对 |
| `invalid_client` | 令牌端点 | 密钥错误，认证方式不符 |
| `invalid_grant` | 令牌端点 | 授权码或刷新令牌失效、已使用，或 PKCE 对不上 |
| `invalid_scope` | 授权端点 | 范围不存在或没有开通 |
| `unauthorized_client` | 授权、令牌端点 | 应用没有开通这种授权方式 |
| `access_denied` | 回调 | 用户拒绝，或策略不允许 |
| `login_required` | OIDC 回调 | 静默登录时没有会话 |
| `authorization_pending` | 设备授权 | 用户还没确认，按间隔继续轮询 |
| `slow_down` | 设备授权 | 轮询太快，间隔增加 5 秒 |
| `invalid_token`（401） | 接口 | 令牌过期、签名或受众不对 |
| `insufficient_scope`（403） | 接口 | 令牌有效但范围不够 |

## 上线清单

### 客户端

- 使用授权码流程，PKCE 方法为 S256
- 核对 `state`；使用 OIDC 时核对 `nonce`
- 完整校验 ID Token，用户主键为 `iss` 加 `sub`
- 令牌放在后端；cookie 设置 HttpOnly、Secure、SameSite
- 登录成功后更换会话编号
- 刷新请求串行化，失败后回到登录页，不要无限重试

### 授权服务器

- 回调地址精确匹配
- 授权码一次有效，有效期短
- 刷新令牌轮换或绑定发送方，发现重用就作废整串
- 续期时检查账号状态
- 签名密钥可以轮换，新旧公钥有重叠期

### 接口

- 校验签发者、受众、有效期、范围和算法
- 每次访问都检查数据归属
- 日志里不出现令牌、授权码和密钥
- 高风险操作实时核对，或要求重新验证

## 规范索引

| 文档 | 内容 |
| --- | --- |
| [RFC 6749](https://www.rfc-editor.org/rfc/rfc6749) | OAuth 2.0 核心 |
| [RFC 6750](https://www.rfc-editor.org/rfc/rfc6750) | Bearer 令牌用法 |
| [RFC 7636](https://www.rfc-editor.org/rfc/rfc7636) | PKCE |
| [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252) | 原生应用 |
| [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628) | 设备授权 |
| [RFC 8414](https://www.rfc-editor.org/rfc/rfc8414) | 授权服务器元数据 |
| [RFC 9068](https://www.rfc-editor.org/rfc/rfc9068) | JWT 格式的访问令牌 |
| [RFC 9207](https://www.rfc-editor.org/rfc/rfc9207) | 回调中的签发者标识 |
| [RFC 9449](https://www.rfc-editor.org/rfc/rfc9449) | DPoP |
| [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700) | 安全最佳实践 |
| [OIDC Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html) | OpenID Connect 核心 |
| [OAuth 2.1 草案](https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/) | 截至 2026 年 12 月仍是草案 |
