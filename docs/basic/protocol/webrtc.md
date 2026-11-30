---
title: WebRTC：两端怎样连上并实时传音视频
description: 从一次网页视频通话出发，解释信令、ICE、STUN 与 TURN、加密传输、多人通话拓扑和连接排查。
---

# WebRTC：两端怎样连上并实时传音视频

用户在网页上点“视频客服”，几秒后和客服看到彼此。两台设备通常都藏在路由器后面，互相不知道对方能从哪个地址访问，却要持续传送声音和画面。WebRTC 是浏览器和原生应用处理这件事的一组机制：协商双方能力，找一条能走通的网络路径，加密传输，并随网络状况调整码率。

读完能说清：业务服务器在通话里负责什么；STUN 与 TURN 差在哪里；为什么多人会议常见一个转发服务器；通话打不通或卡顿时先看哪项数据。阅读前需要知道 [UDP 与 TCP 的区别](./transport-socket.md)。

## 先交换怎么连：信令

浏览器里代表这次连接的对象是 `RTCPeerConnection`。通话开始前，两端要交换两类信息：

- **会话描述（SDP）：** 一段文本，写明要传哪些媒体、支持哪些编码、用来加密握手的证书指纹等。发起方生成 Offer，接收方回一个 Answer。
- **ICE 候选（candidate）：** “可以试试从这个地址和端口找我”，一端通常有好几个。

