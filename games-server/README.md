# 派对游戏房间中继

`games/party.html`（大屏）和 `games/pad.html`（手机手柄）之间的 WebSocket 中继。玩法全部在大屏浏览器里运行，本服务只做三件事：开房间并发放 4 位房间码、把手机的摇杆状态转给大屏、把大屏的振动和状态消息转给指定手机。房间只在内存里，不保存账号、昵称或成绩，重启后房间失效，大屏刷新即可重新开房。

## 本机与局域网试玩

```bash
cd games-server
npm ci
npm run dev          # 0.0.0.0:18960，同时提供 ../games 静态页面
```

电脑打开 `http://<电脑局域网 IP>:18960/blog/games/party.html`（不要用 127.0.0.1，否则二维码里的地址手机打不开），手机和电脑连同一个 Wi‑Fi 扫码即可。开发模式不校验 Origin。

## 线上部署（JD）

- 目录 `/opt/party-relay`：`server.mjs`、`package.json`、`package-lock.json`，在该目录执行 `npm ci --omit=dev`。
- 系统用户 `party`（无登录 shell），systemd 单元见 `party-relay.service`，只监听 `127.0.0.1:18960`。
- nginx 片段见 `nginx-party.locations`，加入主站 server 块后 `nginx -t` 再 `systemctl reload openresty`。
- 健康检查：服务器上 `curl -s 127.0.0.1:18960/party-health`。

## 防护边界

| 项 | 限制 |
| --- | --- |
| 房间数 | 200 |
| 每房玩家 | 8 |
| 总连接 | 1000 |
| 单条消息 | 2 KB，超出断开 |
| 每连接频率 | 90 条/秒，超出丢弃 |
| Origin | 线上只接受 `https://www.niuwancheng.cn` |
| 回收 | 大屏断开 2 分钟、或房间 30 分钟无消息 |

昵称在服务端去掉控制字符和尖括号并截到 8 个字，页面只用 `textContent` 和 canvas 绘制，不插入 HTML。依赖只有 `ws`，版本锁在 `package-lock.json`，升级后运行 `npm audit`。
