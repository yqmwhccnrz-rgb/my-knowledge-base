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

// 用执行顺序复算周转时间，不从表中抄取各项结果。
const jobs = { A:[0,3], B:[2,6], C:[4,4], D:[6,5], E:[8,2] }
for (const [order, mean, weighted] of [['ABCDE','8.60','2.56'],['ABECD','7.60','1.84'],['ABCED','8.00','2.14']]) {
  let end = 0, total = 0, scaled = 0
  for (const key of order) {
    const [arrival, duration] = jobs[key]
    end = Math.max(arrival, end) + duration
    total += end - arrival
    scaled += (end - arrival) / duration
  }
  assert.equal((total / order.length).toFixed(2), mean)
  assert.equal((scaled / order.length).toFixed(2), weighted)
  assert.ok(read('notes/os.md').includes(mean) && read('notes/os.md').includes(weighted))
}
const npv = -147.5 + sum(5, t => (29.5 + (t === 5 ? 20 : 0)) / 1.1 ** t)
assert.ok(read('notes/finmgr.md').includes(npv.toFixed(2) + '$ 万元'))
for (const [id, result, digits] of [
  ['os123', .9*120 + .1*220, 0], ['os125', 30000/7200, 2],
  ['os127', 1/(.2+.8/8), 2], ['econ120', .5/(1-.6), 2],
  ['econ121', 1/(1+Math.exp(-1)), 4], ['dm122', Math.sqrt(29.2/4), 4],
  ['mlt125', .5+.1*(1+.9*.8-.5), 3], ['mlt126', .5*Math.log(.7/.3), 4],
  ['mlt173', -2*Math.log(2), 4], ['mlt176', 1/(1-.45*.9), 4],
  ['mlt177', 2*Math.sqrt(.729)+.5*Math.sqrt(1-.729), 4]
]) assert.equal(Number(bank.get(id).answer),Number(result.toFixed(digits)),id)
console.log('调度、更新决策与数值填空复算通过')

// 利息力平移时直接对各笔现金流折现，复核闭式表达式与压力测试表。
const interest = read('notes/interest.md')
const liability = 1000 / 1.06 ** 3
assert.ok(interest.includes(String.raw`839.6193e^{-3h}\left[\cosh(h)-1\right]`))
for (const h of [-.01, .01]) {
  const asset = liability * (Math.exp(-2*h) + Math.exp(-4*h)) / 2
  const debt = liability * Math.exp(-3*h)
  assert.ok(Math.abs(asset - debt - debt * (Math.cosh(h) - 1)) < 1e-10)
  assert.ok(interest.includes([asset, debt, asset - debt].map((v,i) => (i === 2 ? '+' : '') + v.toFixed(4)).join(' | ')))
}
