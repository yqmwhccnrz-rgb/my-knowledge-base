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
// 连续两组等额付款相差 n 期。以 n=5、每组折现一半，分别求各组的现值。
const discountYear = .5 ** (1/5)
const pvGroup = start => sum(5, t => discountYear ** (start + t))
const pvTail = discountYear ** 16 / (1 - discountYear)
assert.ok(Math.abs(pvGroup(10) - pvTail) < 1e-12)
check('int038', pvGroup(5) / pvTail, 0)
const periods = Math.log1p(200000 / 5000 * .06 / 1.06) / Math.log1p(.06)
check('int057', periods, 2)
assert.match(bank.get('int057').explanation, /200000\s*÷\s*5000\s*=\s*40\b/)
assert.ok(bank.get('int057').explanation.includes(periods.toFixed(4)))
const income = i => sum(40,t=>10000 * (1+i)**(40-t)) / sum(15,t=>(1+i)**-t)
check('int043', income(.1)-income(.08), 0)
const withdrawals = -Math.log1p(-.045*200000/10000) / Math.log1p(.045)
assert.ok(bank.get('int058').explanation.includes(withdrawals.toFixed(2)))
check('int059', 3067 / 1.045**(114/365), 0)
const loanRate = bank.get('int060')
const quoted = parseFloat(loanRate.options[loanRate.answer])/100
const loanPV = i => sum(4, t => 25000 / (1+i)**t)
assert.ok(loanPV(quoted-.00005) >= 80000 && loanPV(quoted+.00005) <= 80000)
const savings = 2000 * (1.06 * 1.05**2 + 1.05**2 + 1.05 + 1)
assert.ok(bank.get('int174').answer.includes(savings.toFixed(2)))
check('int164', 100000 * (1.08 ** -10), 2)
assert.deepEqual(bank.get('tax477').answer, [1, 2, 3])
assert.match(read('notes/tax.md'), /不动产产权发生转移.*不动产所在地/)
assert.equal(bank.get('p16').options[bank.get('p16').answer], 'False')
assert.match(bank.get('p16').explanation, /np.nan != np.nan.*True/)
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
const replacement = read('notes/finmgr.md').split('固定资产更新的增量现金流**')[1].split('</details>')[0]
const initial = -200 + 50 - (50 - 40) * .25
const extraDepreciation = (200 - 20) / 5 - 40 / 5
const operating = 30 - (30 - extraDepreciation) * .25
const npv = initial + sum(5, t => (operating + (t === 5 ? 20 : 0)) / 1.1 ** t)
assert.ok(replacement.includes('=' + initial + '$ 万元'))
assert.ok(replacement.includes(operating + ' 万元'))
assert.ok(replacement.includes('\\approx ' + npv.toFixed(2) + '$ 万元'))
// 同样把 d 取到两位，概率表的精度仍能影响答案的最后一分。
const option = read('notes/securities.md').split('**Black-Scholes 模型**')[1].split('</details>')[0]
for (const [n1, n2] of [[.6368, .4721], [.63683, .47210]]) {
  const price = 25 * (n1 - Math.exp(-.06) * n2)
  assert.ok(option.includes(price.toFixed(4) + ' 元，约 ' + price.toFixed(2) + ' 元'))
}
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

// 用逐期现金流同时校验题库与对应例题，题库选项顺序可变。
function checkExample(id, example, value) {
  check(id, value, 2)
  const body = interest.split('**例 ' + example + '**')[1]?.split('</details>')[0]
  assert.ok(body?.replaceAll('\\,', '').includes(value.toFixed(2)), id + ' 笔记与计算结果不符')
}
checkExample('int068', 20, sum(16, t => (280 + 20 * t) * 1.05 ** (16 - t)))
checkExample('int074', 22, sum(10, t => 1000 * 1.05 ** (t - 1) / 1.113 ** t))
checkExample('int078', 24, sum(120, t => (1900 + 100 * Math.ceil(t / 12)) / 1.05 ** (t / 12)))
// 用小时间段的中点折现，独立核对连续变化的付款率。
checkExample('int084', 26, sum(10000, k => {
  const t = (k - .5) / 1000
  return (9 * t + 6) * Math.exp(-.09 * t) / 1000
}))
checkExample('int117', 37, sum(5, t => (22000 - 2000 * t) / 1.06 ** t))
const payments = [8000, 7000, 6000, 5000]
const fund = interest.split('**例 39**')[1].split('</details>')[0].replaceAll('\\,', '')
const present = payments.reduceRight((pv, amount) => (pv + amount) / 1.06, 0)
const accumulated = payments.reduce((fv, amount) => fv * 1.06 + amount, 0)
const principal = accumulated / (1 + .08 * sum(4, t => 1.06 ** (4 - t)))
for (const amount of [present, principal]) assert.ok(fund.includes(amount.toFixed(2)))
const discount = (n, rate) => sum(n, t => (1 + rate) ** (-t / 12))
const paid = Number((100000 / discount(300, .08)).toFixed(2))
let balance = 100000
for (let month = 1; month <= 120; month++) balance = balance * 1.08 ** (1/12) - paid
checkExample('int111', 34, balance / discount(180, .10) - paid)
const convexity = sum(10, t => t * (t + 1) / 1.05 ** (t + 2)) / sum(10, t => 1.05 ** -t)
checkExample('int147', 49, convexity)
check('int120', 1000000 / discount(240, .08) * discount(90, .08) * 1.08 ** (1/36), 2)
check('int129', sum(5, k => sum(k + 5, t => 10 / 1.06 ** t) + 205 / 1.06 ** (k + 5)), 2)
check('int154', 100 * (14.64 - 10) / (14.64 - 7.67), 1)
check('int167', sum(15, t => Math.max(160, 320 - 20 * t) / 1.05 ** t), 2)
check('int168', 100 * (1.5 * 67 / 65 - 1 - 27 / (50 + 15 * 2/3 - 25 / 3)), 2)
check('int169', 604 + (604 - 593.75) ** 2 / (2 * 593.75 - 604 - 582.45), 0)

