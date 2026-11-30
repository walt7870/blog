// 侧栏编号约定（见 .maintenance/blog-writing.md）：
// 一个列表里只要有编号篇目，其余条目必须是：补充篇 NN.M（跟在 NN 或 NN.(M-1) 后面）、
// 带类型前缀（实践：/路线：/附录：），或导读类入口。编号篇目的页面 H1 如带编号，须与侧栏一致。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { sidebar } from '../.vitepress/sidebar.ts'

const NUM = /^(\d{2})(?:\.(\d+))?[.、 ]\s*/
const TYPED = /^(实践|路线|附录)：/
const ENTRY = /(导读|总览|概览)$/

const pageOf = link => {
  const base = link.replace(/^\//, '').replace(/\.(md|html)$/, '')
  return [`${base}.md`, `${base}index.md`, `${base}/index.md`].find(f => fs.existsSync(f))
}
const lists = []
const walk = (items, where) => {
  lists.push([where, items])
  for (const it of items) if (it.items) walk(it.items, `${where} > ${it.text}`)
}
for (const [key, groups] of Object.entries(sidebar)) walk(groups, key)

test('编号列表里没有裸条目，补充篇紧跟主篇', () => {
  const problems = []
  for (const [where, items] of lists) {
    const leaves = items.filter(it => it.link && !it.items)
    if (leaves.filter(it => NUM.test(it.text)).length < 2) continue
    let last = null
    for (const it of leaves) {
      const m = NUM.exec(it.text)
      if (!m) {
        if (!TYPED.test(it.text) && !ENTRY.test(it.text) && !it.link.endsWith('/')) problems.push(`${where}: 缺编号或类型前缀「${it.text}」`)
        continue
      }
      const [, main, sub] = m
      if (sub && !(last && last.main === main && (last.sub ?? 0) === Number(sub) - 1)) problems.push(`${where}: 「${it.text}」应紧跟 ${main}${sub > 1 ? `.${sub - 1}` : ''}`)
      last = { main, sub: sub ? Number(sub) : null }
    }
  }
  assert.deepEqual([...new Set(problems)], [])
})

test('页面 H1 的编号与侧栏一致', () => {
  const problems = []
  for (const [, items] of lists) for (const it of items) {
    const m = it.link && NUM.exec(it.text)
    const file = m && pageOf(it.link)
    if (!file) continue
    const h1 = /^# (.+)$/m.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? ''
    const own = NUM.exec(h1)
    if (own && own[0].trim() !== m[0].trim()) problems.push(`${file}: 侧栏「${it.text}」 H1「${h1}」`)
  }
  assert.deepEqual([...new Set(problems)], [])
})
