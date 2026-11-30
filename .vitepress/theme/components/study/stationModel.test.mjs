import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from './stationModel.mjs'
import { schedule } from '../inferenceMath.mjs'

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`)

test('softmax 归一；温度越低越集中', () => {
  near(m.softmax([1, 2, 3]).reduce((a, b) => a + b), 1)
  assert.ok(m.softmax([1, 2, 3], 0.3)[2] > m.softmax([1, 2, 3], 2)[2])
})

test('注意力每行和为 1，因果掩码看不到后面', () => {
  const v = [[1, 0], [0, 1], [1, 1]]
  const w = m.attention(v, v)
  w.forEach((row, i) => { near(row.reduce((a, b) => a + b), 1); row.forEach((x, j) => j > i && assert.equal(x, 0)) })
  assert.ok(m.attention(v, v, { causal: false })[0][2] > 0)
})

test('路由取分数最高的 k 个专家', () => {
  const r = m.route([0.1, 2, 0.5, 1.5], 2)
  assert.deepEqual(r.map(x => x.expert), [1, 3])
  near(r[0].weight + r[1].weight, 1)
  assert.equal(m.patchTokens(224, 14), 256)
})

test('时间线、KV 计算量与缓存大小', () => {
  assert.deepEqual(m.timeline({ prompt: 2000, output: 101, prefillRate: 4000, tpot: 20 }), { ttft: 500, total: 2500 })
  assert.deepEqual(m.kvWork(10), { without: 55, cached: 10 })
  assert.equal(m.KV_BYTES_PER_TOKEN, 131072)
  near(m.transferMs(4096, 25), 4096 * 131072 / 25e9 * 1000)
})

test('缓存感知路由命中不少于轮询，且负载差受限', () => {
  const req = ['甲', '乙', '甲', '丙', '甲', '乙', '丙', '甲', '乙', '甲', '丙', '甲']
  const hits = r => r.filter(x => x.hit).length
  const rr = m.routeRequests(req, 3, 'rr'), cache = m.routeRequests(req, 3, 'cache')
  assert.ok(hits(cache) > hits(rr), `${hits(cache)} vs ${hits(rr)}`)
  const load = [0, 1, 2].map(i => cache.filter(x => x.machine === i).length)
  assert.ok(Math.max(...load) - Math.min(...load) <= 3)
})

test('调度器：任何容量下都能完成、块数守恒，小容量才发生暂停', () => {
  for (let blocks = 6; blocks <= 24; blocks++) {
    const frames = m.engineFrames(m.ENGINE_REQUESTS, blocks)
    for (const f of frames) {
      assert.ok(f.free >= 0)
      assert.equal(f.free + f.running.reduce((s, r) => s + r.blocks, 0), blocks)
      for (const r of f.running) assert.ok(r.done <= r.output)
    }
    assert.equal(frames.at(-1).finished.length, 5)
  }
  const paused = n => m.engineFrames(m.ENGINE_REQUESTS, n).some(f => f.events.some(e => e.includes('暂停')))
  assert.ok(paused(9))
  assert.ok(!paused(24))
})

test('连续批处理比整批等待用的轮数少', () => {
  const lengths = [12, 3, 5, 9, 4, 11, 2, 6]
  assert.ok(schedule(lengths, 4, true).ticks < schedule(lengths, 4, false).ticks)
})

test('Roofline：批量小受带宽限制，量化使密度翻倍', () => {
  assert.equal(m.decodeIntensity(1, 2), 1)
  assert.equal(m.decodeIntensity(1, 1), 2)
  assert.equal(m.roofline(200, 2, 1), 2)
  assert.equal(m.roofline(200, 2, 500), 200)
})

test('VAD：默认偏紧会切碎并误收关门声，调好后正好两段', () => {
  const s = m.vadSignal()
  assert.ok(m.segments(m.vad(s, 0.3, 0, 20)).length > 2)
  const flags = m.vad(s, 0.22, 300, 160)
  assert.equal(m.segments(flags).length, 2, JSON.stringify(m.segments(flags)))
  const tight = m.vadErrors(s, m.vad(s, 0.3, 0, 20)), good = m.vadErrors(s, flags)
  assert.ok(good.missed < tight.missed, JSON.stringify({ tight, good }))
  assert.equal(good.other, 0)
  assert.ok(tight.other > 0 && good.tail > tight.tail)
})

test('CTC：重复要靠空白隔开才能保留', () => {
  const B = m.BLANK
  assert.deepEqual(m.ctcCollapse(['好', '好', '好']), ['好'])
  assert.deepEqual(m.ctcCollapse(['好', B, '好']), ['好', '好'])
  assert.deepEqual(m.ctcCollapse([B, '你', '你', B, '好', B]), ['你', '好'])
})

test('残差量化：级数越多误差不会变大；EnCodec 码率', () => {
  for (const target of [{ x: 0.7, y: 0.2 }, { x: -0.4, y: 0.55 }, { x: 0.05, y: -0.6 }]) {
    const steps = m.residualQuantize(target, 6)
    steps.reduce((prev, s) => { assert.ok(s.error <= prev + 1e-12); return s.error }, Math.hypot(target.x, target.y))
    assert.ok(steps.at(-1).error < steps[0].error)
  }
  assert.equal(m.encodecKbps(2), 1.5)
  assert.equal(m.encodecKbps(8), 6)
})

test('打断时延与鉴伪两类错误', () => {
  assert.equal(m.bargeIn({ detect: 200, signal: 50, buffer: 600, flush: false }), 850)
  assert.equal(m.bargeIn({ detect: 200, signal: 50, buffer: 600, flush: true }), 270)
  const g = { mean: 2, sd: 1 }, s = { mean: -1, sd: 1 }
  const eer = m.spoofRates(0.5, g, s)
  near(eer.far, eer.frr)
  near(eer.far, 0.0668072, 1e-5)
  assert.ok(m.spoofRates(1.5, g, s).far < eer.far && m.spoofRates(1.5, g, s).frr > eer.frr)
})

test('多轮对话：三部分之和等于本轮提示词长度', () => {
  const base = { oldPrompt: 4000, reply: 800, question: 100 }
  const plan = o => m.turnPlan({ ...base, bidirectional: false, evicted: false, expired: false, ...o })
  assert.deepEqual(plan({}), { local: 4000, pulled: 0, computed: 900 })
  assert.deepEqual(plan({ bidirectional: true }), { local: 4000, pulled: 800, computed: 100 })
  assert.deepEqual(plan({ bidirectional: true, evicted: true }), { local: 0, pulled: 4800, computed: 100 })
  assert.deepEqual(plan({ bidirectional: true, evicted: true, expired: true }), { local: 0, pulled: 0, computed: 4900 })
})
