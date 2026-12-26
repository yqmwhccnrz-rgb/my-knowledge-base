import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8')
const bank = new Map(JSON.parse(read('public/data/questions.json')).map(q => [q.id, q]))
function check(id, value, digits) {
  const q = bank.get(id)
  assert.equal(parseFloat(q.options[q.answer]), Number(value.toFixed(digits)), id)
}
// 逐笔移动到比较时点，避免照抄笔记里的封闭公式。
function sum(n, cash) {
  return Array.from({ length: n }, (_, i) => cash(i + 1)).reduce((a, b) => a + b, 0)
}
check('int047', sum(10, t => 20000 * 1.06 ** (5.25 - t)), 0)
check('int048', sum(10, t => 20000 * 1.05 ** (15 - t)), 0)
check('int050', 500000 / sum(60, t => 1.06 ** (-t / 12)), 2)
check('int051', sum(60, t => 1000 * 1.05 ** (5 - t / 12)), 2)
const due = sum(60, t => 1000 * 1.05 ** (5 - (t - 1) / 12))
assert.equal(due.toFixed(2), '68090.02')
for (const m of [1, 2, 4, 12, 365]) {
  const annual = sum(5, t => 1.05 ** (1 - t))
  const frequent = sum(5 * m, t => 1.05 ** ((1 - t) / m) / m)
  const ratio = (1 - 1 / 1.05) / (m * (1 - 1.05 ** (-1 / m)))
  assert.ok(Math.abs(frequent - ratio * annual) < 1e-10)
}
const pages = '123412512345'
for (const capacity of [3, 4]) {
  const queue = []
  const hits = []
  for (const [i, p] of [...pages].entries()) {
    if (queue.includes(p)) { hits.push(i + 1); continue }
    if (queue.length === capacity) queue.shift()
    queue.push(p)
  }
  assert.deepEqual(hits, capacity === 3 ? [8, 9, 12] : [5, 6])
}
console.log('利息理论逐笔复算及 FIFO 命中序列通过')
