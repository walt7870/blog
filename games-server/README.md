# 派对游戏房间中继

弹弹擂台、词语卧底和画图猜词的联机服务，有两种房间：

- **大屏房间**（`games/party.html` 开房）：玩法在大屏浏览器里运行，本服务只转发——手机摇杆状态转给大屏，大屏的振动和状态消息转给指定手机。
- **手机房间**（`games/pad.html` 点「开房间」）：好友各自用手机玩，没有大屏。本服务用和页面同一份 `games/js/arena-core.js` 在服务器上运行玩法（60 Hz 模拟、20 Hz 快照，8 人房间每台手机下行约 11 KB/秒），所以开房人切去微信发邀请时对局照常进行。开房人可开关电脑补位、切换玩法（冰面相扑 / 烫手山芋）；谁都能点开始。
  - 从 `games/spy.html` 开的是**词语卧底**房间（开房消息带 `kind: 'spy'`）：回合制，玩法在 `spy-core.mjs`，词库 `spy-words.json` 只在服务器上；状态逐人发送，自己的词只发给自己。规则见 `.maintenance/games/party-spy.md`。
  - 从 `games/draw.html` 开的是**画图猜词**房间（`kind: 'draw'`）：同样是回合制，玩法在 `draw-core.mjs`，词库 `draw-words.json` 只在服务器上；答案只发给画的人和已猜中的人，笔画用 `{t:'ink'}` 校验后转发。规则见 `.maintenance/games/party-draw.md`。
  - 从 `games/quiz.html` 开的是**博客知识抢答**房间（`kind: 'quiz'`）：限时作答，玩法在 `quiz-core.mjs`，题库 `quiz-questions.json`（由 `.maintenance/games/quiz-src/build.mjs` 生成）只在服务器上；正确答案、讲解和出处在每题公布时才下发。规则见 `.maintenance/games/party-quiz.md`。

房间只在内存里，不保存账号、昵称或成绩，重启后房间失效。邀请链接只带房间码（`pad.html?room=ABCD`），座位令牌存在各自手机的 localStorage，链接转发出去不会泄露座位。手机房间的大厅和对局顶栏都能打开房间二维码（`games/js/room-share.js`），编码的就是这条邀请链接，用 `<img>` 渲染以便微信长按识别。

## 本机与局域网试玩

```bash
cd games-server
npm ci
npm run dev          # 0.0.0.0:18962，同时提供 ../games 静态页面
```

电脑打开 `http://<电脑局域网 IP>:18962/games/party.html`（不要用 127.0.0.1，否则二维码里的地址手机打不开），手机和电脑连同一个 Wi‑Fi 扫码即可。开发模式不校验 Origin。

## 自动化检查

`.maintenance/games/e2e/` 下是 Playwright 脚本（`screen-room.mjs` 大屏房间、`phone-room.mjs` 手机房间与微信邀请、`potato.mjs` 烫手山芋、`phone-8.mjs` 8 人负载、`spy.mjs` 词语卧底、`draw.mjs` 画图猜词、`quiz.mjs` 知识抢答），先按开发模式启动本服务；手机房间要较快打完整场时加 `ARENA_CFG='{"WIN_POINTS":4,"SHRINK_DELAY":2,"SHRINK_TIME":5}'`（只在 `DEV_STATIC` 开发模式生效）；词语卧底加 `SPY_CFG='{"SPEAK_MS":8000,"VOTE_MS":8000,"REVEAL_MS":1500}'` 缩短计时；画图猜词加 `DRAW_CFG='{"CHOOSE_MS":6000,"DRAW_MS":20000,"REVEAL_MS":1500,"OFFLINE_SKIP_MS":4000}'`；知识抢答加 `QUIZ_CFG='{"ANSWER_MS":8000,"REVEAL_MS":1500}'`。

## 线上部署（JD）

宿主机没有 Node，中继和 DSH 随行一样跑在 `node:24-alpine` 容器里：

```bash
bash games-server/deploy.sh                        # 部署目标读仓库根目录的 deploy.env
REMOTE_HOST=<user>@<部署主机> bash games-server/deploy.sh   # 或临时指定
```

- 代码在 `/opt/party-relay/releases/<时间>`，`current` 软链指向当前版本，保留最近 3 个；容器以只读方式挂载它。
- 容器 `party-relay`：`node` 用户、只读根文件系统、去掉全部 capability、内存 128 MB，只映射 `127.0.0.1:18962`（18960 已被其他服务占用）。
- nginx：`/etc/party-relay/openresty-location.conf`，由 `conf.d/blog.conf` 的 `blog.niuwancheng.cn` 与主站 `nginx.conf` 的 `www.niuwancheng.cn` server 块 include。脚本只放出 `.new` 文件，内容有变化时先备份旧文件，替换后 `nginx -t` 再 `systemctl reload openresty`。
- 健康检查：服务器上 `curl -s 127.0.0.1:18962/party-health`；日志 `docker logs party-relay`。
- 回退：`ln -sfn` 指回上一个版本后 `docker restart party-relay`；下线则 `docker rm -f party-relay` 并去掉 include。

## 防护边界

| 项 | 限制 |
| --- | --- |
| 房间数 | 大屏 200，手机 30（本机实测 54 个满员手机房间约占 0.3 核、98 MB，按容器 0.5 核 / 128 MB 留余量） |
| 开房频率 | 同一来源 10 分钟内最多开 6 个手机房间（按 nginx 写入的 X-Real-IP） |
| 每房玩家 | 8 |
| 总连接 | 1000 |
| 单条消息 | 2 KB，超出断开 |
| 每连接频率 | 90 条/秒，超出丢弃 |
| Origin | 线上只接受 `https://blog.niuwancheng.cn`（游戏所在域名）与 `https://www.niuwancheng.cn`（迁移前打开的旧页面） |
| 回收 | 大屏断开 2 分钟、或房间 30 分钟无消息；手机房间无人在线 30 秒或无人操作 90 秒暂停模拟，无人在线 10 分钟关闭；没开过局的空房间 2 分钟关闭 |
| 容器 | 内存 128 MB、CPU 0.5 核 |

昵称在服务端去掉控制字符和尖括号并截到 8 个字，页面只用 `textContent` 和 canvas 绘制，不插入 HTML。依赖只有 `ws`，版本锁在 `package-lock.json`，升级后运行 `npm audit`。
