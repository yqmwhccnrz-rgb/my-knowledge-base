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
