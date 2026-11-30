---
title: Arthas 在线诊断
description: 用一个可复现的报价程序，练习用 Arthas 查死锁、慢调用和被吞掉的异常，并说明热替换、撤销与安全边界。
---

# Arthas 在线诊断

线上报价偶尔失败，接口也偏慢。代码里异常被捕获后没有打日志，重启可能让现场消失，补日志又要走一轮发布。[Arthas](https://arthas.aliyun.com/) 是开源的 Java 诊断工具，可以接入正在运行的 JVM，直接看某个方法收到什么参数、抛了什么异常、时间花在哪一步。

读完能说清：先用哪条命令定位线程、慢调用和异常；哪些命令会改变目标程序；诊断结束后怎样收尾。堆、GC、元空间和容器内存问题的判断路径见 [JVM 诊断案例](./diagnostic-cases)。

本页命令在 **Arthas 4.3.5、JDK 21.0.8、macOS** 的本机练习程序上实际运行过；输出经过节选。Linux 和容器环境未实测。

## 接入时发生了什么

下图按 ①②③ 看接入、发命令和增强的顺序，重点是绿色和橙色两块都位于业务进程内部。

![Arthas 接入目标 JVM 与增强业务方法](/jvm/arthas-attach.svg)

Arthas 的代码和业务跑在同一个进程里，占用它的内存和 CPU。`watch`、`trace`、`stack`、`monitor`、`tt` 通过改写目标方法的字节码采集数据，调用越频繁、匹配的方法越多，开销越大。使用时把类名和方法名写精确，加条件表达式，并用 `-n` 限制次数。

## 准备练习程序

把下面代码存为 `OrderApp.java`。它故意埋了三个问题：两条线程互相等锁，每次报价先慢查库存，VIP 报价出错且异常被吞掉。

```java
import java.util.*;

public class OrderApp {
    static final PriceService prices = new PriceService();

    public static void main(String[] args) throws Exception {
        startDeadlock();
        OrderService orders = new OrderService();
        for (long i = 1; ; i++) {
            try {
                orders.quote("order-" + i, i % 5 == 0 ? "VIP" : "NEW");
            } catch (RuntimeException e) {
                // 故意吞掉异常：日志里看不到原因
            }
            Thread.sleep(200);
        }
    }

    static void startDeadlock() {
        Object stock = new Object(), coupon = new Object();
        lockInOrder("deduct-stock", stock, coupon);
        lockInOrder("release-coupon", coupon, stock);
    }

    static void lockInOrder(String name, Object first, Object second) {
        Thread t = new Thread(() -> {
            synchronized (first) {
                try { Thread.sleep(100); } catch (InterruptedException ignored) { }
                synchronized (second) { }
            }
        }, name);
        t.setDaemon(true);
        t.start();
    }
}

class OrderService {
    private final PriceService prices = OrderApp.prices;

    public int quote(String orderId, String level) {
        checkStock(orderId);
        return prices.discounted(10000, level);
    }

    private void checkStock(String orderId) {
        try { Thread.sleep(80); } catch (InterruptedException ignored) { }
    }
}

class PriceService {
    private final Map<String, Integer> percents = new HashMap<>(Map.of("NEW", 90));

    public int discounted(int cents, String level) {
        int percent = percents.get(level);
        return cents * percent / 100;
    }
}
```

一个终端运行 `javac OrderApp.java && java OrderApp`。另一个终端按[官方快速开始](https://arthas.aliyun.com/en/doc/quick-start.html)启动，从列表里选 `OrderApp` 的编号：

```bash
curl -O https://arthas.aliyun.com/arthas-boot.jar
java -jar arthas-boot.jar
```

执行者要与目标进程是同一个系统用户。接入失败时看 `~/logs/arthas`。本次实测用的是从 [GitHub 发布页](https://github.com/alibaba/arthas/releases/tag/arthas-all-4.3.5)下载的 `arthas-bin.zip`（核对了发布页的 SHA-256），解压后用 `--arthas-home` 指向该目录，固定版本并避免现场下载。生产环境同样适合提前放好经过核对的版本。

## 线程：卡住还是在忙

```text
thread -b       # 找出阻塞了其他线程的线程
thread -n 3     # 当前最忙的 3 个线程及调用栈
dashboard -n 1  # 线程、内存、GC 的一次快照
```

`thread -b` 直接给出练习程序里的死锁一侧：

```text
"deduct-stock" Id=20 BLOCKED on java.lang.Object@d788a46 owned by "release-coupon" Id=21
    -  blocked on java.lang.Object@d788a46
    -  locked java.lang.Object@1c2c5b4a <---- but blocks 1 other threads!
```

再看 `release-coupon` 的栈可确认它在等 `deduct-stock` 持有的锁。修复是让两处按同一顺序加锁。[`thread -b`](https://arthas.aliyun.com/en/doc/thread.html) 目前支持 `synchronized` 阻塞，`ReentrantLock` 等需要结合线程栈判断。`thread -n` 的占用来自采样区间，空闲程序里排第一的可能是 Arthas 自己的线程。

## 慢调用：时间花在哪一步

```text
trace OrderService quote '#cost > 50' -n 1
```

只记录耗时超过 50 毫秒的调用。一次实测结果：

```text
`---[85.2255ms] OrderService:quote() [throws Exception]
    +---[99.80% 85.057625ms ] OrderService:checkStock() #41
    +---[0.07% 0.063416ms ] PriceService:discounted() #42 [throws Exception]
```

时间几乎都在 `checkStock`，`#41` 是源码行号。[`trace`](https://arthas.aliyun.com/en/doc/trace.html) 每次只展开匹配方法的直接子调用，要继续向下就对 `checkStock` 再做追踪；默认跳过 JDK 方法，需要时加 `--skipJDKMethod false`。采集本身有耗时，子项之和与总时间可能对不上，数值适合定位，不当作压测结果。

另外两个常用角度：`stack PriceService discounted -n 1` 回答“谁调用了它”；`monitor -c 5 PriceService discounted -n 1` 每 5 秒汇总一次调用次数、失败次数和平均耗时。实测一个周期内共 18 次、失败 3 次。

## 被吞掉的异常：看参数和现场

```text
watch PriceService discounted "{params, throwExp}" -e -x 2 -n 1
```

`-e` 表示只在抛异常时观察，`-x 2` 是对象展开层数。输出里参数是 `10000` 和 `VIP`，异常是 `Map.get(Object)` 返回 `null` 后自动拆箱导致的 `NullPointerException`。引号里是 OGNL 表达式，可用 `params`、`returnObj`、`throwExp`、`target`；还能在其后加条件，如 `"params[1] == 'VIP'"`。观察点默认在方法结束时（[watch 文档](https://arthas.aliyun.com/en/doc/watch.html)）。没有输出时加 `-v` 查看条件的求值结果，同时确认这段时间确实有调用。

确认原因还需要看数据和代码：

```text
ognl "@OrderApp@prices.percents"
jad --source-only PriceService
```

第一条显示折扣表里只有 `NEW`。第二条反编译 JVM 里**当前加载**的类，可用来核对线上代码是不是你以为的版本。`ognl` 能读静态字段，也能调用任意方法、修改状态，权限等同于在进程里执行代码。

偶发问题可以先录下来再看：

```text
tt -t PriceService discounted "params[1] == 'VIP'" -n 1
tt -l            # 列出记录，取得 INDEX
tt -i <INDEX>    # 查看参数、返回值或异常
tt --delete-all  # 用完清理
```

[`tt`](https://arthas.aliyun.com/en/doc/tt.html) 保存的是参数对象引用，对象后来被修改，看到的就不是当时的值；记录会占住内存，退出客户端不会清掉。它的 `-p` 会真的再调用一次方法，换了线程，`ThreadLocal` 上下文丢失。对扣款、发消息这类有副作用的方法不要重放。

类找不到或同名类有多份时，用 `sc -d PriceService` 查类加载器和来源路径，`sm -d PriceService discounted` 查方法签名。CPU 或内存分配热点可用 `profiler start`、`profiler stop --format html` 生成火焰图；本次在 macOS 上确认能生成 HTML 文件，没有做性能结论（[事件支持因系统而异](https://arthas.aliyun.com/en/doc/profiler.html)）。

## 热替换：能做，但要当成一次发布

练习程序可以不重启修掉 VIP 异常。先把反编译结果或源码改好：新建目录，里面放修改后的 `PriceService.java`（含 `import` 和完整类），把取值改为 `percents.getOrDefault(level, 100)`。然后编译并替换，`<...>` 换成实际值：

```text
sc -d PriceService                      # 记下 classLoaderHash
mc -c <hash> -d <输出目录> <路径>/PriceService.java
retransform <输出目录>/PriceService.class
retransform -l
```

实测替换后 VIP 返回 `10000`。撤销要两步，先删除记录，再触发一次转换：

```text
retransform --deleteAll
retransform --classPattern PriceService
```

实测撤销后异常重现。`--deleteAll` 会删掉这个进程里的全部 retransform 记录，包括别人添加的，适合自己独占的练习进程。多人使用的环境先用 `retransform -l` 查看记录，用 `retransform -d <记录编号>` 只删自己的那几条（同一个类可能有多条），再对该类执行 `retransform --classPattern`。如果同一个类还留着更早的记录，生效的是剩余记录里编号最大的那条。[`retransform`](https://arthas.aliyun.com/en/doc/retransform.html) 不能新增字段或方法；已经在栈上执行的方法不受影响，下次调用才用新代码。

两个收尾行为容易记混。4.3.5 实测中，`reset` 撤销了观测命令的增强，但 `retransform` 的修改**仍然生效**。执行 `stop` 后重新接入，异常重现，说明那次热替换也被撤掉了；而[官方 stop 文档](https://arthas.aliyun.com/en/doc/stop.html)写的是 `redefine` 和 `retransform` 改过的类不会被还原。版本和命令不同时结果可能不同，所以不要依赖某条退出命令做回滚：先按上面两步撤销，再用 `jad` 和实际调用确认。`redefine` 本次未实测。

热替换只存在于被操作的这个进程。重启后消失，其他副本也不会跟着变。它适合短时间止血或验证判断，正式修复仍要走代码评审和发布。

## 收尾与线上边界

```text
reset    # 撤销观测命令的增强
stop     # 关闭 Arthas 服务端
```

`quit` 或 `exit` 只断开当前客户端，服务端仍留在目标进程里（[快速开始](https://arthas.aliyun.com/en/doc/quick-start.html)）。

能连上 Arthas 的人等于能在业务进程里执行代码。4.3.5 默认配置监听 `127.0.0.1`，telnet 端口 3658、HTTP 端口 8563，本机连接免认证。**只设密码并不够**：默认配置 `arthas.localConnectionNonAuth=true`，来自 `127.0.0.1` 的连接即使设了密码也不用认证。经 SSH 端口转发连到目标机回环地址时，Arthas 看到的来源同样是本机；目标机上能访问这个端口的其他用户和进程也一样，能以业务进程的身份执行代码。需要认证时，在 `arthas.properties` 里设 `arthas.localConnectionNonAuth=false` 并配置密码，接入后实际确认经隧道的连接会要求输入密码（配置项见[认证文档](https://arthas.aliyun.com/en/doc/auth.html)，本文未实测认证）。只监听回环地址也隔不开同一台机器上的其他用户。不要为方便把监听地址改成对外开放；确需远程访问时走受控的跳板或隧道，不需要的端口用 `--http-port -1` 这类参数关闭。可以通过 `--disabled-commands` 禁掉当次用不到的高风险命令。

`watch`、`tt`、`ognl` 的输出可能含用户资料、令牌和订单内容，保存和外发前要按数据权限处理。上线使用前约定谁能接入、能执行哪些命令、观察多久、出现延迟或内存上升时怎样停止。先在一个副本上用带 `-n` 和条件的窄命令验证开销，再决定是否扩大。`-n` 限制的是输出结果的次数，条件一直不命中时命令会一直挂着，增强也一直在；到了约定的观察时间，按 `Ctrl+C` 结束命令并执行 `reset`。

| 现象 | 先用 | 看到后继续 |
| --- | --- | --- |
| 请求挂住 | `thread -b`、`thread -n 3` | 线程栈、连接池和下游超时 |
| CPU 高 | `thread -n 3`、`profiler` | GC 活动与热点方法 |
| 某接口慢 | 带 `#cost` 条件的 `trace` | 逐层下钻到具体调用 |
| 报错没有日志 | `watch ... -e` | 参数来源、依赖数据 |
| 怀疑部署错版本 | `sc -d`、`jad` | 构建产物与类加载器 |

回到报价程序：线程命令找到死锁，`trace` 指向慢在库存检查，`watch` 抓到 VIP 参数下的空指针。每一步都用较小的范围回答一个问题，结束时撤销改动并关闭服务端。事故过去后，缺失的异常日志、超时和指标要补进代码，下次不必靠临时接入才能看见。
