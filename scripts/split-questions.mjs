import { prepareListening } from './listening.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { generalQuizOptions, generalQuizBank } from '../docs/.vitepress/theme/quiz-grade.js'
import { cpaBank } from '../docs/.vitepress/theme/cpa-practice.js'

const file = name => new URL('../docs/public/data/' + name + '.json', import.meta.url)
const read = name => JSON.parse(readFileSync(file(name), 'utf8'))
const subjects = read('subjects')
const questions = read('questions')
const general = generalQuizBank(questions, generalQuizOptions(subjects))
const cpa = cpaBank(questions, subjects)
const byId = new Map([...general, ...cpa].map(q => [q.id, q]))
assert.equal(general.length + cpa.length, questions.length)
assert.equal(byId.size, questions.length)
for (const q of questions) assert.equal(byId.get(q.id), q)
for (const [name, rows] of [['questions-general', general], ['questions-cpa', cpa]]) {
  writeFileSync(file(name), JSON.stringify(rows))
  console.log(name, rows.length)
}

// 分段与听力页的切换单位一致，每次只下载当前三段原文和译文。
const chapters = new Map()
for (const row of read('listening')) {
  prepareListening(row)
  if (!chapters.has(row.chapter)) chapters.set(row.chapter, [])
  chapters.get(row.chapter).push(row)
}
const index = [...chapters].map(([chapter, rows], i) => {
  const parts = []
  for (let start = 0; start < rows.length; start += 3) {
    const items = rows.slice(start, start + 3)
    const fileName = 'listening-' + i + '-' + start
    writeFileSync(file(fileName), JSON.stringify(items))
    const label = items.length === 1 ? String(start + 1) : (start + 1) + '–' + (start + items.length)
    parts.push({ start, label, fileName })
  }
  return { chapter, count: rows.reduce((sum, row) => sum + Math.max(1, row.clips.length), 0), parts }
})
writeFileSync(file('listening-index'), JSON.stringify(index))
