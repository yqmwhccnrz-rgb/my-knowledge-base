import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chapterOf } from '../docs/.vitepress/theme/cpa-practice.js'
import { gradeQuestion } from '../docs/.vitepress/theme/quiz-grade.js'
import { resolvedTargets } from './notes/targets.mjs'
const read = name => JSON.parse(fs.readFileSync(new URL('../docs/public/data/' + name + '.json', import.meta.url)))
const bank = read('questions')
const links = read('question-links')
const targets = resolvedTargets(bank, links)
const rows = bank.filter(q => q.id.startsWith('cov-'))
const minima = {
  Macro: {1:6,7:8,8:7},
  Finance: {2:7,3:6,6:7,10:6},
  DataStructure:{8:9}, OS:{12:6}, C:{8:6,10:6,11:6},
  Java:{10:6,11:6}, Database:{11:6,14:6,15:6,16:6,17:6}
}
for (const [course, chapters] of Object.entries(minima)) {
  for (const [chapter, n] of Object.entries(chapters)) {
    assert.ok(bank.filter(q => q.note === course && chapterOf(q) === chapter).length >= n, course + ' ' + chapter)
  }
}
assert.ok(rows.length >= 79, '原创补题被意外清除')
for (const q of rows) {
  const [,course,chapter] = q.id.split('-')
  assert.equal(q.note.toLowerCase(),course)
  assert.equal(chapterOf(q),chapter,q.id)
  assert.ok(Object.hasOwn(minima[q.note],chapter),q.id)
  assert.ok(targets[q.note].some(t=>t[0]===q.id && t.length>=3), q.id)
  assert.ok(q.explanation.trim(),q.id)
  assert.equal(gradeQuestion(q,q.answer),q.type==='essay'?null:1,q.id)
}
// Do not rely on option indexes for numerical checks; confirm answer text after reordering.
const get = id=>rows.find(q=>q.id===id)
const selected = id => {const q=get(id); return q.options[q.answer]}
assert.equal(selected('cov-macro-7-01'), ((1.06/1.02-1)*100).toFixed(2)+'%')
assert.equal(selected('cov-macro-7-02'), (5-.4*4-.6*2).toFixed(1)+'%')
assert.equal(selected('cov-macro-7-03'), (.24/3*100)+'%')
assert.equal(selected('cov-macro-7-06'), ((.25*.4-.06)*100).toFixed(0)+'%')
assert.equal(selected('cov-macro-8-03'), String(2*(105-100)))
assert.equal(selected('cov-finance-3-01').replace('−','-'), String((190-200+8)/200*100)+'%')
assert.equal(selected('cov-finance-6-02'), String(120/1500*100)+'%')
assert.equal(selected('cov-finance-10-01'), ((113.4/108-1)*100).toFixed(0)+'%')
assert.equal(selected('cov-datastructure-8-04'), String([4,3,2,1].reduce((a,b)=>a+b,0)))
console.log('薄弱章节最小题量、79道新增题回链、判分与数值复算通过')
