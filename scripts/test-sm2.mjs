// SM-2 间隔复习算法单元测试（P1-1）：node scripts/test-sm2.mjs
import assert from 'node:assert/strict'
import { review, isDue, RATINGS } from '../docs/.vitepress/theme/sm2.js'

const T0 = new Date('2026-01-01T00:00:00Z').getTime()
let pass = 0
function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}

console.log('SM-2 间隔复习测试：')

test('四档反馈均合法', () => assert.deepEqual(RATINGS, ['again', 'hard', 'good', 'easy']))

test('非法反馈被拒绝', () => assert.throws(() => review({}, 'invalid', T0)))

test('首次 good 间隔为 3 天', () => {
  const r = review({}, 'good', T0)
  assert.equal(r.interval, 3)
  assert.equal(r.repetitions, 1)
  assert.equal(r.nextReviewAt, '2026-01-04T00:00:00.000Z')
})

test('首次 easy 间隔长于 good', () => {
  assert.ok(review({}, 'easy', T0).interval > review({}, 'good', T0).interval)
})

test('again 重置重复次数并把间隔设为 1 天', () => {
  const r = review({ repetitions: 5, interval: 30, ease: 2.5, lapses: 0 }, 'again', T0)
  assert.equal(r.repetitions, 0)
  assert.equal(r.interval, 1)
  assert.equal(r.lapses, 1)
  assert.ok(r.ease < 2.5)
})

test('ease 有下限 1.3（多次 again 不会无限下降）', () => {
  let card = { ease: 1.4 }
  for (let i = 0; i < 10; i++) card = review(card, 'again', T0)
  assert.ok(card.ease >= 1.3)
})

test('间隔随成功复习递增', () => {
  let card = {}, prev = 0
  for (const g of ['good', 'good', 'good', 'good']) {
    card = review(card, g, T0)
    assert.ok(card.interval >= prev)
    prev = card.interval
  }
  assert.ok(prev >= 6)
})

test('间隔上限 365 天', () => {
  const card = review({ repetitions: 20, interval: 400, ease: 2.5 }, 'easy', T0)
  assert.ok(card.interval <= 365)
})

test('连续正确且间隔≥21天标记掌握', () => {
  const card = review({ repetitions: 5, interval: 25, ease: 2.5 }, 'good', T0)
  assert.equal(card.mastered, true)
})

test('again 永不标记掌握', () => {
  const card = review({ repetitions: 10, interval: 100, ease: 2.5 }, 'again', T0)
  assert.equal(card.mastered, false)
})

test('reviewHistory 时间字段为 ISO 8601', () => {
  const r = review({}, 'good', T0)
  assert.match(r.lastReviewedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.match(r.nextReviewAt, /^\d{4}-\d{2}-\d{2}T/)
})

test('isDue：无 nextReviewAt 视为到期', () => assert.equal(isDue({}, T0), true))

test('isDue：未到期返回 false', () => {
  assert.equal(isDue({ nextReviewAt: '2026-01-10T00:00:00.000Z' }, T0), false)
})

test('isDue：已到期返回 true', () => {
  assert.equal(isDue({ nextReviewAt: '2025-12-31T00:00:00.000Z' }, T0), true)
})

test('逾期边界：恰好等于 now 视为到期', () => {
  assert.equal(isDue({ nextReviewAt: new Date(T0).toISOString() }, T0), true)
})

console.log(`\n通过 ${pass} 项测试`)