WebRTC 没有规定这些信息怎么送到对方，这一步称为信令，由业务自己实现，常用 [WebSocket](./application-realtime.md#websocket-全双工消息)。房间号、谁能呼叫谁、登录鉴权都在信令服务器上处理。

交换顺序固定为：发起方 `createOffer` → `setLocalDescription` → 经信令发出；接收方 `setRemoteDescription` → `createAnswer` → `setLocalDescription` → 发回；发起方 `setRemoteDescription`。候选在设置本地描述后陆续收集到，可以收到一个发一个（Trickle ICE），不必等全部收齐。完整调用顺序见 [MDN 的连接过程说明](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity)。

## 再找一条走得通的路：ICE

设备在 [NAT](./network-foundations.md#nat-与连接跟踪) 后面时，网卡上的地址外面访问不到。ICE（[RFC 8445](https://www.rfc-editor.org/rfc/rfc8445.html)）的办法是把可能的地址都列出来，两两配对逐个试。下图看两种线：虚线是经业务服务器传递的信令，实线是通话数据可能走的两条路。

![WebRTC 的信令路径、直连媒体路径与 TURN 中继路径](/protocol/webrtc-connection.svg)

信令服务器只帮双方传话，音视频走另外的路径：能直连就两端直接传，走不通时由 TURN 服务器在中间转发。

| 候选类型（`candidateType`） | 地址从哪里来 | 走这条路意味着 |
| --- | --- | --- |
| `host` | 本机网卡 | 同一局域网或地址本来就可达 |
| `srflx`（服务器反射） | 向 STUN 服务器发请求，由它告知“我看到你来自这个公网地址和端口” | 穿过 NAT 直连 |
| `prflx`（对端反射） | 连通检测过程中才发现的新映射 | 穿过 NAT 直连 |
| `relay` | 在 TURN 服务器上分配的转发地址 | 数据经 TURN 中继 |

ICE 在每个配对上发 STUN 检测包，有应答的才算可用，再由主控一方选定其中一对。推荐的优先级让直连排在前面，中继排在最后。

STUN 和 TURN 常部署在同一套服务里，负担却差得很远。STUN（[RFC 8489](https://www.rfc-editor.org/rfc/rfc8489.html)）只回答一个小请求；TURN（[RFC 8656](https://www.rfc-editor.org/rfc/rfc8656.html)）要搬运通话的全部数据。一路 1.5 Mbps 的一对一视频如果两个方向都经同一台 TURN，服务器收 3 Mbps、发 3 Mbps（假设码率，未计协议开销）。容量规划要单独看中继占比和中继出口带宽。

为什么有了 STUN 仍可能打不通？有些 NAT 对不同目的地分配不同的公网端口，STUN 服务器看到的端口，对通话对端不适用；也有网络直接拦截 UDP。打洞的原理和这两类 NAT 的区别见[异地组网](/docs/network-proxy/mesh-networking#打洞与中继)。TURN 允许客户端用 UDP、TCP 或 TLS 连接它，因此在只放行 TCP 的网络里仍有机会接通；RFC 8656 中 TURN 到对端这一段使用 UDP。

两端各自配置要用的服务器。TURN 需要凭据，网页代码里的内容用户都能看到，凭据应由业务后端按用户签发并设置有效期：

```js
// 地址与凭据为占位值
const pc = new RTCPeerConnection({
  iceServers: [
    { urls: 'stun:stun.example.com:3478' },
    {
      urls: ['turn:turn.example.com:3478?transport=udp', 'turns:turn.example.com:5349?transport=tcp'],
      username: shortLivedUser,
      credential: shortLivedPassword,
    },
  ],
})
```

## 连上之后：加密、媒体与数据通道

路径选定后，两端先做 DTLS 握手。音视频随后用 SRTP 加密传输，任意应用数据走数据通道（`RTCDataChannel`，SCTP 承载在 DTLS 之上）。[RFC 8827](https://www.rfc-editor.org/rfc/rfc8827.html) 要求媒体必须加密。只做转发的 TURN 看到的是密文。

握手时怎么确认对面是本人？靠 SDP 里的证书指纹，而指纹是经信令服务器送达的。能篡改信令的一方可以换掉指纹、插到通话中间，所以信令必须走 HTTPS / WSS 并校验身份，信令服务器本身也在信任范围内。

音视频过时就没有价值，接收端不会无限等重传。它用抖动缓冲抹平到达时间的波动，丢包时用 NACK 请求重发个别包，画面无法恢复时用 PLI 请求一个新关键帧；发送端按带宽估计调整码率、分辨率和帧率。因此网络变差时常见的现象是画面变糊、帧率下降，缓冲加大后延迟上升。数据通道默认可靠有序，也可以设置 `ordered: false` 与 `maxRetransmits`，用于过期即可丢弃的状态。

采集摄像头和麦克风的 `getUserMedia` 只在[安全上下文](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)可用（HTTPS 或 `localhost` 等），并且需要用户授权。回声消除、降噪这类音频前处理见[对话打断与全双工](/docs/basic/acoustics/voice-interaction)与[降噪](/docs/basic/acoustics/noise-reduction)。

## 多人通话：谁来复制这些视频

一对一时每人发一路、收一路。六个人开会，每个人都要看到另外五个人，复制工作放在哪里决定了带宽和成本。下图比较三种结构（[RFC 7667](https://www.rfc-editor.org/rfc/rfc7667.html) 称 SFU 为选择性转发中间盒）。

![六人会议的 Mesh、SFU 与 MCU 三种结构](/protocol/webrtc-topology.svg)

设每路视频 1.5 Mbps，所有人订阅所有人，MCU 合成画面也按 1.5 Mbps 计，忽略音频和协议开销：

| 结构 | 每人上行 / 下行（6 人） | 服务器收 / 发 | 服务器是否解码重编码 |
| --- | --- | --- | --- |
| Mesh（两两直连） | 7.5 / 7.5 Mbps | 无媒体服务器 | — |
| SFU | 1.5 / 7.5 Mbps | 9 / 45 Mbps | 否，只按订阅转发 |
| MCU | 1.5 / 1.5 Mbps | 9 / 9 Mbps | 是，合成每个人看到的画面 |

Mesh 的上行随人数线性增长，终端还要为多个对端分别发送，适合人数很少的场景。SFU 让每人只上传一次，代价是服务器出口带宽约随人数平方增长；实际系统靠只订阅可见画面、给缩略图发低清层来压低下行。常用手段是 Simulcast：发送端同时编出几档清晰度，SFU 按每个接收者的带宽挑一档。MCU 对终端最省，服务器要付转码算力和额外延迟。

SFU 终结了每一段 DTLS，能接触到可解密的媒体包。要求服务器也看不到内容时，需要在 WebRTC 传输加密之外再做端到端媒体加密。

## 用一页脚本看完整过程

下面在同一个页面里建两个连接对象，用直接调用代替信令服务器，传一句话后查看选中了哪类候选。粘到浏览器开发者工具控制台即可运行；这段代码在 macOS 的无界面 Chrome 158 中实测通过。

```js
const a = new RTCPeerConnection(), b = new RTCPeerConnection()
// 真实场景里，下面的直接调用要换成经信令服务器转发
a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate)
b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate)
const channel = a.createDataChannel('chat')
const received = new Promise(done => b.ondatachannel = e => e.channel.onmessage = m => done(m.data))
channel.onopen = () => channel.send('hello')

await a.setLocalDescription(await a.createOffer())
await b.setRemoteDescription(a.localDescription)
await b.setLocalDescription(await b.createAnswer())
await a.setRemoteDescription(b.localDescription)
console.log('收到：', await received)

const stats = await a.getStats()
const transport = [...stats.values()].find(s => s.type === 'transport')
const pair = stats.get(transport.selectedCandidatePairId)
console.log(stats.get(pair.localCandidateId).candidateType,
            stats.get(pair.remoteCandidateId).candidateType,
            pair.currentRoundTripTime, '秒')
a.close(); b.close()
```

实测输出 `收到： hello`，两端候选都是 `host`，因为没有配置任何服务器，两个对象又在同一台机器上。它验证了协商顺序和统计读取方式，跨网络能否接通、TURN 是否可用要在真实网络里另测。

## 打不通和卡顿怎么查

| 现象 | 先看什么 | 常见原因 |
| --- | --- | --- |
| 没有开始连接 | 对方是否收到 Offer、Answer 和候选；`signalingState` | 信令丢失或顺序错误，远端描述设置前就添加候选 |
| `iceConnectionState` 为 `failed` | 双方收集到了哪些类型的候选 | 没有 `relay`：TURN 地址、端口或凭据错误；UDP 被拦且未配 TCP/TLS 入口 |
| 部分网络打不通 | 临时设置 `iceTransportPolicy: 'relay'` 单测中继 | 平时直连掩盖了 TURN 从未可用 |
| 连上但没画面或声音 | `inbound-rtp` 的 `packetsReceived`、`framesDecoded` | 没有添加轨道、权限被拒、编码协商不匹配、播放被浏览器阻止 |
| 通话中卡顿、模糊 | 选中配对的 `currentRoundTripTime`，`packetsLost`、`jitter`、`nackCount`、`pliCount` 随时间的变化 | 带宽下降、丢包、绕远的中继、终端编码性能不足 |
| 切换网络后中断 | 是否做了 ICE restart | 原路径失效后没有重新收集候选 |

统计值多为累计量，要隔几秒取两次算差值。Chrome 的 `chrome://webrtc-internals` 页面能查看协商内容、候选配对和这些曲线。线上至少记录接通率、接通耗时、中继占比和按地区分组的丢包与往返时间。

WebRTC 把一次通话分成三件事：业务用信令传递描述和候选，ICE 在直连与中继之间选路，DTLS/SRTP 负责在选定路径上加密传输；多人场景再决定复制视频的工作放在终端还是服务器。直播分发、摄像头取流等其他媒体协议见[直播媒体协议的分层](./application-realtime.md#直播媒体协议的分层)。
