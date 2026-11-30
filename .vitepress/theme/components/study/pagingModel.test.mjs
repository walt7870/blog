import test from 'node:test'
import assert from 'node:assert/strict'
import { pagingFrames, PAGING_STEPS } from './pagingModel.mjs'

test('块大小 4：按需取块，增长后的块表可以不连续', () => {
  const frames = pagingFrames(4)
  const table = (i, id) => frames[i].requests.find(r => r.id === id).table
  assert.deepEqual(table(1, 'A'), [0, 1])
  assert.deepEqual(table(2, 'B'), [2])
  assert.deepEqual(table(3, 'B'), [2, 3])
  assert.deepEqual(table(4, 'A'), [0, 1, 4])
  assert.deepEqual(frames[5].released, [2, 3])
  assert.deepEqual(table(7, 'C'), [2, 3, 5])
  assert.deepEqual(frames[4].lastWrite, { id: 'A', position: 8, logical: 2, offset: 0, phys: 4, slot: 16 })
})

test('每一步：归属与块表一致，每个请求的空位不到一个块', () => {
  for (const size of [2, 4, 8]) {
    const frames = pagingFrames(size)
    assert.equal(frames.length, PAGING_STEPS.length + 1)
    for (const f of frames) {
      const used = f.requests.flatMap(r => r.table)
      assert.equal(new Set(used).size, used.length)
      assert.equal(f.blocks.filter(Boolean).length, used.length)
      for (const r of f.requests) {
        assert.equal(r.table.length, Math.ceil(r.tokens / size))
        assert.ok(r.table.length * size - r.tokens < size)
        r.table.forEach((phys, logical) => assert.deepEqual([f.blocks[phys].id, f.blocks[phys].logical], [r.id, logical]))
      }
      assert.equal(f.unused, f.reserved - f.stored)
    }
  }
})

test('缓存太小时直接报错，而不是覆盖别人的块', () => {
  assert.throws(() => pagingFrames(4, 8), /没有空闲块/)
})
