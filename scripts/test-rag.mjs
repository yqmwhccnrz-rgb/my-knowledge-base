// RAG 检索层单元测试（P2-1）：node scripts/test-rag.mjs
import assert from 'node:assert/strict'
import { tokenize, ngrams, searchChunks, excerpt } from '../docs/.vitepress/theme/rag-search.js'

const chunks = [
  { id: 'a', subjectId: 'interest', heading: '债券久期', text: '久期是衡量债券价格对利率敏感度的一阶导数，麦考利久期以时间加权。', notePath: '/notes/interest.html#x' },
  { id: 'b', subjectId: 'interest', heading: 'CIR 模型', text: 'CIR 模型扩散项为 sigma 乘以根号 r，Feller 条件保证零边界不可达。', notePath: '/notes/interest.html#y' },
  { id: 'c', subjectId: 'math', heading: '拉格朗日中值定理', text: '若函数连续可导，则存在一点使得导数等于区间平均变化率。', notePath: '/notes/math.html#z' }
]

let pass = 0
function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}

console.log('RAG 检索层测试：')

test('空问题返回空结果（不编造）', () => assert.deepEqual(searchChunks(chunks, ''), []))

test('标题命中优先于正文命中', () => {
  const r = searchChunks(chunks, '债券久期')
  assert.equal(r[0].id, 'a')
})

test('中文关键词可召回', () => {
  const r = searchChunks(chunks, 'Feller')
  assert.ok(r.some((x) => x.id === 'b'))
})

test('课程筛选生效', () => {
  const r = searchChunks(chunks, '导数', { subjectId: 'math' })
  assert.ok(r.every((x) => x.subjectId === 'math'))
})

test('无证据返回空（资料不足）', () => {
  const r = searchChunks(chunks, '量子纠缠')
  assert.deepEqual(r, [])
})

test('limit 生效', () => {
  const r = searchChunks(chunks, '模型 久期 导数', { limit: 2 })
  assert.ok(r.length <= 2)
})

test('excerpt 截取包含关键词的上下文', () => {
  const s = excerpt(chunks[1].text, 'Feller', 60)
  assert.ok(s.includes('Feller'))
  assert.ok(s.length <= 62)
})

test('excerpt 无命中时取开头（不编造）', () => {
  const s = excerpt(chunks[0].text, '不存在', 40)
  assert.equal(s, chunks[0].text.slice(0, 40))
})

test('检索结果保留真实 notePath 引用', () => {
  const r = searchChunks(chunks, '久期')
  assert.ok(r[0].notePath.startsWith('/notes/') && r[0].notePath.includes('#'))
})

console.log(`\n通过 ${pass} 项测试`)
