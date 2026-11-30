// 各学习站动画的计算部分。除注明“示意”的输入数据外，画面读数都由这里算出。

export function softmax(scores, temperature = 1) {
  const top = Math.max(...scores)
  const e = scores.map(s => Math.exp((s - top) / temperature))
  const sum = e.reduce((a, b) => a + b, 0)
  return e.map(v => v / sum)
}

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)

/** 缩放点积注意力权重：softmax(q·k / √d)。causal 时看不到后面的位置。 */
export function attention(queries, keys, { causal = true, scale = true } = {}) {
  const div = scale ? Math.sqrt(keys[0].length) : 1
  return queries.map((q, i) => {
    const visible = keys.map((k, j) => (causal && j > i ? -Infinity : dot(q, k) / div))
    return softmax(visible)
  })
}

/** 固定种子的伪随机数。 */
export function rng(seed) {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
}

/** MoE 路由：挑分数最高的 k 个专家，权重在被选中者之间归一化。 */
export function route(scores, k) {
  const chosen = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).slice(0, k).map(x => x[1])
  const w = softmax(chosen.map(i => scores[i]))
  return chosen.map((i, n) => ({ expert: i, weight: w[n] }))
}

export const patchTokens = (side, patch) => (side / patch) ** 2

/** 单请求时间线：首字时间 = 整段提示词处理时间，之后每个输出 token 间隔 tpot。 */
export function timeline({ prompt, output, prefillRate, tpot }) {
  const ttft = prompt / prefillRate * 1000
  return { ttft, total: ttft + (output - 1) * tpot }
}

/** 生成 step 个 token 过程中，累计要计算多少个位置的 K/V。 */
export const kvWork = step => ({ without: step * (step + 1) / 2, cached: step })

/** Llama 3 8B：32 层、8 个 KV 头、每头 128 维、FP16。 */
export const KV_BYTES_PER_TOKEN = 2 * 32 * 8 * 128 * 2

export const transferMs = (tokens, gbPerSecond) => tokens * KV_BYTES_PER_TOKEN / (gbPerSecond * 1e9) * 1000

/**
 * 路由模拟：requests 是各请求的公共前缀编号。
 * 'rr' 轮流分配；'cache' 优先给缓存过该前缀的机器，但它比最空的机器多接超过 maxGap 个请求时改选最空者。
 */
export function routeRequests(requests, machines, strategy, maxGap = 2) {
  const load = Array(machines).fill(0)
  const seen = Array.from({ length: machines }, () => new Set())
  return requests.map((prefix, n) => {
    const idle = load.indexOf(Math.min(...load))
    let m = n % machines
    if (strategy === 'cache') {
      const warm = seen.map((s, i) => i).filter(i => seen[i].has(prefix)).sort((a, b) => load[a] - load[b])[0]
      m = warm !== undefined && load[warm] - load[idle] <= maxGap ? warm : idle
    }
    const hit = seen[m].has(prefix)
    seen[m].add(prefix); load[m]++
    return { prefix, machine: m, hit }
  })
}

export const ENGINE_REQUESTS = [
  { id: 'A', prompt: 7, output: 9 }, { id: 'B', prompt: 10, output: 6 }, { id: 'C', prompt: 5, output: 12 },
  { id: 'D', prompt: 9, output: 5 }, { id: 'E', prompt: 6, output: 8 },
]

/**
 * 分页缓存 + 连续批处理的教学调度器：每轮每个运行中请求增加 1 个 token。
 * 块不够时抢占最晚进入的请求：释放它的块，放回队首，之后连同已生成的 token 重新处理。
 */
export function engineFrames(requests, totalBlocks, blockSize = 4) {
  const need = len => Math.ceil(len / blockSize)
  for (const r of requests) if (need(r.prompt + r.output) > totalBlocks) throw new Error('单个请求超过总缓存')
  const waiting = requests.map(r => ({ ...r, done: 0 }))
  let running = []
  const finished = [], frames = []
  const used = () => running.reduce((s, r) => s + need(r.len), 0)
  const snap = events => frames.push({
    running: running.map(r => ({ id: r.id, len: r.len, done: r.done, output: r.output, blocks: need(r.len) })),
    waiting: waiting.map(r => r.id), finished: [...finished], free: totalBlocks - used(), events,
  })
  snap([])
  while (waiting.length || running.length) {
    const events = []
    // 先让运行中的请求各生成一个 token。
    for (let i = 0; i < running.length; i++) {
      const r = running[i]
      while (running.includes(r) && used() - need(r.len) + need(r.len + 1) > totalBlocks) {
        const victim = running.pop()
        waiting.unshift({ id: victim.id, prompt: victim.prompt, output: victim.output, done: victim.done })
        events.push(`缓存不够，${victim.id} 被暂停并释放缓存块`)
      }
      if (running.includes(r)) { r.len++; r.done++ }
    }
    for (const r of running.filter(r => r.done >= r.output)) { finished.push(r.id); events.push(`${r.id} 完成，缓存块归还`) }
    running = running.filter(r => r.done < r.output)
    // 再用空出来的块接纳排队请求（多留 1 个 token 的余量）。
    while (waiting.length && used() + need(waiting[0].prompt + waiting[0].done + 1) <= totalBlocks) {
      const r = waiting.shift()
      running.push({ ...r, len: r.prompt + r.done })
      events.push(`${r.id} 进入运行`)
    }
    snap(events)
    if (frames.length > 500) throw new Error('调度未收敛')
  }
  return frames
}

