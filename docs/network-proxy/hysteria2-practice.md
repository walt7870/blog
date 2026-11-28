# Hysteria2 落地与订阅编排

[跨境链路诊断](./cross-border-diagnosis.md)说明了怎样验证上传停顿，而不是仅凭延迟选择协议。本页讨论通过对照实验后的一种部署：Hysteria2 承载适合 QUIC 的流量，保留 TCP 通道，并将账号与订阅变更作为一次可检查、可恢复的发布。普通流代理不能直接等同于 IP 层 TCP-over-TCP 隧道。

从订阅下发和客户端导入开始，可按需展开独立测试部署；后文说明回程、带宽和故障处理。示例使用占位地址与独立测试机，不直接覆盖现有服务。2026 年 11 月 3 日核对的 Hysteria 发行版为 `v2.13.0`，Mihomo 为 `v1.19.33`；安装前仍需检查发行说明、安全公告及客户端兼容性。

## 方案取舍

| 通道 | 核心约束 | 适合的判断条件 |
| --- | --- | --- |
| Shadowsocks TCP | 加密流转发，缺失字节影响该 TCP 连接交付 | 客户端兼容、路径稳定，实际负载通过 |
| Shadowsocks + WebSocket/TLS | 多出插件、网关与路径配置；复用情况决定阻塞范围 | 需要与现有 HTTP 入口集成，能维护该组合 |
| Trojan + TLS | TCP 与证书，入口认证与目标 TLS 分开 | 需要简单的 TLS 代理路线，可复用本站部署示例 |
| Hysteria2 | QUIC/UDP、证书、认证与双方参数兼容 | UDP 可达，上传与长连接对照实测有收益 |

这里选择“QUIC 优先、TCP 兜底”，不是给所有网络规定同一个优先级。若单位网络限制 UDP，应保留可独立验证的 TCP 通道。客户端也不限于 Mihomo，官方客户端、sing-box 等兼容实现均可使用；本文订阅语法专用于 Mihomo，不能直接复制给其他内核。

## 几个关键机制

QUIC 对可靠流分别排序和交付，减少跨流字节排序等待，但流共享网络路径、连接级拥塞控制与资源。某个包丢失仍可影响连接整体发送，不能把“流独立”理解成完全隔离。

带宽声明会影响各方向是否选择 Brutal。未声明某方向时，该方向可使用端点配置的其他控制器；服务端 `ignoreClientBandwidth` 也会改变协商。Brutal 按目标速率模型发送并可补偿丢包，目标高于真实容量会浪费带宽并增加拥塞，不保证业务永远达到设定速率。

`salamander` 混淆改变报文形态，双方密码必须一致，但不保证不可识别或一定能通过网络策略。开启后服务端不再兼容标准 QUIC/HTTP/3。`masquerade` 可配置文件、字符串或反向代理；它与混淆不是同一个功能，不能承诺混淆开启后普通浏览器仍可直接访问伪装网站。

## 整体架构

![Hysteria2 与 TCP 双通道及独立订阅控制面](/network-proxy/hysteria2-architecture.svg)

应用流量进入 Mihomo，规则可选择 DIRECT，也可选择 `PROXY`。故障切换组为新连接选择可用通道；两条通道在远端分别终止，再访问目标。订阅发布只传递配置，不是业务请求的中转站。下面以已有 Trojan/TLS 服务作为完整可引用的 TCP 兜底；已有 Shadowsocks/WebSocket 部署可保留，但必须独立验证插件配置。

## 订阅怎么下发

![个人订阅从生成到使用](/network-proxy/v2-subscription-flow.svg)

1. **创建账号**：为每位使用者准备独立凭据，分别登记主、备用线路。先备份现有配置，避免修改覆盖其他账号。
2. **生成并检查**：生成包含节点、`PROXY` 组和规则的个人 YAML；用目标内核检查格式、组名和节点引用，并核对认证配置。
3. **发布并交付**：将该用户的 YAML 发布到受控 HTTPS 订阅地址，回读确认内容正确；通过私密渠道将个人链接交给对应使用者。链接及其内容都含凭据，不发到群公告或公开仓库。
4. **导入并验收**：使用者在客户端导入链接、更新并选中配置；管理员和使用者确认实际网页及业务访问。更新成功仅代表配置已下载，仍要检查是否生效。

