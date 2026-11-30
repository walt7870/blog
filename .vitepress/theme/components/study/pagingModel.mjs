// 第 08 篇“分页分配过程”动画的计算部分。请求长度与到达顺序是示意数据；
// 取块规则固定为“编号最小的空闲块”，真实引擎的取块顺序由它自己的空闲队列决定。

export const PAGING_STEPS = [
  { type: 'arrive', id: 'A', tokens: 6 },
  { type: 'arrive', id: 'B', tokens: 3 },
  { type: 'grow', id: 'B', tokens: 2 },
  { type: 'grow', id: 'A', tokens: 3 },
  { type: 'finish', id: 'B' },
  { type: 'arrive', id: 'C', tokens: 7 },
  { type: 'grow', id: 'C', tokens: 2 },
]

/** 逐步执行分配与回收，返回每一步之后的快照（第 0 帧为空缓存）。 */
export function pagingFrames(blockSize, slots = 32, steps = PAGING_STEPS) {
  const owner = Array(Math.floor(slots / blockSize)).fill(null)
  const requests = new Map()
  const snapshot = extra => {
    const live = [...requests].map(([id, r]) => ({ id, tokens: r.tokens, table: [...r.table] }))
    const blocks = owner.map((id, phys) => {
      if (!id) return null
      const r = requests.get(id)
      const logical = r.table.indexOf(phys)
      return { id, logical, filled: Math.min(blockSize, r.tokens - logical * blockSize) }
    })
    const stored = live.reduce((s, r) => s + r.tokens, 0)
    const reserved = blocks.filter(Boolean).length * blockSize
    return { blocks, requests: live, stored, reserved, unused: reserved - stored, taken: [], released: [], lastWrite: null, ...extra }
  }
  const frames = [snapshot({ step: null })]
  for (const step of steps) {
    const taken = [], released = []
    let lastWrite = null
    if (step.type === 'finish') {
      for (const phys of requests.get(step.id).table) { owner[phys] = null; released.push(phys) }
      requests.delete(step.id)
    } else {
      if (step.type === 'arrive') requests.set(step.id, { tokens: 0, table: [] })
      const r = requests.get(step.id)
      for (let n = 0; n < step.tokens; n++) {
        const logical = Math.floor(r.tokens / blockSize), offset = r.tokens % blockSize
        if (logical === r.table.length) {
          const phys = owner.indexOf(null)
          if (phys < 0) throw new Error('没有空闲块')
          owner[phys] = step.id
          r.table.push(phys)
          taken.push(phys)
        }
        lastWrite = { id: step.id, position: r.tokens, logical, offset, phys: r.table[logical], slot: r.table[logical] * blockSize + offset }
        r.tokens++
      }
    }
    frames.push(snapshot({ step, taken, released, lastWrite }))
  }
  return frames
}