/** 稠密 decode 的计算密度（次运算/字节）：每个权重读一次，为批内每条序列做一次乘加。 */
export const decodeIntensity = (batch, bytesPerWeight) => 2 * batch / bytesPerWeight
export const roofline = (peakTflops, bandwidthTB, intensity) => Math.min(peakTflops, bandwidthTB * intensity)

export const VAD_FRAME_MS = 20
/** 合成的逐帧能量（0..1）与真值：两段话（第一段中间有短停顿）和一声关门。 */
export function vadSignal() {
  const rand = rng(11)
  return Array.from({ length: 300 }, (_, i) => {
    const speech = (i >= 40 && i < 90) || (i >= 102 && i < 135) || (i >= 205 && i < 260)
    const slam = i >= 170 && i < 175
    const soft = i >= 252 && i < 260 // 句尾轻声
    const energy = slam ? 0.85 + rand() * 0.1 : speech ? (soft ? 0.24 + rand() * 0.06 : 0.45 + rand() * 0.35) : 0.08 + rand() * 0.12
    return { energy, speech }
  })
}

/** 能量门限 VAD：连续超过门限满 minMs 才判定开始，并回补这段开头；低于门限超过 hangMs 才结束。 */
export function vad(frames, threshold, hangMs, minMs) {
  const out = frames.map(() => false)
  let on = false, above = 0, below = 0
  frames.forEach((f, i) => {
    const loud = f.energy > threshold
    above = loud ? above + 1 : 0
    below = loud ? 0 : below + 1
    if (!on && loud && above * VAD_FRAME_MS >= minMs) { on = true; out.fill(true, i - above + 1, i) }
    else if (on && below * VAD_FRAME_MS > hangMs) on = false
    out[i] = on
  })
  return out
}

/** 误差分三类（毫秒）：漏掉语音；紧跟语音的句尾与停顿多收；其他声音误收。 */
export function vadErrors(frames, flags) {
  let missed = 0, tail = 0, other = 0, afterSpeech = false
  frames.forEach((f, i) => {
    afterSpeech = f.speech || (afterSpeech && flags[i])
    if (f.speech && !flags[i]) missed++
    else if (!f.speech && flags[i]) afterSpeech ? tail++ : other++
  })
  return { missed: missed * VAD_FRAME_MS, tail: tail * VAD_FRAME_MS, other: other * VAD_FRAME_MS }
}

export function segments(flags) {
  const out = []
  flags.forEach((v, i) => { if (v && !flags[i - 1]) out.push([i, i + 1]); else if (v) out[out.length - 1][1] = i + 1 })
  return out
}

export const BLANK = '∅'
/** CTC 折叠：先合并相邻重复，再删除空白。 */
export const ctcMerge = path => path.filter((s, i) => s !== path[i - 1])
export const ctcCollapse = path => ctcMerge(path).filter(s => s !== BLANK)

/** 每级码本：一个零向量加 7 个方向，半径逐级缩小。 */
export function codebook(stage) {
  const r = 0.62 / 2.2 ** stage
  return [{ x: 0, y: 0 }, ...Array.from({ length: 7 }, (_, i) => {
    const a = i / 7 * Math.PI * 2 + stage * 0.45
    return { x: r * Math.cos(a), y: r * Math.sin(a) }
  })]
}

/** 残差向量量化：每一级只描述前面各级还没表达的差值。 */
export function residualQuantize(target, stages) {
  const sum = { x: 0, y: 0 }
  return Array.from({ length: stages }, (_, s) => {
    const rx = target.x - sum.x, ry = target.y - sum.y
    let index = 0, best = Infinity
    codebook(s).forEach((c, i) => { const d = Math.hypot(rx - c.x, ry - c.y); if (d < best) { best = d; index = i } })
    const c = codebook(s)[index]
    const from = { ...sum }
    sum.x += c.x; sum.y += c.y
    return { index, from, to: { ...sum }, error: Math.hypot(target.x - sum.x, target.y - sum.y) }
  })
}

/** EnCodec 24 kHz：每秒 75 帧，每个码本 1024 项（10 bit）。 */
export const encodecKbps = codebooks => 75 * 10 * codebooks / 1000

/** 打断后用户还要听多久：检测 + 指令传递 +（清缓冲耗时，或把缓冲播完）。 */
export function bargeIn({ detect, signal, buffer, flush, flushCost = 20 }) {
  return detect + signal + (flush ? Math.min(flushCost, buffer) : buffer)
}

function erf(x) {
  // Abramowitz–Stegun 7.1.26，误差小于 1.5e-7。
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return Math.sign(x) * y
}
export const normalCdf = (x, mean, sd) => 0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)))
/** 分数 ≥ 门限判为真人。far：伪造被放行；frr：真人被拒绝。 */
export function spoofRates(threshold, genuine, spoof) {
  return { far: 1 - normalCdf(threshold, spoof.mean, spoof.sd), frr: normalCdf(threshold, genuine.mean, genuine.sd) }
}

/**
 * 多轮对话里，新一轮开始时 Prefill 端要处理的 token 从哪里来。
 * oldPrompt：上一轮提示词；reply：上一轮回答；question：本轮新问题。
 */
export function turnPlan({ oldPrompt, reply, question, bidirectional, evicted, expired }) {
  const local = evicted ? 0 : oldPrompt
  const history = oldPrompt + reply
  // Decode 端保留的缓存超过保留时间后不能再拉取。
  const pulled = bidirectional && !expired ? history - local : 0
  return { local, pulled, computed: history + question - local - pulled }
}
