---
title: 04. OpenID Connect 登录
description: 从一次“登录成了别人”的漏洞讲起，说明 ID Token 的结构、逐项校验的理由、公钥轮换和用户主键，并给出可运行的校验代码。
---

# 04. OpenID Connect 登录

某个应用这样实现登录：拿到访问令牌，查一下用户资料，查到谁就算谁登录。上线后有人投诉，自己的账户里出现了别人的操作记录。

原因在[第 1 篇](./01-overview)提过：令牌是真的，却是别的应用申请来的。这一篇讲 OpenID Connect（OIDC）怎样补上这个缺口，每一项检查挡住什么，以及哪些第三方登录其实不是 OIDC。

<!-- video:start -->
::: tip 配套视频 · 3:28
[B 站观看](https://www.bilibili.com/video/BV1krU2zrEGR)（12-27 公开）　[课程站观看](https://www.niuwancheng.cn/auth-course/#ep4)　[动手实验：检查 ID Token](https://www.niuwancheng.cn/auth-course/#lab4)
:::
<!-- video:end -->

## 加一个 openid，多一张票

流程还是[第 2 篇](./02-authorization-code)的授权码流程，只在授权请求的 `scope` 里加上 `openid`，再加一个随机值 `nonce`：

```text
scope=openid profile photos.read
nonce=n-0S6_WzA2Mj
```

换令牌时，返回里就会多出一个 `id_token`。

![同一次换令牌得到两张票：ID Token 留在快印用于建立登录，访问令牌交给相册接口](/auth/two-tokens.svg)

两张票从同一个响应里出来，之后走的路完全不同。ID Token 由快印自己检查，检查通过后任务就结束了；访问令牌被带去调用接口，快印不解析它。把 ID Token 发给接口当通行证，或者用访问令牌判断谁登录了，都是走错了路。

## ID Token 里写了什么

它是一个 JWT，用两个点分成三段：头、内容、签名。前两段只是 Base64URL 编码，任何人都能解开看，**没有加密**，所以不要往里放敏感资料。解开内容一段：

```json
{
  "iss": "https://id.shiguang.example",
  "aud": "kuaiyin",
  "sub": "u_7f3a",
  "iat": 1798000000,
  "exp": 1798000600,
  "nonce": "n-0S6_WzA2Mj"
}
```

| 字段 | 意思 | 快印怎么用 |
| --- | --- | --- |
| `iss` | 谁签发的 | 与配置里的拾光地址完全一致 |
| `aud` | 发给谁 | 必须包含快印自己的 `client_id` |
| `sub` | 用户在拾光内的编号 | 和 `iss` 一起作为用户主键 |
| `exp` | 什么时候过期 | 过了就拒绝，允许少量时钟误差 |
| `nonce` | 这次登录的随机值 | 与会话里保存的比较 |

## 每一项检查挡住什么

下面是一段可以运行的校验代码。生产环境应当使用成熟的库，这里写出来是为了看清库在做什么：

```js
import { createPublicKey, verify } from 'node:crypto';

function verifyIdToken(token, { issuer, clientId, nonce, jwks, now = Date.now() / 1000, skew = 60 }) {
  const [h, p, s, extra] = token.split('.');
  if (!h || !p || !s || extra !== undefined) throw new Error('格式不对');
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  if (header.alg !== 'RS256') throw new Error('算法不在允许范围');
  const jwk = jwks.keys.find(key => key.kid === header.kid);
  if (!jwk) throw new Error('找不到公钥');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verify('sha256', Buffer.from(`${h}.${p}`), key, Buffer.from(s, 'base64url'))) throw new Error('签名不对');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  if (claims.iss !== issuer) throw new Error('签发者不对');
  const audience = [claims.aud].flat();
  if (!audience.includes(clientId)) throw new Error('不是发给本应用的');
  if (audience.length > 1 && claims.azp !== clientId) throw new Error('azp 不对');
  if (typeof claims.exp !== 'number' || now >= claims.exp + skew) throw new Error('已过期');
  if (claims.nonce !== nonce) throw new Error('nonce 不一致');
  return claims;
}
```

用一对本地生成的密钥签出一张正常的票，再造六张有问题的，Node.js 24 上的结果是：

| 造假方式 | 被哪一步拦下 |
| --- | --- |
| 把 `sub` 改成管理员 | 签名不对 |
| 把头里的 `alg` 改成 `none` | 算法不在允许范围 |
| 用发给别的应用的票 | 不是发给本应用的 |
| 用过期 2 分钟的票 | 已过期 |
| 重放上一次登录的票 | nonce 不一致 |
| 换一家签发者 | 签发者不对 |

第三行就是开头那次事故。票的签名、有效期全部正确，只有 `aud` 能看出问题。

第二行也值得留意：算法必须由快印的配置决定，不能由票自己说了算。历史上有库遇到 `alg: none` 就跳过签名检查，任何人都能给自己签一张票。

接入现成的库时，逐一确认 `aud` 和 `nonce` 的检查真的打开了。有些库在没有传入预期值时会跳过检查，而不是报错。

## nonce 和 state 有什么不同

两个都是出发前生成的随机值，检查的位置不同。`state` 随回调地址回来，确认“这次回调是我发起的”；`nonce` 写在签名保护的票里面，确认“这张票是为这次登录签发的”。前者在换令牌之前检查，后者在拿到票之后检查。

## 公钥从哪里来

签发者在固定位置公开自己的配置：

```text
https://id.shiguang.example/.well-known/openid-configuration
```

里面列出授权端点、令牌端点和 `jwks_uri`，后者是公钥列表。快印只需要配置签发者地址，其余自动取得。

密钥会定期更换。票的头里有 `kid`，指明用的是哪一把。快印缓存公钥列表，遇到没见过的 `kid` 时重新拉取一次。拉取要限制频率，否则攻击者不停提交伪造的 `kid`，就能让快印不停地访问拾光。也不要去下载票里自带的公钥地址，那是攻击者可以随便填的。

## 用户主键不要用邮箱

`profile`、`email` 这类范围能取到更多资料，有的写在 ID Token 里，有的要拿访问令牌请求 UserInfo 接口。规范要求 UserInfo 返回的 `sub` 与 ID Token 的完全一致，不一致就不能用。

邮箱适合展示和联系，不适合认人。小周换了邮箱，快印会给他新建一个账户；公司把离职员工的邮箱分给新人，新人登录后看到的是前任的数据。稳定的主键是 `iss` 加 `sub`。确实要按邮箱合并旧账户时，至少确认 `email_verified`，并让用户登录原账户确认一次。

## 票验完了，登录才刚开始

检查通过后，快印建立自己的会话，给浏览器一个会话 cookie，ID Token 的任务就完成了。会话保持多久由快印决定，与 `exp` 无关。登录成功时要更换会话编号，防止攻击者提前塞给用户一个已知编号，等他登录后再拿来用。

## 有些第三方登录只有 OAuth

不少平台的登录早于 OIDC，或者自己做了扩展：没有 ID Token，用户编号叫别的名字，还可能区分“在这个应用里的编号”和“跨应用的编号”。接入前确认三件事：有没有发现文档、支不支持 `openid`、有没有公钥列表。

三样都没有，就按平台文档在**服务端**用授权码换取用户编号，前端传来的编号一律不信。[微信网站扫码登录](/docs/wechat/website-scan-login)就是这种情况，它的 `openid` 是用户编号的字段名，和这里的 `openid` 范围只是重名；跨应用识别同一用户的办法见[开放平台与跨应用身份](/docs/wechat/open-platform-and-identity)。

开头的应用最后改了两处：登录改为检查 ID Token，用户主键从邮箱换成 `iss` 加 `sub`。现在它知道来的是谁了。那么这个人离职以后，已经发出去的令牌会怎样？[下一篇](./05-tokens-and-sessions)接着讲。