变更失败时，先确认账号、认证和订阅各自完成到哪一步，再恢复相应的受限备份。泄漏的链接或密码需要撤销和轮换，不能直接恢复已泄漏凭据。批量变更与回滚见[账号自动化与下发](#账号自动化与下发)。

## 选择客户端并导入

| 客户端 | 系统 | 本页 Mihomo YAML | 操作入口 |
| --- | --- | --- | --- |
| Clash Verge Rev | Windows、macOS、Linux | 支持，需使用支持 Hysteria2 的 Mihomo 内核 | 配置页导入订阅，更新后选为当前配置 |
| FlClash | Windows、macOS、Linux、Android | 面向 Clash/Mihomo 配置；以实际版本和导入校验为准 | 添加配置时选择 URL，下载后启用 |
| sing-box 官方客户端 | Windows、macOS、Linux、Android、iOS 等 | 配置格式不同，不能直接套用本页 YAML | 使用 sing-box 格式配置或由管理端提供兼容订阅 |
| Hysteria 官方客户端 | 多平台命令行 | 使用自己的配置格式，不能导入整份 Mihomo YAML | 按官方客户端配置连接单个 Hysteria2 服务 |

客户端版本和菜单可能变化，先确认应用实际使用的内核；旧版 Clash 不支持 Hysteria2 节点时，整份配置可能无法加载。不要把私人链接提交给不受信任的订阅转换网站。

### Clash Verge Rev 操作顺序

1. 安装并打开 [Clash Verge Rev](https://www.clashverge.dev/)，确认内核已经启动。
2. 打开**配置**页，在订阅输入框粘贴个人链接并导入；等待下载完成，选择这份配置。已有订阅时使用其更新操作，不要重复创建多个副本。
3. 打开**代理**页，查看 `PROXY` 组及其中的 HY2、备用节点；按配置使用自动选择或手动选择。保持规则模式。
4. 打开**系统代理**，用浏览器访问测试目标；查看连接记录中的规则与节点，再测试实际业务上传。命令行或不遵循系统代理的应用可能需要单独设置本机代理。
5. 订阅变更后在配置页更新并确认当前配置仍被选中；链接失效联系管理员重新签发。需要接管更多应用时再评估 TUN 与现有企业 VPN 的路由冲突。

导入失败先检查链接能否获取、是否为 Mihomo YAML，以及内核版本和日志；节点出现但无法访问时，检查证书名称、账号、UDP 连通性与命中规则。详细说明见 [Clash Verge 客户端](./clash-verge.md)。

## 独立测试部署

下面保留从零部署的配置示例。实际已有服务时先对照现状，不直接覆盖；现网使用 HTTP 认证时不能套用静态账号配置。

<details>
<summary>展开服务器安装与客户端配置</summary>

### 1. 准备测试环境

在服务器执行，先确认系统架构、已有端口和服务，再准备域名、证书及防火墙。以下以 UDP `8443` 测试，避免直接占用已有 `443`；客户端也必须使用相同端口。

```bash
uname -m
systemctl --version | head -1
sudo ss -lunp | grep ':8443 ' || true
sudo ss -lntp | grep ':443 ' || true
```

在云安全组和主机防火墙放行测试用 UDP `8443`。域名 `proxy.example.com` 需解析到测试机公网地址，证书的名称也须覆盖该域名。证书申请、续期及权限检查见[证书申请与续期](./certificate.md)。多网卡机器先核对 `ip addr`、`ip rule` 和 `ip route get`，再在两端抓包验证回程，不能仅凭超时就修改路由。

### 2. 安装并配置 Hysteria2

从 [Hysteria 官方发行页](https://github.com/HyNetwork/hysteria/releases)选择与系统架构匹配的 `v2.13.0` 文件和校验信息，核对来源及摘要后安装；不要把未知来源的二进制直接放入生产路径。以 Linux x86-64 为例，在下载目录执行：

```bash
# 已下载并校验 hysteria-linux-amd64 后执行
sudo install -m 755 hysteria-linux-amd64 /usr/local/bin/hysteria
/usr/local/bin/hysteria version
sudo install -d -m 700 /etc/hysteria /etc/hysteria/certs
```

将证书链和私钥通过受控方式放入下列路径。创建 `/etc/hysteria/config.yaml`，用独立随机密码替换占位值；配置和私钥不能提交到仓库，也不能放进订阅发布目录。

```yaml
listen: :8443
tls:
  cert: /etc/hysteria/certs/fullchain.pem
  key: /etc/hysteria/certs/privkey.pem
auth:
  type: userpass
  userpass:
    test01: REPLACE_WITH_RANDOM_PASSWORD
```

将文件设为 root 可读，先以前台方式启动以观察报错。此命令持续运行，按 `Ctrl-C` 结束；如果端口已被占用或证书不可读，修复后再继续。

```bash
sudo chmod 600 /etc/hysteria/config.yaml /etc/hysteria/certs/privkey.pem
sudo /usr/local/bin/hysteria server -c /etc/hysteria/config.yaml
```

验证前台启动后，创建 `/etc/systemd/system/hysteria-v2.service`：

```ini
[Unit]
Description=Hysteria2 test server
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/hysteria server -c /etc/hysteria/config.yaml
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now hysteria-v2
sudo systemctl status hysteria-v2 --no-pager
sudo journalctl -u hysteria-v2 -n 50 --no-pager
sudo ss -lunp | grep ':8443 '
```

该示例以 root 运行以便说明文件权限；投入长期使用时应设置专用服务身份和最小文件权限，限制远端可访问的内部网络。`active` 只证明进程存在，还需要从客户端验证认证和业务访问。静态 `userpass` 修改后需安排重启，现有连接会中断；证书续期后检查新连接取得的证书与到期时间。

### 3. 配置客户端与备用节点

先按 [systemd 部署](./server-systemd.md)准备独立 Trojan/TLS 备用服务。下面是 Mihomo 本地测试配置的完整骨架，`test01` 与服务端账号一致，两个密码各自替换。Trojan 示例只承诺 TCP 兜底；已有 Shadowsocks/WebSocket 应保留其原有已验证节点及插件配置。

```yaml
mixed-port: 7890
bind-address: 127.0.0.1
allow-lan: false
mode: rule
proxies:
  - name: HY2
    type: hysteria2
    server: proxy.example.com
    port: 8443
    password: 'test01:REPLACE_WITH_RANDOM_PASSWORD'
    sni: proxy.example.com
    skip-cert-verify: false
  - name: TCP
    type: trojan
    server: proxy.example.com
    port: 443
    password: REPLACE_WITH_TROJAN_PASSWORD
    sni: proxy.example.com
    skip-cert-verify: false
    udp: false
proxy-groups:
  - name: PROXY
    type: fallback
    url: https://www.gstatic.com/generate_204
    interval: 60
    lazy: false
    expected-status: 204
    proxies: [HY2, TCP]
rules:
  - DOMAIN-SUFFIX,internal.example,DIRECT
  - MATCH,PROXY
```

在测试客户端导入配置，确认实际内核支持 `hysteria2` 和上述策略字段。`internal.example` 仅作规则示意，需按实际内网域名和 DNS 调整。不要用 `skip-cert-verify: true` 绕过证书错误；应修复域名、证书链和系统时间。

</details>

## 实际请求与切换验收

在客户端机器执行，替换为自己控制的 HTTPS 测试目标。显式清除绕过代理的设置，以免请求直接出去：

```bash
curl --proxy http://127.0.0.1:7890 --noproxy '' \
  --connect-timeout 5 --max-time 30 -I https://example.com/
```

在连接记录核对规则、选中节点和实际出口，再用浏览器完成页面加载与搜索，用实际业务接口完成一次上传。对照相同文件、目标、客户端和网络，多轮记录完成率、耗时和失败阶段；上行、下行分别测量。204 探测、进程状态、订阅 HTTP 200 都不能单独证明业务可用。

选定测试窗口后，停止测试机的 `hysteria-v2`，等待探测并确认**新连接**选中 TCP，恢复服务后再次验证新连接。已有上传可能失败，不能盲目重试非幂等操作。最后用错误密码验证认证拒绝，再恢复测试凭据。若 UDP 被网络阻断，检查客户端与服务器抓包、安全组和回程；若代理握手成功而目标返回 401，则继续检查目标业务认证。

## 认证与变更边界

服务端采用 HTTP 认证时，Hysteria2 在认证阶段调用认证服务；认证服务、凭据存储和订阅生成是额外依赖，需独立验证超时、拒绝和恢复行为。静态 `userpass` 示例不能描述这种部署，也不能用只解析 `userpass` 的旧脚本判断 HTTP 认证的密码是否一致。新增账号若分步写入备用线路、认证服务和订阅，部分失败可能留下半成品，应先识别已完成的阶段再恢复，不能假定自动回滚。具体认证接口以运行版本的官方文档及实际实现为准。

双通道能为不同网络条件提供选择，但故障检测、真实业务验证和凭据生命周期仍需共同完成。下面继续检查多网卡回程、路径 MTU 和批量发布。

## 服务端要点

### 绑定监听地址并修正回程路径

上文测试示例未开启混淆；下面的现象出现在开启混淆的多网卡部署上，抓包时按实际监听端口过滤。

**现象**：开启混淆后，客户端握手总是超时；关闭混淆能握手但数据传不动。

**抓包证据**：请求从网卡 A 进入（目的地址为 A 的内网地址），回包却从网卡 B 发出，源地址是 B 的内网地址。客户端的 UDP 套接字只接受来自它连接对象的回包，源地址不一致的包被直接丢弃。

**边界**：多网卡路由、源地址选择与云侧 NAT 共同决定回程。UDP 可以使用 connected socket 或辅助数据选择源地址，监听通配地址不必然有错；TCP 同样受策略路由与反向路径过滤影响。先用两端抓包证明实际源地址和出口，再判断当前实现是否正确保存入口地址，不能只看到 `:443` 就改配置。

确认该问题后，固定服务入口和回程路由。以下仅是单网卡对应一张路由表的 IPv4 示例，`192.0.2.0/24` 是文档保留网段，不可直接用于真实主机。主机已有表号、网关、前缀、优先级必须先核对。

先为表补齐直连网段和默认路由，再增加源规则；只增加 `ip rule` 而不给表提供可用路由，不构成完整修复。

```bash
# 示例：eth0=192.0.2.12/24，网关192.0.2.1，表201尚未占用
ip route show table 201
ip rule show
sudo ip route replace table 201 192.0.2.0/24 dev eth0 src 192.0.2.12
sudo ip route replace table 201 default via 192.0.2.1 dev eth0
sudo ip rule add pref 10101 from 192.0.2.12/32 lookup 201
ip route get 198.51.100.20 from 192.0.2.12
```

`ip rule add` 重复执行可能重复添加，自动化需先比对规则。通过控制台保留恢复入口，用发行版现有网络管理器持久化，避免多个管理者覆盖路由。检查 `rp_filter`、云侧 NAT 和安全组，不直接全局关闭过滤。监听可绑定对应本地地址；客户端写映射后的公网地址或正确解析的域名，SNI 仍为证书名称。重启后再次核对路由和双向抓包。

### 放行 UDP 端口

云安全组和主机防火墙都要放行服务实际监听的 UDP 端口（上文测试示例为 8443，使用其他端口时同步替换）。只放行其中一个，握手包看起来像“服务端没响应”。验证方法是在服务器上抓包，确认客户端的 UDP 包到达并有回包：

```bash
tcpdump -ni any udp port 8443 -c 20
```

### 用对照实验检查路径 MTU

握手成功后数据停顿，也可能来自带宽、策略、目标访问或 MTU。先保存版本、默认配置、包长与丢包时点，在保持其他条件不变时对照以下开关；恢复默认值再次测试，才可判断它是否影响当前路径。不要把关闭探测作为所有部署的默认调优。

```yaml
quic:
  disablePathMTUDiscovery: true
```

### 区分带宽声明与实际吞吐

服务端 `tx` 以服务端视角描述发送方向，关联客户端接收速率；零值可能表示未声明该方向的带宽，并非一律错误。应结合实际版本、两端配置与算法选择解释，不用一个非零字段作为验收标准。

Mihomo 支持 `up: '16'`（默认 Mbps），也支持 `up: '16 Mbps'`。遇到字段未生效，先查运行内核是否加载了该份订阅，而不是断言带单位字符串都无效。声明值应低于路径可持续能力；无声明时也可正常运行，但传输行为不同。服务端带宽限制的覆盖范围随模式而异，不能把它当成所有算法和全部用户的统一总限速。

## 速率与容量

出口容量按同时活跃的负载估计。例如 150 Mbit/s 出口上，5 个持续下载各请求 30 Mbit/s，名义需求已经占满出口，还没有给协议开销、重传和其他业务留余量。20 个账号中只有一个活跃，与5个持续下载是完全不同的容量场景。

带宽声明、服务端限制和业务实际吞吐是三个量。先在目标网络测单用户上传、下载及长连接，再逐步增加并发，记录 CPU、出口、丢包、完成率和延迟。单次峰值与“账号数乘上限”的算式都不能单独证明稳定容量。

## 账号自动化与下发

账号同步涉及两套服务端凭据和个人订阅，不能只更新其中一份。发布前先生成候选文件，用结构化 YAML 解析与目标内核检查，确认账号、节点名称、策略组引用和规则一致；配置检查通过后再对测试账号应用并验收。

![订阅批量下发与回滚流程](/network-proxy/subscription-rollout.svg)

一次可靠发布包含以下约束：

1. 重复执行保留现有有效密码，仅在明确轮换时生成新凭据；候选文件变化才应用服务配置。
2. 备份位于订阅目录之外的受限目录，保存准确文件清单；发布只允许个人订阅白名单，不使用 `*.yaml` 广泛复制。
3. 服务配置和订阅各用目标实现验证。检查通过不等于运行正确，测试账号要实际完成认证、完整上传和兜底测试。
4. 发布文件在同一文件系统内原子替换，并校验实际下载内容；多文件和多服务不是天然原子事务，阶段失败要有对应恢复点。

先用测试账号验证，再按小批次发布，最后确认客户端刷新并实际加载。HTTP 200 只说明下载得到响应，还需核对返回内容与运行配置。链接可保持不变，但 token 泄漏时必须撤销；密码泄漏处理见 [用户管理](./user-management.md)。

历史部署使用过名为 `hy2-sync` 的自定义脚本，它不是 Hysteria2 或 Mihomo 官方命令。本页不分发该实现，不能直接执行这个名称。自行实现时应提供“生成候选、只读校验、应用指定账号、恢复指定批次”接口，并返回准确失败阶段；不要把只校验模式做成隐式改密或重启。

## 事故复盘

| 事故 | 现象 | 根因 | 处理与防范 |
| --- | --- | --- | --- |
| 订阅无法解析 | `did not find expected key` | 文本拼接破坏层级；不同合法缩进风格本身不构成错误 | 结构化生成，发布前用每个目标内核检查每份文件；失败恢复该批次白名单 |
| 备份被发布 | 服务端配置进入订阅目录 | 通配符恢复把含凭据文件一并复制 | 立即撤下并处理缓存，按可能泄漏轮换凭据；访问日志没有下载记录不能证明未泄漏 |
| 长连接留在兜底 | QUIC 恢复后业务仍走 TCP | 组选择恢复不迁移已有连接 | 确认连接实际节点，按业务窗口关闭旧连接并验证应用重试；只在必要时重启服务 |
| 测试中连接中断 | 复验结果反复变化 | 并发写入或重启改变测试条件 | 对发布使用互斥锁和版本校验，记录操作者与变更时间；日志检查不能代替互斥 |

## 适用边界

- UDP 被限速或封禁的网络里，QUIC 通道不可用，只能依靠兜底通道，这时体验会回到原来的水平。
- 性能数字只代表测试时的网络环境，换运营商、时段或地区后要重新用探针验证。
- 多网卡、带宽协商和 UDP 防火墙分别验收；单网卡没有源地址问题时，不为照抄示例增加策略路由。
