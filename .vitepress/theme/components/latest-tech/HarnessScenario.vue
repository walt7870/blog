<script setup>
import { computed, ref } from 'vue'
const retrieval = ref(false)
const review = ref(false)
const view = computed(() => {
  if (retrieval.value && review.value) return { result: '找到相关材料，并复核关键主张', source: '已列出迁移文档', review: '标出尚未核实的风险判断', evidence: '引用仍需逐条打开检查，复核环节也可能遗漏错误。', next: '两项调整已经组合；还需要换一道任务验证效果。' }
  if (retrieval.value) return { result: '找到相关材料，但引用不够完整', source: '已列出迁移文档', review: '未逐条核对结论', evidence: '检索帮助找到出处，报告中的每项结论仍需逐条核对。', next: '可考虑补充逐条复核，再比较执行轨迹。' }
  if (review.value) return { result: '发现部分没有出处的段落', source: '尚未补齐', review: '标出尚未核实的风险判断', evidence: '复核暴露了缺口，但它本身没有提供缺失的材料。', next: '可考虑补充资料检索，再比较执行轨迹。' }
  return { result: '给出比较结论，但没有清楚记录出处', source: '没有记录来源', review: '没有逐条核对', evidence: '读者很难核实其中的风险判断。', next: '可以提出候选修改，并在同一任务上试跑。' }
})
</script>

<template>
  <section class="scenario" aria-label="报告任务候选方案对照">
    <div class="scenario-head"><strong>同一个任务</strong><span>假设的对照例子</span></div>
    <p class="task">比较两种数据库迁移方案，写出风险并附上依据。</p>
    <fieldset><legend>工作方式</legend><label><input v-model="retrieval" type="checkbox" />要求查找并记录来源</label><label><input v-model="review" type="checkbox" />增加关键主张的复核</label></fieldset>
    <div class="report" aria-label="报告内容示意"><span>报告中的风险判断</span><blockquote>“迁移期间可能需要暂停写入，应提前安排切换窗口。”</blockquote><dl><div><dt>来源</dt><dd>{{ view.source }}</dd></div><div><dt>复核</dt><dd>{{ view.review }}</dd></div></dl></div>
    <div class="trace" aria-live="polite"><div><span>假设的结果</span><strong>{{ view.result }}</strong><p>{{ view.evidence }}</p></div><div><span>接下来可以验证</span><p>{{ view.next }}</p></div></div>
  </section>
</template>

<style scoped>
.scenario { margin: 24px 0; padding: 20px 0; border-block: 1px solid var(--vp-c-divider); }.scenario-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }.scenario-head span, .trace span, .report > span { color: var(--vp-c-text-2); font-size: 13px; }.task { margin: 12px 0 16px; font-size: 15px; }fieldset { display: flex; flex-wrap: wrap; gap: 4px 24px; border: 0; padding: 0; margin: 0; }legend { font-weight: 600; font-size: 14px; margin-bottom: 6px; }label { display: flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px; cursor: pointer; }input { width: 18px; height: 18px; accent-color: var(--vp-c-brand-1); }input:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }.report { margin-top: 18px; padding: 16px; border: 1px solid var(--vp-c-divider); }.report blockquote { margin: 8px 0 14px; padding: 0; border: 0; color: var(--vp-c-text-1); font-size: 15px; }.report dl { margin: 0; display: grid; gap: 6px; font-size: 14px; }.report dl div { display: flex; flex-wrap: wrap; gap: 4px 14px; }.report dt { flex: 0 0 36px; color: var(--vp-c-text-2); }.report dd { margin: 0; }.trace { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 14px; padding: 16px; background: var(--vp-c-bg-soft); border-left: 3px solid var(--vp-c-brand-1); }.trace strong { display: block; font-size: 15px; margin-top: 4px; }.trace p { font-size: 14px; line-height: 1.65; margin: 5px 0 0; color: var(--vp-c-text-2); }@media(max-width: 600px) { .trace { grid-template-columns: 1fr; gap: 14px; } }
</style>
