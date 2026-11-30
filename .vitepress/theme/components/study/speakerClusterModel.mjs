// 声纹聚类演示的计算：二维示意点 + 平均距离层次聚类。真实系统在上百维向量上用余弦相似度。
export const WINDOWS = [
  ...[[18, 26], [23, 20], [27, 29], [21, 34], [31, 23], [15, 19]].map(([x, y]) => ({ x, y, who: '甲' })),
  ...[[68, 28], [74, 22], [78, 31], [71, 36], [65, 21], [80, 24]].map(([x, y]) => ({ x, y, who: '乙' })),
  ...[[63, 62], [70, 66], [58, 68], [66, 73], [73, 59]].map(([x, y]) => ({ x, y, who: '丙' })),
]
// 两个人同时说话的短窗，向量落在两人中间。
export const OVERLAPS = [[42, 27], [49, 29], [55, 25]].map(([x, y]) => ({ x, y, who: '重叠' }))

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// 每次合并平均距离最近的两类，直到最近距离超过门限。
export function clusterWindows(points, threshold) {
  let groups = points.map((_, i) => [i])
  const gap = (a, b) => {
    let sum = 0
    for (const i of a) for (const j of b) sum += distance(points[i], points[j])
    return sum / (a.length * b.length)
  }
  while (groups.length > 1) {
    let best = null
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      const d = gap(groups[i], groups[j])
      if (!best || d < best.d) best = { i, j, d }
    }
    if (best.d > threshold) break
    groups[best.i] = groups[best.i].concat(groups[best.j])
    groups.splice(best.j, 1)
  }
  const labels = new Array(points.length)
  groups.sort((a, b) => Math.min(...a) - Math.min(...b)).forEach((g, k) => g.forEach(i => { labels[i] = k }))
  return labels
}

// 用真实说话人核对结果，重叠窗不计入。
export function clusterReport(points, labels) {
  const byPerson = new Map(), byCluster = new Map()
  points.forEach((p, i) => {
    if (p.who === '重叠') return
    if (!byPerson.has(p.who)) byPerson.set(p.who, new Set())
    byPerson.get(p.who).add(labels[i])
    if (!byCluster.has(labels[i])) byCluster.set(labels[i], new Set())
    byCluster.get(labels[i]).add(p.who)
  })
  return {
    count: new Set(labels).size,
    split: [...byPerson].filter(([, set]) => set.size > 1).map(([who]) => who),
    mixed: [...byCluster.values()].filter(set => set.size > 1).map(set => [...set]),
  }
}
