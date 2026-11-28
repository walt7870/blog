<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { layers, nodes, tasks } from './mapData.mjs'

const wechat = (page) => withBase('/docs/wechat/' + page)
const taskId = ref('')
const nodeId = ref('')
const detail = ref(null)
const guide = ref(null)

const task = computed(() => tasks.find((t) => t.id === taskId.value))
const node = computed(() => nodes.find((n) => n.id === nodeId.value))

// 节点上的步骤编号，例如开放平台在扫码登录路线里是 2、3。
const marks = computed(() => {
  const map = {}
  task.value?.steps.forEach((s, i) => (map[s.node] ??= []).push(i + 1))
  return map
})
const nodeName = (id) => nodes.find((n) => n.id === id).name

function syncUrl() {
  const url = new URL(location.href)
  if (taskId.value) url.searchParams.set('task', taskId.value)
  else url.searchParams.delete('task')
  history.replaceState(history.state, '', url)
}
function pickTask(id) {
  taskId.value = taskId.value === id ? '' : id
  nodeId.value = ''
  syncUrl()
}
async function pickNode(id) {
  nodeId.value = nodeId.value === id ? '' : id
  await nextTick()
  if (nodeId.value) detail.value?.scrollIntoView({ block: 'nearest' })
}
const toGuide = () => guide.value?.scrollIntoView({ block: 'start' })

onMounted(() => {
  const wanted = new URL(location.href).searchParams.get('task')
  if (tasks.some((t) => t.id === wanted)) taskId.value = wanted
})
</script>

