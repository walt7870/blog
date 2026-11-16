<script setup>
import DeepSeekTrace from '../../../.vitepress/theme/components/coding-agent/DeepSeekTrace.vue'
import { withBase } from 'vitepress'
</script>

# 11. DeepSeek Harness：让模型连接工具与工作环境

<div class="dsh-lead">
<p class="dsh-lead-label">DEEPSEEK HARNESS / 智能体运行框架</p>
<p class="dsh-lead-title">模型负责判断。<br>Harness 组织行动。</p>
<p>它把模型、文件、命令、会话和执行策略连接起来，让一次提问可以发展成一项有反馈的任务。</p>
<div class="dsh-lead-path"><span>提出任务</span><b>→</b><span>模型判断</span><b>→</b><span>工具执行</span><b>→</b><span>结果反馈</span></div>
</div>

一项订单测试失败时，开发者需要找到测试、阅读实现、运行命令，再根据输出修改代码。DeepSeek Harness（简称 **DSH**）提供这条工作链：它组织上下文和工具，由模型决定下一步，并把工具结果送回模型。开发者仍负责确定任务边界、审查修改和验证证据。

它既可以作为本地助手使用，也可以作为构建智能体应用的框架。下面先看一次任务如何运转，再看哪些能力已经提供，哪些需要自行接入。

## 一项任务怎样从提问走到结果

假设订单取消测试失败，任务是定位原因并提出修复。选择工作目录后，DSH 将任务、上下文和工具说明交给模型；模型提出工具调用，运行环境执行后把结果返回；模型根据结果继续，直到回答或遇到阻塞。

<DeepSeekTrace />

这个例子中，**测试程序**产生退出码和输出，模型负责解释证据。若测试无法运行，正确的结果是报告原因和未完成的验证；一段看似合理的解释不能代替测试结果。

## 它能处理哪些工作

<div class="dsh-capabilities">
<div><span>01 / 代码与文件</span><strong>阅读、修改、验证</strong><p>搜索仓库、阅读代码、编辑文件、运行命令，并结合返回结果继续处理。</p></div>
<div><span>02 / 资料与上下文</span><strong>检索、整理、续接</strong><p>使用配置好的网页工具查找资料，在会话中保留任务过程和工具结果。</p></div>
<div><span>03 / 任务协作</span><strong>拆分、委派、汇合</strong><p>把边界明确的工作交给子智能体；Agent Teams 提供共享任务板式协作，需显式启用。</p></div>
<div><span>04 / 外部能力</span><strong>接入模型与工具</strong><p>配置不同模型接口、MCP 服务或自定义插件，将能力接入同一个工作环境。</p></div>
</div>

可用能力取决于所选 profile、插件和权限。接入 MCP 只是提供连接方式，业务系统仍需单独配置与授权；换用模型时也要检查接口是否支持工具调用等所需能力。

## 模型、工具与会话如何配合

DSH 的一个关键设计是**插件化**：模型适配器、工具注册、会话日志，甚至组织调用的 Agent Loop 都是插件。下面的图从入口开始，展开一次任务的执行和权限检查，再区分默认能力与需要配置的扩展。

<figure class="dsh-figure">
  <div class="dsh-figure-scroll" tabindex="0" role="region" aria-label="DSH 架构详图，可横向滚动"><a :href="withBase('/ai/coding-agent-series/deepseek-harness.svg')" target="_blank" rel="noopener"><img :src="withBase('/ai/coding-agent-series/deepseek-harness.svg')" width="1600" height="2390" alt="DeepSeek Harness 架构组成、任务执行过程与能力边界" loading="lazy"></a></div>
  <figcaption>DSH 的逻辑架构与典型执行过程。图示可横向滚动，点击可在新窗口放大；具体能力和策略随配置变化。</figcaption>
</figure>

图中虚线框表示**逻辑组件组合**，不是网络或安全隔离边界。模型生成工具请求，工具执行结果再回到模型；如果请求被拒绝或执行失败，运行环境会返回对应状态，后续处理取决于实际流程。

### 插件、Bundle 和 Profile

插件提供一个能力，例如模型适配或工具；**bundle** 将一组插件及配置打包；**profile** 选择启动时使用的组合。Web、无界面运行、SDK 和 ACP 是不同入口，选用哪个入口并不自动改变模型能力或外部权限。

例如，团队想让助手查询测试平台，可以提供只读工具：输入任务编号，返回状态、日志地址或错误。查询超时时，工具应明确返回失败；模型不能据此猜测测试通过。若再开放重跑或发布，服务端还需要独立处理身份、权限、幂等和审计；高风险操作应保留明确的确认流程。具体设计见 [MCP 与 Agent 工具工程](../coding-agent-series/08-mcp-agent-tool-engineering.md)。

