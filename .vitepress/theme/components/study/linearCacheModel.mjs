// 单个请求的缓存估算，口径与 13-linear-hybrid 正文的表一致：
// kvKiB 为注意力层每个 token 的 KV（KiB），stateMiB 为线性层固定状态与卷积缓存（MiB）。
export const CACHE_MODELS = [
  { name: 'Llama-3.1-8B（全注意力）', kvKiB: 128, stateMiB: 0 },
  { name: 'Qwen3.5-35B-A3B', kvKiB: 20, stateMiB: 61.875 },
  { name: 'Qwen3-Next-80B-A3B', kvKiB: 24, stateMiB: 74.25 },
  { name: 'Jamba v0.1', kvKiB: 16, stateMiB: 15.8 },
  { name: 'Nemotron-Nano-9B-v2', kvKiB: 16, stateMiB: 137.5 },
  { name: 'Kimi Linear 48B-A3B', kvKiB: 7.875, stateMiB: 41.9 },
]

export function cacheMiB(model, tokens) {
  const kv = model.kvKiB * tokens / 1024
  return { kv, state: model.stateMiB, total: kv + model.stateMiB }
}

/** 随长度增长的 KV 追平固定状态时的 token 数。 */
export const breakEvenTokens = model => model.stateMiB * 1024 / model.kvKiB

export const formatSize = mib => mib < 1024 ? `${mib.toFixed(0)} MiB` : `${(mib / 1024).toFixed(2)} GiB`
