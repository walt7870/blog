<script setup>
import { computed, ref } from 'vue'
import '../lab.css'

const MODES = {
  dp: { name: '数据并行 DP', split: '请求分开', card: ['完整模型', '完整模型', '完整模型', '完整模型'], sub: ['请求 1', '请求 2', '请求 3', '请求 4'], talk: '推理时各做各的，卡间几乎不通信。', weight: '每张卡存全部权重', fit: '模型单卡放得下，想接更多请求。' },
  tp: { name: '张量并行 TP', split: '每一层切开', card: ['每层的 ¼', '每层的 ¼', '每层的 ¼', '每层的 ¼'], sub: ['同一请求', '同一请求', '同一请求', '同一请求'], talk: '层内要频繁汇总各卡的部分结果，对卡间带宽最敏感。', weight: '每张卡约存 ¼ 权重', fit: '单卡放不下，卡之间连接很快。' },
  pp: { name: '流水线并行 PP', split: '按层分段', card: ['第 1–8 层', '第 9–16 层', '第 17–24 层', '第 25–32 层'], sub: ['第 1 站', '第 2 站', '第 3 站', '第 4 站'], talk: '只把中间结果交给下一张卡，要靠多个批次填满流水线。', weight: '每张卡约存 ¼ 权重', fit: '层数多、跨机器带宽有限。' },
  ep: { name: '专家并行 EP', split: '专家分开放', card: ['专家 1、2', '专家 3、4', '专家 5、6', '专家 7、8'], sub: ['MoE 层', 'MoE 层', 'MoE 层', 'MoE 层'], talk: 'token 要按路由结果分发到专家所在的卡，算完再汇总回来，各需一次跨卡通信（常见实现用 all-to-all，也有其他方式）。', weight: '专家权重每卡约 ¼，通常和其他切法组合', fit: '专家很多的 MoE 模型。' },
}
const mode = ref('dp')
const m = computed(() => MODES[mode.value])
const x = i => 90 + i * 173
const PAIRS = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [0, 3]]
const paths = computed(() => {
  if (mode.value === 'dp') return [0, 1, 2, 3].map(i => ({ d: `M${x(i)},6 L${x(i)},62`, color: 'var(--sc-green)' }))
  if (mode.value === 'pp') return [{ d: `M${x(0)},6 L${x(0)},62`, color: 'var(--sc-green)' }, ...[0, 1, 2].map(i => ({ d: `M${x(i) + 66},100 L${x(i + 1) - 66},100`, color: 'var(--sc-blue)' }))]
  if (mode.value === 'tp') return [...[0, 1, 2, 3].map(i => ({ d: `M350,6 L${x(i)},62`, color: 'var(--sc-green)' })), ...[0, 1, 2].flatMap(i => [{ d: `M${x(i) + 66},90 L${x(i + 1) - 66},90`, color: 'var(--sc-orange)' }, { d: `M${x(i + 1) - 66},112 L${x(i) + 66},112`, color: 'var(--sc-orange)' }])]
  return PAIRS.flatMap(([a, b]) => { const depth = 138 + (b - a) * 28; return [{ d: `M${x(a) + 12},140 C${x(a) + 12},${depth + 20} ${x(b) - 12},${depth + 20} ${x(b) - 12},140`, color: 'var(--sc-violet)' }] })
})
</script>

<template>
  <figure class="lab">
    <div class="lab-bar" role="group" aria-label="并行方式"><button v-for="(v, key) in MODES" :key="key" type="button" :aria-pressed="mode === key" @click="mode = key">{{ v.name }}</button></div>
    <p style="margin-top: 0">切法：<b>{{ m.split }}</b></p>
    <svg class="wide" viewBox="0 0 700 220" role="img" :aria-label="`${m.name}：${m.talk}`">
      <path v-for="(p, i) in paths" :key="mode + i" :d="p.d" fill="none" :stroke="p.color" stroke-width="3" stroke-linecap="round" class="flow-line" />
      <g v-for="(c, i) in m.card" :key="i">
        <rect :x="x(i) - 66" y="64" width="132" height="76" rx="12" fill="#132620" stroke="var(--sc-blue)" stroke-width="2" />
        <text :x="x(i)" y="96" text-anchor="middle" style="fill: #fff">{{ c }}</text>
        <text :x="x(i)" y="122" text-anchor="middle">{{ m.sub[i] }}</text>
      </g>
    </svg>
    <p><b>通信：</b>{{ m.talk }}</p>
    <p><b>权重：</b>{{ m.weight }}　<b>常见场景：</b>{{ m.fit }}</p>
    <p class="lab-note">绿线表示请求送进来，其他颜色表示卡间传输。示意 4 张卡。分到的权重并非严格四等分，嵌入层、输出层、KV 缓存等的放法随实现而不同。</p>
  </figure>
</template>

<style scoped>
.flow-line { stroke-dasharray: 8 8; animation: go .9s linear infinite; }
@keyframes go { to { stroke-dashoffset: -16; } }
</style>