## 自己试用，还是搭建团队助手

<div class="dsh-choice">
<div><span>个人试用</span><h3>从一个小任务开始</h3><p>选用没有敏感数据的测试仓库，让它定位一个失败测试。保留基线，检查修改范围、测试退出码、输出与人工审查时间。</p></div>
<div><span>团队集成</span><h3>先连接只读能力</h3><p>从内部知识检索或测试结果查询开始，验证权限与结果，再逐步考虑有副作用的工具。自建也意味着维护插件、升级、日志和运行环境。</p></div>
</div>

与 Codex 等产品比较时，使用相同任务、仓库基线和验收标准，记录完成率、耗时、模型调用费用与人工修正量。功能清单能帮助筛选候选，不能证明某个方案在团队实际任务中更可靠。

## 启动与使用边界

截至 2026 年 11 月 16 日，项目处于**开发者预览**，接口和默认行为可能发生破坏性变化。官方以如下命令说明 Web 入口；它会下载并执行 npm 包，属于需自行核对版本与依赖的实验入口：

```bash
npx @deepseek-ai/dsh web
```

官方说明默认地址为 `http://127.0.0.1:3080`。启动后配置模型与凭证，选择测试工作目录；安装条件和当前设置方式见[使用指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.md)。本文没有安装或实测该命令、模型接口，也未完成 npm 依赖漏洞审计；下面按项目已公开的实验边界讨论试用条件。

官方[安全说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/SAFETY.md)指出项目尚未经安全审计，不能视作生产就绪。工具和插件能访问被授予的文件、网络和凭证：先使用独立环境、最小权限与备份，审查插件和命令，避免直接接入生产凭证。沙箱与审批可以降低风险，业务系统仍须自行执行权限检查。提交反馈前还应检查会话中是否包含敏感内容。

回到订单案例，DSH 的价值在于把模型判断和真实工具反馈连成一次持续工作；可靠交付还需要清楚的任务范围、可观察的测试结果和开发者审查。要进一步了解不同工具的工作方式，可继续阅读 [AI 编程工具的工作流选型](../coding-agent-series/03-ai-coding-tool-landscape-2026.md)。


前面各章已经区分模型、训练、推理和工具执行。最后用[配置与验收清单](./12-inspection.md)把这些知识应用到一个具体检查点。

<style>
.dsh-lead{margin:28px 0;padding:30px 32px;background:#14232b;color:#e9f3f1;border-radius:6px;overflow:hidden}.dsh-lead-label{margin:0!important;color:#80d8c0;font-size:12px;font-weight:700}.dsh-lead-title{margin:18px 0 12px!important;color:white;font-size:32px;line-height:1.3;font-weight:750}.dsh-lead>p:not(.dsh-lead-title):not(.dsh-lead-label){max-width:34em;color:#c6d8d5;font-size:15px}.dsh-lead-path{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-top:24px;padding-top:16px;border-top:1px solid #40575a;font-size:13px}.dsh-lead-path span{color:#e8f4f2}.dsh-lead-path b{color:#7cdac0}.dsh-capabilities{display:grid;grid-template-columns:1fr 1fr;gap:1px;margin:24px 0;background:var(--vp-c-divider);border:1px solid var(--vp-c-divider)}.dsh-capabilities>div{padding:20px;background:var(--vp-c-bg)}.dsh-capabilities span,.dsh-choice span{font-size:12px;font-weight:700;color:var(--vp-c-brand-1)}.dsh-capabilities strong{display:block;margin-top:7px;font-size:17px}.dsh-capabilities p,.dsh-choice p{margin:8px 0 0!important;font-size:14px;line-height:1.7;color:var(--vp-c-text-2)}.dsh-figure{margin:26px 0}.dsh-figure-scroll{overflow-x:auto;border:1px solid var(--vp-c-divider)}.dsh-figure img{display:block;width:100%;min-width:1000px;max-width:none}.dsh-figure figcaption{margin-top:8px;color:var(--vp-c-text-2);font-size:13px;line-height:1.6}.dsh-choice{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:20px 0;border-block:1px solid var(--vp-c-divider)}.dsh-choice h3{margin:5px 0 0!important;font-size:18px}@media(max-width:600px){.dsh-lead{padding:24px 20px}.dsh-lead-title{font-size:27px}.dsh-capabilities,.dsh-choice{grid-template-columns:1fr}.dsh-choice{gap:20px}}
</style>
