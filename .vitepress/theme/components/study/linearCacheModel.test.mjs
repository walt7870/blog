import test from 'node:test'
import assert from 'node:assert/strict'
import { CACHE_MODELS, cacheMiB, breakEvenTokens, formatSize } from './linearCacheModel.mjs'

const by = name => CACHE_MODELS.find(m => m.name.startsWith(name))
const at = (name, k) => formatSize(cacheMiB(by(name), k * 1024).total)

test('128K 与 256K 的结果与正文表格一致', () => {
  assert.equal(at('Llama', 128), '16.00 GiB')
  assert.equal(at('Qwen3.5-35B', 128), '2.56 GiB')
  assert.equal(at('Qwen3-Next', 128), '3.07 GiB')
  assert.equal(at('Jamba', 128), '2.02 GiB')
  assert.equal(at('Nemotron', 128), '2.13 GiB')
  assert.equal(at('Kimi', 128), '1.03 GiB')
  assert.equal(at('Jamba', 256), '4.02 GiB')
  assert.equal(at('Kimi', 256), '2.01 GiB')
})

test('KV 与长度成正比，固定状态不变', () => {
  for (const m of CACHE_MODELS) {
    assert.equal(cacheMiB(m, 20000).kv, cacheMiB(m, 10000).kv * 2)
    assert.equal(cacheMiB(m, 20000).state, cacheMiB(m, 10000).state)
  }
})

test('短上下文时固定状态占大头', () => {
  assert.ok(cacheMiB(by('Nemotron'), 1024).total > cacheMiB(by('Llama'), 1024).total)
  assert.equal(breakEvenTokens(by('Qwen3.5-35B')), 3168)
  assert.equal(breakEvenTokens(by('Nemotron')), 8800)
})
