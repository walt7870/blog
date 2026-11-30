import test from 'node:test'
import assert from 'node:assert/strict'
import { wind, centroid, amplitudes, lowpass, harmonics, demoSound, frameSpectrum, SPEC_RATE } from './fourierModel.mjs'

const N = 256
const times = Array.from({ length: N }, (_, n) => n / N)
const sig = times.map(t => Math.cos(2 * Math.PI * 3 * t) + 0.6 * Math.cos(2 * Math.PI * 7 * t))
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`)

test('重心在信号含有的频率处偏出，大小为振幅的一半', () => {
  near(centroid(wind(sig, times, 3)).r, 0.5)
  near(centroid(wind(sig, times, 7)).r, 0.3)
  near(centroid(wind(sig, times, 5)).r, 0)
})

test('幅度谱读出各分量振幅', () => {
  const a = amplitudes(sig, 12)
  a.forEach((v, k) => near(v, k === 3 ? 1 : k === 7 ? 0.6 : 0))
})

test('低通保留低频、去掉高频', () => {
  lowpass(sig, 5).forEach((v, n) => near(v, Math.cos(2 * Math.PI * 3 * times[n])))
})

test('正文中的 8 点算例：X[1] = 4，振幅为 1', () => {
  const x = Array.from({ length: 8 }, (_, n) => Math.cos(2 * Math.PI * n / 8))
  near(amplitudes(x)[1], 1)
})

test('谐波越多越接近方波', () => {
  const err = count => {
    let sum = 0
    for (let i = 1; i < 400; i++) {
      const x = i / 400 * 2 * Math.PI
      const y = harmonics('square', count).reduce((s, h) => s + h.a * Math.sin(h.k * x), 0)
      sum += (y - Math.sign(Math.sin(x))) ** 2
    }
    return sum
  }
  assert.ok(err(8) < err(3) && err(3) < err(1))
})

test('长窗在 300 与 340 Hz 之间留出空隙，短窗糊成一片', () => {
  const sound = demoSound()
  // 返回两个音正中间 320 Hz 附近相对两侧最强值的强度。
  const middle = (size, t) => {
    const s = frameSpectrum(sound, Math.round(t * SPEC_RATE), size)
    const at = hz => s[Math.round(hz * size / SPEC_RATE)]
    return at(320) / Math.max(at(300), at(340))
  }
  for (const t of [0.82, 0.84, 0.85, 0.86, 0.9]) {
    assert.ok(middle(512, t) < 0.05, `长窗 ${t}: ${middle(512, t)}`)
    assert.ok(middle(64, t) > 0.4, `短窗 ${t}: ${middle(64, t)}`)
  }
})

test('短窗里“咔嗒”在时间上更集中', () => {
  const sound = demoSound()
  const spread = size => {
    let n = 0
    for (let c = Math.round(0.8 * SPEC_RATE); c < 1.2 * SPEC_RATE; c += 8) if (frameSpectrum(sound, c, size)[Math.round(800 * size / SPEC_RATE)] > 0.015) n++
    return n * 8 / SPEC_RATE
  }
  assert.ok(spread(64) < 0.05, String(spread(64)))
  assert.ok(spread(512) > 0.1, String(spread(512)))
})
