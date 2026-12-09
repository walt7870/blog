// Figures for 21.1 (scale-out of a real-time duplex speech service across GPU nodes).
// Run: node .maintenance/llm-inference/diagrams-e.mjs
import { svg, box, edge, text, label, write } from './svg-kit.mjs';

function topology() {
  const W = 1340, H = 690;
  let b = '';
  b += box('client', 32, 250, 220, 144, 'node', '客户端', ['手机网页、电脑插件', '一通电话 = 一条', '长连接 WebSocket'], '入口');
  b += edge('M254 322H322');
  b += box('gw', 326, 196, 320, 260, 'blue', '网关', ['鉴权，按账号限制并发', '按“会话数 / 容量”选节点', '节点满载：排队最多 60 秒', '仍无空位：返回忙并断开', '节点清单改动后热加载'], '公网节点');
  const xs = 790, w = 518;
  const nodes = [
    ['local', 112, 'green', '本机 GPU', '往返约 3 ms，直接连本机端口'],
    ['near', 222, 'green', '同地域 GPU 节点', '往返约 7 ms，内网连接'],
    ['pod', 332, 'violet', '容器 pod × 2（12 张 A100）', '往返约 17 ms，无入站端口，走反向隧道'],
    ['far', 442, 'amber', '跨地域节点', '往返约 85–95 ms，排在最后'],
  ];
  nodes.forEach(([id, y, cls, t, l]) => {
    b += box(id, xs, y, w, 92, cls, t, [l]);
    b += edge(`M648 326C716 326 716 ${y + 46} ${xs - 4} ${y + 46}`);
  });
  b += box('tunnel', 326, 520, 420, 132, 'gray', '反向隧道与录音回传', ['pod 主动连出，ssh -R 把本卡端口映射到', '公网节点回环地址；同一把钥匙只能监听', '本 pod 的端口、只能写入录音目录']);
  b += edge('M486 518V460', 'dash');
  b += text(32, 470, '网关只看到一组 URL 和容量，', 'xs');
  b += text(32, 492, '不区分节点在哪里、怎样连进来。', 'xs');
  b += text(32, 526, '同样空闲时按清单顺序选择，', 'xs');
  b += text(32, 548, '低延迟节点排在前面。', 'xs');
  return svg('scaleout-topology', W, H,
    '实时语音服务的多节点接入结构',
    '客户端通过长连接接入公网节点上的网关，网关按会话数与容量把每通电话分配给本机 GPU、同地域节点、经反向隧道接入的容器 pod 或跨地域节点；pod 主动连出建立隧道，同一把钥匙只允许监听自己的端口和写入录音目录。',
    '一通电话怎样落到某张卡上',
    '网关按会话数准入；没有入站端口的 pod 主动连出，用反向隧道把自己挂到网关后面',
    b);
}

function silentTalker() {
  const W = 1340, H = 640;
  const y = 112, h = 190, w = 400, gap = 36, x0 = 32;
  const xs = [0, 1, 2].map(i => x0 + i * (w + gap));
  let b = '';
  const steps = [
    ['1 启动与预热', 'blue', '启动脚本是父进程', ['脚本拉起 worker，等健康检查', '发声线程启动时记下', 'getppid() = 启动脚本', '第一通（预热）正常出声']],
    ['2 启动脚本退出', 'amber', 'worker 被 init 收养', ['预热完成，脚本建好隧道后退出', 'worker 没有死，还在服务', 'getppid() 变成 1', '日志里没有任何报错']],
    ['3 空闲 5 秒的检查', 'red', '发声线程悄悄返回', ['检查发现父进程号变了', '判断为“服务已死”并 return', '思考线程照常出文字', '之后每通只有文字、没有声音']],
  ];
  steps.forEach(([k, cls, t, lines], i) => {
    b += box(`s${i}`, xs[i], y, w, h, cls, t, lines, k);
    if (i < 2) b += edge(`M${xs[i] + w + 2} ${y + h / 2}H${xs[i + 1] - 4}`);
  });
  const fy = 380, fh = 150;
  b += box('fix1', xs[0], fy, w, fh, 'green', '运维层：启动脚本常驻', ['建好隧道后 wait worker', 'worker 退出时再关隧道', '停卡只停 worker，不单独杀脚本'], '当天上线');
  b += box('fix2', xs[1], fy, w, fh, 'green', '代码层：线程不做父进程检查', ['线程和服务在同一进程里，', 'getppid() 看的是服务的父进程；', '只有独立的发声进程保留检查'], '合入主线');
  b += box('why', xs[2], fy, w, fh, 'gray', '其他节点为什么没事', ['systemd 拉起的服务父进程不变；', '另一节点的启动脚本一直 wait；', '只有“预热完就退出”的脚本会触发'], '对照');
  b += edge(`M${xs[0] + w / 2} ${y + h + 2}V${fy - 4}`, 'dash');
  b += edge(`M${xs[2] + w / 2} ${y + h + 2}C${xs[2] + w / 2} 340 ${xs[1] + w / 2} 330 ${xs[1] + w / 2} ${fy - 4}`, 'dash');
  b += text(32, 580, '验证方式：故意让启动脚本在预热后退出，worker 父进程变成 1，空闲 60 秒后连打 3 通，', 'xs');
  b += text(32, 602, '修复前从第二通起没有声音，修复后 3 通都有声音、首包约 1.03 秒。', 'xs');
  return svg('silent-talker', W, H,
    '发声线程在启动脚本退出后悄悄停止的过程',
    '启动脚本拉起 worker 并完成预热后退出，worker 被 init 收养、父进程号变为 1；发声线程在空闲检查时发现父进程号变化，误判服务已死而返回，此后回复只有文字。修复分两层：启动脚本常驻做父进程，代码中线程模式不再做父进程检查。',
    '第二通起只有文字：一个本该只用于进程的检查',
    '父进程号变化本来表示“服务死了”，但在线程模式下，它只说明启动脚本退出了',
    b);
}

write({ 'scaleout-topology': topology(), 'silent-talker': silentTalker() });
