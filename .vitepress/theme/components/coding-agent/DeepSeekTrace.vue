<script setup>
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/vue'

const steps = [
  { actor: '任务', title: '定位失败的订单测试', detail: '给出测试命令、仓库目录和修改范围。', input: '订单取消测试失败，请定位原因并验证修复。', output: 'DSH 读取任务和工作区信息，准备可用工具。', kind: 'task' },
  { actor: '模型', title: '选择需要查看的证据', detail: '模型结合任务与上下文，提出文件读取或命令调用。', input: '任务 + 对话上下文 + 可用工具说明', output: '请求读取失败测试和订单状态处理代码。', kind: 'model' },
  { actor: '工具', title: '读取文件并返回结果', detail: '运行环境检查策略后执行工具，并将内容或错误返回。', input: '读取测试文件与实现文件', output: '返回断言、实际状态处理代码；读取失败则返回错误。', kind: 'tool' },
  { actor: '模型与工具', title: '提出修改，再运行测试', detail: '模型根据返回内容提出修改；工具执行编辑和测试命令。', input: '代码证据 + 测试命令', output: '得到修改差异、退出码和测试输出。', kind: 'tool' },
  { actor: '开发者', title: '检查证据并决定是否接受', detail: '检查差异是否越界，测试是否真正运行，以及仍缺少什么验证。', input: '差异 + 测试输出 + 未完成事项', output: '接受修改，或要求继续修复；无法运行时记录阻塞。', kind: 'human' },
]
const current = ref(0)
const step = computed(() => steps[current.value])
</script>

<template>
  <section class="dsh-trace" aria-label="订单测试任务执行示例">
    <div class="trace-top"><span>任务轨迹</span><span>教学示例 · 非实际运行记录</span></div>
    <div class="trace-layout">
      <ol class="trace-steps" aria-label="执行阶段">
        <li v-for="(item, index) in steps" :key="item.title">
          <button type="button" :class="{ active: current === index }" :aria-current="current === index ? 'step' : undefined" @click="current = index"><span>{{ String(index + 1).padStart(2, '0') }}</span>{{ item.title }}</button>
        </li>
      </ol>
      <div class="trace-display" aria-live="polite">
        <div class="trace-actor" :class="step.kind">{{ step.actor }}</div>
        <h3>{{ step.title }}</h3>
        <p>{{ step.detail }}</p>
        <div class="trace-line"><span>输入</span><strong>{{ step.input }}</strong></div>
        <div class="trace-line"><span>结果</span><strong>{{ step.output }}</strong></div>
      </div>
    </div>
    <div class="trace-controls"><span>{{ current + 1 }} / {{ steps.length }}</span><div><button type="button" title="重新查看" aria-label="重新查看" @click="current = 0"><RotateCcw :size="17" /></button><button type="button" title="上一步" aria-label="上一步" :disabled="current === 0" @click="current--"><ChevronLeft :size="19" /></button><button type="button" title="下一步" aria-label="下一步" :disabled="current === steps.length - 1" @click="current++"><ChevronRight :size="19" /></button></div></div>
  </section>
</template>

<style scoped>
.dsh-trace{margin:28px 0;background:#14232b;color:#f1f6f5;border-radius:6px;overflow:hidden}.trace-top{display:flex;justify-content:space-between;gap:12px;padding:15px 20px;border-bottom:1px solid #3a4c52;color:#bdd0cd;font-size:13px}.trace-top span:first-child{color:#7fe0c7;font-weight:700}.trace-layout{display:grid;grid-template-columns:210px minmax(0,1fr)}.trace-steps{margin:0;padding:12px;list-style:none;border-right:1px solid #3a4c52}.trace-steps li{margin:0}.trace-steps button{width:100%;min-height:47px;padding:9px 10px;text-align:left;color:#c1d0d0;font-size:13px;line-height:1.4;border-radius:4px}.trace-steps button span{display:inline-block;width:29px;color:#80a7a3;font-family:monospace}.trace-steps button.active{background:#30454b;color:white}.trace-steps button.active span{color:#80e2c8}.trace-display{padding:22px 24px;min-height:250px}.trace-actor{display:inline-block;color:#83ddc4;font-size:12px;font-weight:700}.trace-actor.model{color:#a9c6ff}.trace-actor.tool{color:#f1c987}.trace-actor.human{color:#f0b8aa}.trace-display h3{color:#fff;margin:7px 0 8px;font-size:20px}.trace-display p{color:#c0cecd;margin:0 0 18px;font-size:14px;line-height:1.65}.trace-line{display:grid;grid-template-columns:40px 1fr;gap:8px;padding:10px 0;border-top:1px solid #3a4c52;font-size:13px;line-height:1.6}.trace-line span{color:#96adab}.trace-line strong{font-weight:500;color:#f1f6f5}.trace-controls{display:flex;align-items:center;justify-content:space-between;padding:10px 16px;border-top:1px solid #3a4c52;font-size:13px;color:#b0c3c0}.trace-controls div{display:flex;gap:6px}.trace-controls button{display:grid;place-items:center;width:40px;height:40px;border:1px solid #51676a;border-radius:4px;color:#e8f2ef}.trace-controls button:disabled{opacity:.35}.dsh-trace button:focus-visible{outline:2px solid #7fe0c7;outline-offset:2px}@media(max-width:600px){.trace-layout{grid-template-columns:1fr}.trace-steps{display:flex;overflow-x:auto;border-right:0;border-bottom:1px solid #3a4c52;gap:4px}.trace-steps li{flex:0 0 auto}.trace-steps button{width:auto;max-width:180px;min-height:44px}.trace-display{padding:20px;min-height:260px}.trace-top{flex-wrap:wrap}}
</style>
