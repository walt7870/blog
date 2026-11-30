// 傅里叶教学图的计算部分：画面上的曲线和读数都从这里算出来。
const TAU = Math.PI * 2

/** 把一段信号按 freq 圈/秒缠到圆上。times 单位为秒。 */
export function wind(signal, times, freq) {
  return signal.map((v, i) => ({ x: v * Math.cos(TAU * freq * times[i]), y: -v * Math.sin(TAU * freq * times[i]) }))
}

/** 缠绕后所有点的重心，也就是归一化的傅里叶系数。 */
export function centroid(points) {
  let x = 0, y = 0
  for (const p of points) { x += p.x; y += p.y }
  return { x: x / points.length, y: y / points.length, r: Math.hypot(x, y) / points.length }
}

/** 实信号的单边幅度谱（0..maxBin），正弦波读数等于它的振幅。 */
export function amplitudes(signal, maxBin = signal.length / 2) {
  const N = signal.length
  return Array.from({ length: maxBin + 1 }, (_, k) => {
    let re = 0, im = 0
    for (let n = 0; n < N; n++) { re += signal[n] * Math.cos(TAU * k * n / N); im -= signal[n] * Math.sin(TAU * k * n / N) }
    return Math.hypot(re, im) / N * (k === 0 || k === N / 2 ? 1 : 2)
  })
}

/** 只保留 0..cutoff 号频率再变回波形（理想低通，仅用于演示）。 */
export function lowpass(signal, cutoff) {
  const N = signal.length
  const out = new Array(N).fill(0)
  for (let k = 0; k <= Math.min(cutoff, N / 2); k++) {
    let re = 0, im = 0
    for (let n = 0; n < N; n++) { re += signal[n] * Math.cos(TAU * k * n / N); im -= signal[n] * Math.sin(TAU * k * n / N) }
    const scale = (k === 0 || k === N / 2 ? 1 : 2) / N
    for (let n = 0; n < N; n++) out[n] += scale * (re * Math.cos(TAU * k * n / N) - im * Math.sin(TAU * k * n / N))
  }
  return out
}

/** 固定种子的伪随机噪声，刷新页面后图形不变。 */
export function noise(length, level, seed = 7) {
  let s = seed
  return Array.from({ length }, () => { s = (s * 1103515245 + 12345) % 2147483648; return (s / 2147483648 * 2 - 1) * level })
}

/** 圆圈叠加用的谐波：方波只有奇数次，锯齿波正负交替。 */
export function harmonics(shape, count) {
  return Array.from({ length: count }, (_, i) => {
    if (shape === 'square') { const k = 2 * i + 1; return { k, a: 4 / (Math.PI * k) } }
    const k = i + 1
    return { k, a: (k % 2 ? 1 : -1) * 2 / (Math.PI * k) }
  })
}

export const SPEC_RATE = 2000

/** 时频图用的合成声音：稳定音、滑音、两个相近的音，外加一声“咔嗒”。 */
export function demoSound() {
  const N = SPEC_RATE * 12 / 10
  let phase = 0
  return Array.from({ length: N }, (_, n) => {
    const t = n / SPEC_RATE
    if (t < 0.4) return 0.8 * Math.sin(TAU * 200 * t)
    if (t < 0.7) { const f = 200 + (t - 0.4) / 0.3 * 500; phase += TAU * f / SPEC_RATE; return 0.8 * Math.sin(phase) }
    const pair = 0.45 * Math.sin(TAU * 300 * t) + 0.45 * Math.sin(TAU * 340 * t)
    return pair + (n >= 1.0 * SPEC_RATE && n < 1.0 * SPEC_RATE + 6 ? 6 : 0)
  })
}

/** 以 center 为中心取 size 个样本，加 Hann 窗后求各频率强度（超出两端按 0 处理）。 */
export function frameSpectrum(signal, center, size) {
  const frame = Array.from({ length: size }, (_, i) => {
    const n = center - size / 2 + i
    return (n >= 0 && n < signal.length ? signal[n] : 0) * (0.5 - 0.5 * Math.cos(TAU * i / size))
  })
  return amplitudes(frame, size / 2).map(v => v * 2) // Hann 窗平均增益 0.5
}
