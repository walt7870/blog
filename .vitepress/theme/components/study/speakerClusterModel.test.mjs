import test from 'node:test'
import assert from 'node:assert/strict'
import { WINDOWS, OVERLAPS, clusterWindows, clusterReport } from './speakerClusterModel.mjs'

const run = (t, points = WINDOWS) => clusterReport(points, clusterWindows(points, t))

test('门限很小时同一个人被拆开', () => {
  const r = run(5)
  assert.ok(r.count > 3)
  assert.ok(r.split.length > 0)
  assert.equal(r.mixed.length, 0)
})
test('合适的门限分出三个人', () => {
  assert.deepEqual(run(24), { count: 3, split: [], mixed: [] })
})
test('门限偏大时声音相近的乙丙先并到一起', () => {
  const r = run(45)
  assert.equal(r.count, 2)
  assert.deepEqual(r.mixed, [['乙', '丙']])
})
test('门限最大时只剩一类', () => {
  assert.equal(run(70).count, 1)
})
test('类数随门限单调不增', () => {
  let last = Infinity
  for (let t = 3; t <= 70; t++) { const n = run(t).count; assert.ok(n <= last); last = n }
})
test('加入重叠窗后，同一门限下可能多出一个不存在的人，调高门限则并进某个人', () => {
  const points = [...WINDOWS, ...OVERLAPS]
  assert.equal(run(20, points).count, 4)
  assert.equal(run(30, points).count, 3)
  assert.equal(new Set(clusterWindows(points, 30).slice(WINDOWS.length)).size, 1)
})
