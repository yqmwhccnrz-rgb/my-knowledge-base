import { prepareListening } from './listening.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { generalQuizOptions, generalQuizBank } from '../docs/.vitepress/theme/quiz-grade.js'
import { cpaBank, chapterOf } from '../docs/.vitepress/theme/cpa-practice.js'
import { generalIndex, GENERAL_BATCH_SIZE, generalBatchKey, CPA_BATCH_SIZE, cpaBatchKey } from '../docs/.vitepress/theme/question-partitions.js'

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

// 保留全集及整科供兼容/单科直达；全科随机仅加载实际抽中的小批次。
writeFileSync(file('questions-general-index'), JSON.stringify(generalIndex(general)))
// 按课程入口只加载对应题库。
const buckets = new Map(generalQuizOptions(subjects).map(({ key }) => [key, []]))
for (const q of general) buckets.get(q.note).push(q)
for (const [key, rows] of buckets) {
  assert.match(key, /^[A-Za-z0-9_-]+$/)
  assert.notEqual(key, 'all')
  writeFileSync(file('questions-general-' + key), JSON.stringify(rows))
  for (let start=0;start<rows.length;start+=GENERAL_BATCH_SIZE) {
    writeFileSync(file('questions-general-' + generalBatchKey(key,start)), JSON.stringify(rows.slice(start,start+GENERAL_BATCH_SIZE)))
  }
}

// CPA 的轻量索引保留全库原顺序与章节、科目归属；实际题干、答案和解析按科目分批下载。
// 这样「全部」顺序/随机和跨科收藏既可全库抽题，又无需先下载全部题干。
const cpaIndex = cpa.map(q => [q.id, q.note, chapterOf(q)])
writeFileSync(file('questions-cpa-index'), JSON.stringify(cpaIndex))
const cpaBuckets = new Map()
for (const q of cpa) {
  if (!cpaBuckets.has(q.note)) cpaBuckets.set(q.note, [])
  cpaBuckets.get(q.note).push(q)
}
for (const [key, rows] of cpaBuckets) {
  assert.match(key, /^[A-Za-z0-9_-]+$/)
  assert.notEqual(key, 'index')
  writeFileSync(file('questions-cpa-' + key), JSON.stringify(rows))
  for (let start=0;start<rows.length;start+=CPA_BATCH_SIZE) {
    writeFileSync(file('questions-cpa-' + cpaBatchKey(key, start)), JSON.stringify(rows.slice(start, start+CPA_BATCH_SIZE)))
  }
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
