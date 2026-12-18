// 学习路径单元测试（P2-2）：node scripts/test-path.mjs
import assert from 'node:assert/strict'
import { orderByPrerequisites, buildPath } from '../docs/.vitepress/theme/learning-path.js'

const subjects = [
  { id: 'math', name: '数学', enabled: true, questionKey: 'Math', sort: 1 },
  { id: 'interest', name: '利息理论', enabled: true, questionKey: 'Interest', sort: 2 },
  { id: 'securities', name: '证券', enabled: true, questionKey: 'Securities', sort: 3 },
  { id: 'disabled', name: '停用', enabled: false, questionKey: null, sort: 0 }
]
const edges = [
  { from: 'math', to: 'interest', type: 'prerequisite' },
  { from: 'interest', to: 'securities', type: 'prerequisite' }
]

let pass = 0
function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}

console.log('学习路径测试：')

test('先修顺序正确：数学 → 利息 → 证券', () => {
  assert.deepEqual(orderByPrerequisites(subjects, edges), ['math', 'interest', 'securities'])
})

test('停用课程不进入路径', () => {
  assert.ok(!orderByPrerequisites(subjects, edges).includes('disabled'))
})

test('有环时不丢节点（图谱校验另报环）', () => {
  const cyc = [{ from: 'math', to: 'interest', type: 'prerequisite' }, { from: 'interest', to: 'math', type: 'prerequisite' }]
  const order = orderByPrerequisites(subjects, cyc)
  assert.equal(order.length, 3)
})

test('无错题时给出先修顺序与可解释理由', () => {
  const p = buildPath(subjects, edges, {})
  assert.equal(p[0].id || p[0].subjectId, 'math')
  assert.ok(p[0].reason.includes('先修'))
})

test('错题多的课程被标注优先复习', () => {
  const p = buildPath(subjects, edges, { interest: { active: 6, mastered: 0, wrong: 6 } })
  const n = p.find((x) => x.subjectId === 'interest')
  assert.equal(n.priority, 'review')
  assert.ok(n.reason.includes('6 道错题'))
})

test('目标模式只返回先修链 + 目标', () => {
  const p = buildPath(subjects, edges, {}, 'securities')
  assert.deepEqual(p.map((x) => x.subjectId), ['math', 'interest', 'securities'])
})

test('目标课程被标注为目标', () => {
  const p = buildPath(subjects, edges, {}, 'interest')
  assert.equal(p.find((x) => x.subjectId === 'interest').priority, 'goal')
})

console.log(`\n通过 ${pass} 项测试`)