const ds = read('notes/datastructure.md').replaceAll(' ', '')
for (const item of bank.values()) {
  assert.doesNotMatch(item.question, /^(?:承|接|根据|沿用|在)?上(?:一)?题/, item.id + ' 随机抽题缺少条件')
  if (item.note !== 'DataStructure') continue
  assert.ok(ds.includes('##' + item.topic.replaceAll(' ', '') + '\n'), item.id + ' 章节不匹配')
  if (item.type === 'choice') {
    assert.equal(new Set(item.options).size, item.options.length, item.id + ' 选项重复')
    assert.ok(item.options.every(s => !/^[，、()+]$/.test(s)), item.id + ' 选项疑似被拆分')
  }
}
for (const [id, answer, reason] of [
  ['ds23', '调用栈中的活动记录', '后进先出'],
  ['ds50', 'n+1', '2n'],
  ['ds74', 'm−1，m', 'k+1'],
  ['ds81', 'Θ(n log n)', '每层'],
  ['ds82', 'Θ(log n)', '减半']
]) {
  const item = bank.get(id)
  assert.equal(item.options[item.answer], answer, id)
  assert.ok(item.explanation.includes(reason), id + ' 解析与题意不符')
}
for (const note of ['Matlab', 'Interest', 'COA', 'DataMining', 'Econometrics', 'Java', 'MLTheory', 'Math', 'Network', 'OS', 'Micro', 'Database']) {
  const items = [...bank.values()].filter(t => t.note === note && t.type === 'choice')
  const counts = [0,1,2,3].map(i => items.filter(t => t.answer === i).length)
  assert.ok(counts.every(n => n > 0 && n < items.length / 2), note + ' 单选答案分布异常')
  const consecutive = items.slice(1).filter((q, i) => q.answer === (items[i].answer + 1) % 4).length
  assert.ok(consecutive < (items.length - 1) * .6, note + ' 单选答案不可呈 ABCD 循环')
}
const dsJudges = [...bank.values()].filter(q => q.note === 'DataStructure' && q.type === 'judge')
assert.ok(dsJudges.filter(q => q.options[q.answer] === '正确').length >= 6)
assert.ok(dsJudges.filter(q => q.options[q.answer] === '错误').length >= 6)
console.log('笔记例题复算、单题条件、数据结构章节及答案分布检查通过')

// 独立复算笔记中的例子，保留精度至最后一步。
const discounted = [100,120,140].reduceRight((pv, cash) => (pv + cash) / 1.1, 0)
assert.ok(read('notes/finmgr.md').includes('**' + discounted.toFixed(2) + ' 万元**'))
assert.ok(read('notes/interest.md').includes((110 / 1.1 + 110 / 1.1 ** 2).toFixed(2)))
assert.ok(read('notes/securities.md').includes(((105 / 98 - 1) * 100).toFixed(2)))
assert.ok(read('notes/coa.md').includes((1.5 + 1.35 * .08 * (10 + .25 * 120)).toFixed(2)))
const traversal = read('notes/datastructure.md')
assert.ok(traversal.includes('邻接表共记录 ' + 2 * (100 - 1) + ' 个邻接项'))
assert.ok(read('notes/math.md').includes(String.raw`\tan x-\sin x=x^3/2+o(x^3)`))
console.log('折现、年金、债券、缓存、图遍历与泰勒余项检查通过')

