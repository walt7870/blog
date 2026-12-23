---
title: 02. 授权码流程
description: 逐步拆开一次授权的两次跳转、每个参数的用途、令牌为什么不经过浏览器，以及流程断掉时按哪一步排查。
---

# 02. 授权码流程

小周在快印里点下“连接拾光相册”。浏览器跳到拾光，他点了同意，浏览器又跳回快印，照片出现了。前后两秒，地址栏闪过一长串参数。

这两秒里走完的就是授权码流程。这一篇把它逐步拆开，讲清每个参数的用途和令牌走过的路线，最后用同一张图排错。角色和令牌的概念见[第 1 篇](./01-overview)。

<!-- video:start -->
::: tip 配套视频 · 3:39
[B 站观看](https://www.bilibili.com/video/BV1TGUmznEit)（12-25 公开）　[课程站观看](https://www.niuwancheng.cn/auth-course/#ep2)　[动手实验：逐步走完授权码流程](https://www.niuwancheng.cn/auth-course/#lab2)
:::
<!-- video:end -->

## 为什么不直接把令牌送回来

最直接的设计，是小周同意以后，拾光让浏览器带着访问令牌跳回快印。早期的隐式模式就是这样做的。

问题出在浏览器这条路上。地址会进入历史记录，可能被浏览器扩展、页面里的第三方脚本和服务器日志读到。令牌出现在地址里，等于沿途每个人都能抄一份。

可是流程又离不开浏览器：只有在浏览器里，小周才能亲眼看到拾光的登录页，亲手点同意。

授权码流程把两件事分开。浏览器只送回一张很快失效的取件码，快印的服务器再拿着它，直接向拾光换令牌。规范把前一条路叫**前通道**，后一条叫**后通道**。

![授权码流程的五步：前三步经过浏览器，换令牌和调接口由服务器直接完成](/auth/code-flow.svg)

看图时留意颜色。橙色的三步经过浏览器，最多泄露一张授权码；蓝色的两步在服务器之间完成，令牌只出现在这里。

## 出发之前：登记应用

快印先在拾光登记应用名称和回调地址，得到两样东西：

- `client_id`：公开的应用编号，会出现在浏览器地址里。
- `client_secret`：密钥，只能放在快印的服务器上。

手机应用和纯前端网页的代码就在用户手里，藏不住密钥，这类应用不发密钥，改用[第 3 篇](./03-pkce-state-redirect)的 PKCE 保护。

## 第一步：带着请求去拾光

快印把浏览器引到这个地址（为便于阅读分了行）：

```text
https://id.shiguang.example/authorize
  ?response_type=code
  &client_id=kuaiyin
  &redirect_uri=https%3A%2F%2Fprint.example%2Fcallback
  &scope=photos.read
  &state=Xk29...
  &code_challenge=E9Melhoa...
  &code_challenge_method=S256
```

| 参数 | 作用 |
| --- | --- |
| `response_type=code` | 要授权码，不直接要令牌 |
| `client_id` | 哪个应用在请求 |
| `redirect_uri` | 结果送回哪里，要与登记的完全一致 |
| `scope` | 要哪些权限，只申请眼前用得到的 |
| `state` | 把回调和这次点击绑定在一起 |
| `code_challenge` | 换令牌时用来核对的哈希值 |

最后两项是防护，下一篇专门讲。

## 第二步：小周在拾光的页面上登录和同意

这个页面属于拾光，快印看不到小周输入了什么。手机应用应当打开系统浏览器来显示它；RFC 8252 不允许原生应用用内嵌网页承载授权页，因为宿主应用能读到内嵌网页里的输入，用户也看不到真实地址。

## 第三步：带着授权码回来

```http
HTTP/1.1 302 Found
Location: https://print.example/callback?code=SplxlOBe...&state=Xk29...
```

授权码只能使用一次，规范建议有效期不超过 10 分钟，很多实现只给一两分钟。小周点了拒绝时，回来的是 `error=access_denied`，快印要给出一个能继续操作的页面，不能停在空白页。

## 第四步：用授权码换令牌

从这一步起不再经过浏览器。快印的服务器直接请求拾光：

```http
POST /token HTTP/1.1
Host: id.shiguang.example
Authorization: Basic <client_id 与 client_secret 编码后的内容>
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code=SplxlOBe...
&redirect_uri=https%3A%2F%2Fprint.example%2Fcallback
&code_verifier=dBjftJeZ...
```

返回：

```json
{
  "access_token": "...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "...",
  "scope": "photos.read"
}
```

`scope` 以返回的为准，用户或授权服务器可能只批准了一部分。`refresh_token` 用来在访问令牌过期后换新的，不是每次都有，[第 5 篇](./05-tokens-and-sessions)再讲。

## 第五步：取照片

```http
GET /photos HTTP/1.1
Host: api.shiguang.example
Authorization: Bearer <access_token>
```

令牌放在请求头，不放进网址参数，否则又会出现在各处的访问日志里。

收到令牌后，快印应当立刻把浏览器跳到一个不带授权码的地址。否则小周刷新页面，浏览器会把同一个授权码再提交一次，第二次必然报错。

## 用户不在场，或者设备没有键盘

授权码流程假设有一个用户坐在浏览器前。其他场景有对应的方式：

| 场景 | 方式 |
| --- | --- |
| 服务自己调用另一个服务，没有用户 | 客户端凭证 `client_credentials` |
| 电视、命令行 | 设备授权：屏幕上显示短码，用手机确认（RFC 8628） |
| 访问令牌到期 | 刷新令牌 `refresh_token` |

设备授权有一个特有的风险：攻击者在自己的设备上发起，把短码发给小周，骗他确认。确认页要写清是哪个应用、要什么权限，并提醒用户只确认自己刚刚发起的请求。

旧系统里还能见到隐式模式（`response_type=token`）和密码模式（`grant_type=password`）。RFC 9700 对前者的要求是不应使用，对后者是不得使用。

## 走不通时，先看断在哪一步

拿着上面的五步去对现象，范围很快就能缩小：

| 看到什么 | 断在哪里 | 先查什么 |
| --- | --- | --- |
| 还没到登录页就报错 | 第一步 | `client_id`；`redirect_uri` 的协议、端口、结尾斜杠 |
| 回调里有 `invalid_scope` | 第一步 | 是否申请了没有开通的范围 |
| `invalid_client` | 第四步 | 密钥错了，或认证方式与登记的不同 |
| `invalid_grant` | 第四步 | 授权码过期或用过、前后 `redirect_uri` 不同、`code_verifier` 对不上 |
| 接口返回 401 | 第五步 | 令牌没带上、过期，或者不是发给这个接口的 |
| 接口返回 403 | 第五步 | 令牌有效，但范围或业务权限不够 |

例如本地开发时用 `http://localhost:3000/callback`，登记的却是 `http://localhost:3000/callback/`，多一个斜杠就会停在第一步。再如用户双击了按钮，浏览器发出两次回调，第二次会得到 `invalid_grant`，这时不必提示登录失败，检查会话里是否已经登录即可。

两秒里发生的事现在清楚了：浏览器负责让小周当面同意，服务器负责把令牌安全地取回来。不过授权码毕竟经过了浏览器，如果有人在路上把它截走呢？[下一篇](./03-pkce-state-redirect)就从这里开始。
