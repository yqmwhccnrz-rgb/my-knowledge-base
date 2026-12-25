import assert from 'node:assert/strict'
import fs from 'node:fs'
import { cpaBank, chapterOf, poolFor, sessionIds, hasAnswer, resultFor, restoreSession } from '../docs/.vitepress/theme/cpa-practice.js'
const read = file => JSON.parse(fs.readFileSync(new URL('../docs/public/data/' + file + '.json', import.meta.url)))
const subjects = read('subjects')
const bank = cpaBank(read('questions'), subjects)
assert.equal(new Set(bank.map(q => q.note)).size, 6)
assert.equal(new Set(bank.map(q => q.id)).size, bank.length)
for (const q of bank) {
  assert.ok(hasAnswer(q, q.answer), q.id)
  assert.equal(resultFor(q, q.answer), q.type === 'essay' ? null : true, q.id)
  assert.equal(hasAnswer(q, null), false, q.id)
  if (q.type === 'multi') assert.equal(resultFor(q, [...q.answer].reverse()), true, q.id)
}
assert.ok(bank.filter(q => q.note === 'FCM').every(q => chapterOf(q) !== 'other'))
assert.ok(poolFor(bank, 'Accounting', '1').every(q => q.note === 'Accounting' && chapterOf(q) === '1'))
const ordered = sessionIds(bank, false)
const random = sessionIds(bank, true, () => 0)
assert.equal(random.length, ordered.length)
assert.equal(new Set(random).size, bank.length)
assert.notDeepEqual(random, ordered)
assert.deepEqual([...random].sort(), [...ordered].sort())
const restored = restoreSession({ ids: ['gone', ordered[0], ordered[1]], index: 2, records: { gone: {}, [ordered[1]]: { submitted: true } } }, bank)
assert.equal(restored.index, 1)
assert.equal(restored.ids.length, 2)
assert.equal(restored.records[ordered[1]].submitted, true)
assert.equal(restoreSession({ ids: ['gone'] }, bank), null)
console.log('CPA 题库、章节、判分、随机去重与进度恢复测试通过：' + bank.length + ' 题')