// 计量经济学手算和数据挖掘代码使用同一组观测值。
const x = [1, 2, 3, 4, 5], y = [2, 4, 5, 7, 9]
const mean = a => a.reduce((s, v) => s + v) / a.length
const dx = x.map(v => v - mean(x))
const slope = mean(dx.map((v, i) => v * y[i])) / mean(dx.map(v => v ** 2))
const intercept = mean(y) - slope * mean(x)
const residuals = y.map((v, i) => v - intercept - slope * x[i])
const r2 = 1 - mean(residuals.map(v => v ** 2)) / mean(y.map(v => (v - mean(y)) ** 2))
const econometrics = read('notes/econometrics.md')
const mining = read('notes/datamining.md')
for (const [name, values] of [['x', x], ['y', y]]) {
  assert.ok(econometrics.includes(name + '=(' + values.join(',') + ')'))
  assert.ok(mining.includes(name + ' = np.array([' + values.join(', ') + '], dtype=float)'))
}
assert.ok(econometrics.includes('y=' + intercept.toFixed(1) + '+' + slope.toFixed(1) + 'x'))
assert.ok(econometrics.includes('7-7.1=' + residuals[3].toFixed(1)))
const ols = econometrics.split('### 综 1 · 一元 OLS')[1].split('</details>')[0]
const adjusted = 1 - (1 - r2) * (x.length - 1) / (x.length - 2)
for (const result of [r2, adjusted]) assert.ok(ols.includes('\\approx ' + result.toFixed(4)))
assert.ok(mining.includes('R²=' + r2.toFixed(6)))
assert.ok(mining.includes('贡献是 $' + (residuals[3] ** 2).toFixed(2) + '$'))
console.log('两份笔记的一元回归样本、拟合结果和残差检查通过')

// 三类入门算例，检查题设和结果的对应关系。
const math = read('notes/math.md')
const secant = (2.1 ** 2 - 2 ** 2) / (2.1 - 2)
assert.ok(math.includes('看 $y=x^2$ 在 $x=2$ 处'))
assert.ok(math.includes('$(4.41-4)/0.1=' + secant.toFixed(1) + '$'))
assert.ok(math.includes("$f'(2)=" + 2 * 2 + '$'))

const finance = read('notes/finance.md')
const realRate = (nominal, inflation) => (nominal - inflation) / (1 + inflation / 100)
for (const inflation of [2, 6]) {
  const expected = realRate(5, inflation).toFixed(2)
  assert.ok(finance.includes('1.05/' + (1 + inflation / 100).toFixed(2) + '-1\\approx' + expected + '\\%'))
}
const exact = realRate(8, 3)
assert.ok(finance.includes('名义利率 8%、通胀率 3%'))
assert.ok(finance.includes(exact.toFixed(2) + '\\%$；简化式给出 5%，偏差约 ' + (5 - exact).toFixed(2) + ' 个百分点'))

// 独立复算输出，不执行教材中的代码。
const matlab = read('notes/matlab.md')
const matrix = [[1,2],[3,4]]
const showMatrix = rows => '[' + rows.map(row => row.join(' ')).join('; ') + ']'
assert.ok(matlab.includes('令 `A = ' + showMatrix(matrix) + '`'))
const square = matrix.map(row => row.map((_, j) => row.reduce((sum, v, i) => sum + v * matrix[i][j], 0)))
const elementwise = matrix.map(row => row.map(v => v * v))
for (const [op, result] of [['A*A',square],['A.*A',elementwise]]) {
  const example = matlab.split('\n').find(line => line.startsWith('- `' + op + '`'))
  assert.ok(example?.includes('结果是 `' + showMatrix(result) + '`'), op)
}
console.log('割线与切线、实际利率、矩阵和逐元素乘法复算通过')

// 第二轮：此前剩余明显偏斜的六门课程，不按固定 ABCD 周期，也不改变正确选项含义。
for (const note of ['C','ML','Python','Finance','Securities','EconLaw']) {
  const items = [...bank.values()].filter(q => q.note === note && q.type === 'choice' && q.options.length === 4)
  const counts = [0,1,2,3].map(i=>items.filter(q=>q.answer===i).length)
  assert.ok(counts.every(n=>n >= .15*items.length && n <= .35*items.length), note + ' 单选分布偏斜')
  assert.ok(items.slice(1).filter((q,i)=>q.answer === (items[i].answer+1)%4).length < .6*(items.length-1), note + ' 答案呈固定循环')
}
const auditJudges = [...bank.values()].filter(q=>q.note==='Audit' && q.type==='judge')
assert.ok(auditJudges.filter(q=>q.options[q.answer]==='正确').length >= 12)
assert.ok(auditJudges.filter(q=>q.options[q.answer]==='错误').length >= 12)
