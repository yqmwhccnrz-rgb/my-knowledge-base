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

// 按课程入口只加载对应题库；保留全集文件供“全部”练习使用。
const buckets = new Map(generalQuizOptions(subjects).map(({ key }) => [key, []]))
for (const q of general) buckets.get(q.note).push(q)
for (const [key, rows] of buckets) {
  assert.match(key, /^[A-Za-z0-9_-]+$/)
  assert.notEqual(key, 'all')
  writeFileSync(file('questions-general-' + key), JSON.stringify(rows))
}

for (const [mode, rows] of Object.entries(read('reading'))) {
  writeFileSync(file('reading-' + mode), JSON.stringify(rows))
}

// 综合训练每次一套，其他章节每次三组。

const chapters = new Map()
for (const row of read('listening')) {
  prepareListening(row)
  if (!chapters.has(row.chapter)) chapters.set(row.chapter, [])
  chapters.get(row.chapter).push(row)
}
const index = [...chapters].map(([chapter, rows], i) => {
  const parts = []
  const size = i === 4 ? 1 : 3
  for (let start = 0; start < rows.length; start += size) {
    const items = rows.slice(start, start + size)
    const fileName = 'listening-' + i + '-' + start
    writeFileSync(file(fileName), JSON.stringify(items))
    const label = items.length === 1 ? String(start + 1) : (start + 1) + '–' + (start + items.length)
    parts.push({ start, label, fileName })
  }
  return { chapter, count: rows.reduce((sum, row) => sum + Math.max(1, row.clips.length), 0), parts }
})
writeFileSync(file('listening-index'), JSON.stringify(index))