<template>
  <div class="wx">
    <section class="wx-board" aria-label="微信生态全景图">
      <p class="wx-ask">你要做什么？<span>选一项，图上按办理顺序标出要经过的地方</span></p>
      <div class="wx-tasks">
        <button v-for="t in tasks" :key="t.id" type="button" :aria-pressed="taskId === t.id" @click="pickTask(t.id)">{{ t.label }}</button>
      </div>

      <div v-if="task" class="wx-answer" aria-live="polite">
        <p><b>{{ task.code }}</b>{{ task.answer }}</p>
        <button type="button" @click="toGuide">看 {{ task.steps.length }} 步指引 ↓</button>
      </div>

      <div class="wx-map" :class="{ 'has-task': task }">
        <p v-for="l in layers" :key="l.id" class="wx-layer" :class="'at-' + l.id">{{ l.label }}</p>
        <button v-for="n in nodes" :key="n.id" type="button" class="wx-node" :data-tone="n.tone"
          :class="['n-' + n.id, 'in-' + n.layer, { on: marks[n.id], open: nodeId === n.id }]"
          :aria-expanded="nodeId === n.id" aria-controls="wx-detail" @click="pickNode(n.id)">
          <span v-if="marks[n.id]" class="wx-marks"><i v-for="m in marks[n.id]" :key="m"><span class="sr">第 </span>{{ m }}<span class="sr"> 步</span></i></span>
          <strong>{{ n.name }}</strong>
          <small>{{ n.hint }}</small>
          <em v-if="n.badge">{{ n.badge }}</em>
        </button>
      </div>

      <p v-if="!node" class="wx-tip">点图上任一方块，查看它管什么、开通要什么。上下对齐表示归属：公众号和小程序在公众平台管理。</p>
      <div id="wx-detail" ref="detail">
        <div v-for="n in nodes" v-show="nodeId === n.id" :key="n.id" class="wx-detail" :data-tone="n.tone">
          <div class="wx-detail-head">
            <strong>{{ n.name }}</strong>
            <button type="button" aria-label="关闭说明" @click="nodeId = ''">关闭</button>
          </div>
          <dl>
            <dt>管什么</dt><dd>{{ n.does }}</dd>
            <dt>要注意</dt><dd>{{ n.need }}</dd>
          </dl>
          <p class="wx-links">
            <a :href="withBase(n.link[0])">阅读 {{ n.link[1] }} →</a>
            <a v-if="n.site" :href="n.site[0]" target="_blank" rel="noreferrer">打开 {{ n.site[1] }} ↗</a>
          </p>
        </div>
      </div>
    </section>

    <div ref="guide" class="wx-guides">
      <p v-if="!task" class="wx-empty">选择上面的一项目标，这里给出办理步骤、成功标志和卡住时的检查点。</p>
      <!-- 全部路线写进静态页面供搜索索引，未选中的隐藏。 -->
      <section v-for="t in tasks" v-show="taskId === t.id" :key="t.id" class="wx-guide" :aria-label="t.label">
        <p class="wx-guide-title">{{ t.label }} <span>共 {{ t.steps.length }} 步</span></p>
        <ol>
          <li v-for="(s, i) in t.steps" :key="i" :data-tone="nodes.find((n) => n.id === s.node).tone">
            <span class="wx-num">{{ i + 1 }}</span>
            <div>
              <p class="wx-step"><strong>{{ s.title }}</strong><span>{{ nodeName(s.node) }}</span></p>
              <p>{{ s.how }}</p>
            </div>
          </li>
        </ol>
        <p class="wx-done"><b>办成的标志</b>{{ t.done }}</p>
        <details>
          <summary>卡住了？按现象查</summary>
          <dl><template v-for="[q, a] in t.stuck" :key="q"><dt>{{ q }}</dt><dd>{{ a }}</dd></template></dl>
        </details>
        <p class="wx-links">
          <a v-if="t.route" class="primary" :href="wechat(t.route[0])">{{ t.route[1] }} →</a>
          <a v-for="[page, text] in t.read" :key="page" :href="wechat(page)">{{ text }}</a>
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.wx { margin-top: 20px; font-size: 15px; line-height: 1.65; }
/* 类名写两次：优先级要高过全站阅读样式的 .VPDoc .vp-doc p。 */
.wx.wx p, .wx.wx ol, .wx.wx dl, .wx.wx dd, .wx.wx li { margin: 0; padding: 0; }
.wx li { list-style: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.wx button { font: inherit; cursor: pointer; }
.wx button:focus-visible, .wx a:focus-visible, .wx summary:focus-visible { outline: 2px solid var(--sc-hero-accent); outline-offset: 2px; }

/* 深色图板：浅色与深色模式下一致，分类色固定取亮色阶。 */
.wx-board { --sc-blue: #7aa7ff; --sc-green: #46d39b; --sc-orange: #ff9a63; --sc-violet: #a993ff; --sc-pink: #f487b4; --sc-teal: #5fd0da;
  position: relative; padding: 18px 22px; border-radius: 18px; color: var(--sc-hero-ink);
  background:
    radial-gradient(36rem 22rem at 8% 0%, rgba(46, 204, 138, .22), transparent 60%),
    radial-gradient(34rem 24rem at 100% 100%, rgba(64, 120, 255, .2), transparent 62%),
    linear-gradient(rgba(255, 255, 255, .04) 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(90deg, rgba(255, 255, 255, .04) 1px, transparent 1px) 0 0 / 40px 40px,
    var(--sc-hero-bg); }
.wx-ask { font-size: 20px; font-weight: 750; }
.wx-ask span { display: inline-block; margin-left: 12px; color: var(--sc-hero-muted); font-size: 13px; font-weight: 400; }
.wx-tasks { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.wx.wx .wx-tasks button { min-height: 40px; padding: 6px 16px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 999px; background: rgba(255, 255, 255, .06); color: var(--sc-hero-ink); font-size: 14px; font-weight: 600; }
.wx.wx .wx-tasks button:hover { border-color: var(--sc-hero-accent); }
.wx.wx .wx-tasks button[aria-pressed='true'] { border-color: var(--sc-hero-accent); background: var(--sc-hero-accent); color: #06231a; }
.wx-answer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; margin-top: 16px; padding: 12px 16px; border: 1px solid rgba(94, 224, 168, .35); border-radius: 12px; background: rgba(94, 224, 168, .09); }
.wx-answer p { flex: 1 1 320px; }
.wx-answer b { display: inline-block; margin-right: 10px; padding: 0 8px; border-radius: 6px; background: rgba(94, 224, 168, .18); color: var(--sc-hero-accent); font-size: 13px; }
.wx.wx .wx-answer button { padding: 4px 0; border: 0; background: none; color: var(--sc-hero-accent); font-size: 14px; font-weight: 700; }

/* 五列对齐表达归属：视频号一列直通小店，其余经身份、服务端到支付。 */
.wx-map { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px 10px; margin-top: 12px;
  grid-template-areas:
    'l1 l1 l1 l1 l1'
    'video oa mini web app'
    'l2 l2 l2 l2 l2'
    'assistant mp mp open open'
    'l3 l3 l3 l3 l3'
    'shop identity identity identity identity'
    'shop server server pay pay'; }
.wx.wx .wx-layer { display: flex; align-items: center; gap: 10px; color: var(--sc-hero-muted); font-size: 12px; font-weight: 600; letter-spacing: .08em; }
.wx-layer::after { content: ''; flex: 1; height: 1px; background: rgba(255, 255, 255, .12); }
.at-entry { grid-area: l1; } .at-admin { grid-area: l2; } .at-core { grid-area: l3; }
.n-video { grid-area: video; } .n-oa { grid-area: oa; } .n-mini { grid-area: mini; } .n-web { grid-area: web; } .n-app { grid-area: app; }
.n-assistant { grid-area: assistant; } .n-mp { grid-area: mp; } .n-open { grid-area: open; }
.n-shop { grid-area: shop; } .n-identity { grid-area: identity; } .n-server { grid-area: server; } .n-pay { grid-area: pay; }
.wx.wx .wx-node { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; min-height: 66px; padding: 9px 8px 7px; border: 1px solid color-mix(in srgb, var(--tone) 38%, transparent); border-top: 3px solid var(--tone); border-radius: 10px; background: color-mix(in srgb, var(--tone) 13%, #0d1a15); color: var(--sc-hero-ink); text-align: center; line-height: 1.4; transition: transform .2s ease, opacity .2s ease, box-shadow .2s ease; }
.wx.wx .wx-node:hover { transform: translateY(-2px); box-shadow: 0 12px 28px -14px var(--tone); }
.wx-node strong { font-size: 16px; }
.wx-node small { color: #c3d2ca; font-size: 12.5px; }
.wx-node em { margin-top: 4px; padding: 0 8px; border: 1px dashed color-mix(in srgb, var(--tone) 70%, transparent); border-radius: 99px; color: var(--tone); font-size: 12px; font-style: normal; }
.has-task .wx-node:not(.on):not(.open) { opacity: .58; }
.wx.wx .wx-node.on { background: color-mix(in srgb, var(--tone) 28%, #0d1a15); box-shadow: 0 0 0 1px var(--tone), 0 14px 34px -16px var(--tone); }
.wx.wx .wx-node.open { outline: 2px solid #fff; outline-offset: 1px; }
.wx-marks { position: absolute; top: -11px; right: 6px; display: flex; gap: 4px; }
.wx-marks i { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #fff; color: #07140f; font: 700 12px/1 var(--vp-font-family-mono); box-shadow: 0 2px 8px rgba(0, 0, 0, .45); }
.wx.wx .wx-tip { margin-top: 14px; color: var(--sc-hero-muted); font-size: 13px; }

.wx-detail { margin-top: 14px; padding: 14px 16px; border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent); border-radius: 12px; background: #101f19; }
.wx-detail-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.wx-detail-head strong { color: var(--tone); font-size: 17px; }
.wx.wx .wx-detail-head button { padding: 4px 10px; border: 0; background: none; color: var(--sc-hero-muted); font-size: 13px; }
.wx-detail dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 14px; margin-top: 8px; }
.wx-detail dt { color: var(--sc-hero-muted); font-size: 13px; line-height: 1.9; }
.wx.wx .wx-detail .wx-links { margin-top: 10px; }
.wx.wx .wx-detail .wx-links a { color: var(--sc-hero-accent); }

.wx-guides { scroll-margin-top: 80px; margin-top: 24px; }
.wx.wx .wx-empty { padding: 18px; border: 1px dashed var(--vp-c-divider); border-radius: 12px; color: var(--vp-c-text-2); text-align: center; }
.wx.wx .wx-guide-title { font-size: 22px; font-weight: 750; line-height: 1.4; }
.wx-guide-title span { margin-left: 8px; color: var(--vp-c-text-3); font: 500 13px/1 var(--vp-font-family-mono); }
.wx.wx .wx-guide ol { margin-top: 16px; }
.wx.wx .wx-guide li { position: relative; display: flex; gap: 14px; margin: 0; padding-bottom: 14px; }
.wx-guide li:not(:last-child)::before { content: ''; position: absolute; left: 15px; top: 34px; bottom: 2px; width: 2px; background: var(--vp-c-divider); }
.wx-num { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: var(--tone); color: #fff; font: 700 14px/1 var(--vp-font-family-mono); }
:global(.dark) .wx-num { color: #07140f; }
.wx.wx .wx-step { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 32px; line-height: 1.45; }
.wx-step strong { font-size: 16px; }
.wx-step span { padding: 0 8px; border-radius: 6px; background: color-mix(in srgb, var(--tone) 14%, transparent); color: var(--vp-c-text-1); font-size: 12.5px; }
.wx.wx .wx-guide li p + p { margin-top: 0; line-height: 1.6; color: var(--vp-c-text-2); }
.wx.wx .wx-done { padding: 12px 16px; border-left: 4px solid var(--vp-c-brand-1); border-radius: 8px; background: var(--vp-c-bg-soft); }
.wx-done b { margin-right: 12px; color: var(--vp-c-brand-1); }
.wx.wx .wx-guide details { margin-top: 12px; padding: 10px 16px; border: 1px solid var(--vp-c-divider); border-radius: 8px; }
.wx-guide summary { cursor: pointer; font-weight: 600; }
.wx-guide dt { margin-top: 10px; font-weight: 600; }
.wx.wx .wx-guide dd { color: var(--vp-c-text-2); }
.wx.wx .wx-links { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; }
.wx.wx .wx-guide .wx-links { margin-top: 16px; }
.wx-links a { font-size: 14px; font-weight: 600; text-decoration: none; }
.wx-links a:hover { text-decoration: underline; }
.wx.wx .wx-links a.primary { padding: 8px 16px; border-radius: 10px; background: var(--vp-c-brand-1); color: var(--vp-c-bg); }

/* 手机：按层改为两列，字号不缩小。 */
@media (max-width: 760px) {
  .wx-board { margin-inline: -8px; padding: 16px 12px; border-radius: 14px; }
  .wx-ask span { display: block; margin: 2px 0 0; }
  .wx-tasks { grid-template-columns: 1fr 1fr; }
  .wx .wx-tasks button { padding: 6px 8px; border-radius: 10px; font-size: 13.5px; line-height: 1.4; text-wrap: balance; }
  .wx-map { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px;
    grid-template-areas:
      'l1 l1' 'video oa' 'mini web' 'app app'
      'l2 l2' 'assistant mp' 'open open'
      'l3 l3' 'shop identity' 'server pay'; }
  .wx .wx-node { min-height: 68px; }
}
@media (prefers-reduced-motion: reduce) { .wx .wx-node { transition: none; } }
</style>
