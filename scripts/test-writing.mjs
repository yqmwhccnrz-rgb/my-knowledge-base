import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  englishWordCount, writingRequirements, writingWordRange, writingPlaceholder
} from '../docs/.vitepress/theme/writing-requirements.js'

const bank = JSON.parse(readFileSync(new URL('../docs/public/data/reading.json', import.meta.url), 'utf8')).writing
const byId = new Map(bank.map(item => [item.id, item]))
assert.equal(byId.size, bank.length, 'writing IDs must be unique')

const examples = [
  ['wr4-1', {minutes:10, minWords:80, maxWords:100}],
  ['wr6-1', {minutes:10, minWords:100, maxWords:120}],
  ['wr6-31',{minutes:10, minWords:120, maxWords:150}],
  ['wr6-35',{minutes:null, minWords:120, maxWords:150}],
  ['wr4-41',{minutes:30, minWords:null, maxWords:null}],
  ['wr4-58',{minutes:null, minWords:null, maxWords:null}]
]
for (const [id, expected] of examples) {
  const item = byId.get(id)
  assert.ok(item, id)
  const actual = writingRequirements(item.prompt)
  assert.deepEqual(actual, expected, id)
  const range = writingWordRange(actual)
  assert.equal(range, expected.minWords === null ? '' : `${expected.minWords}–${expected.maxWords} 词`, id)
  if (!range) assert.doesNotMatch(writingPlaceholder(actual), /\d/, id)
  else assert.ok(writingPlaceholder(actual).includes(range), id)
}

let explicitRange = 0
let explicitTime = 0
for (const item of bank) {
  const req = writingRequirements(item.prompt)
  assert.ok(englishWordCount(item.model) > 0, `${item.id}: empty sample`)
  // Independent prompt checks ensure numbers aren't silently dropped by the parser.
  if (/\bwords\b/i.test(item.prompt) && /\d+\s*[-–—]\s*\d+/.test(item.prompt)) {
    assert.ok(req.minWords !== null && req.maxWords !== null, `${item.id}: explicit word range missed`)
  }
  if (/\d+\s+minutes?\b/i.test(item.prompt)) {
    assert.ok(req.minutes !== null, `${item.id}: explicit time missed`)
  }
  if (req.minutes !== null) explicitTime++
  if (req.minWords === null) continue
  explicitRange++
  const n = englishWordCount(item.model)
  assert.ok(req.minWords > 0 && req.maxWords >= req.minWords, `${item.id}: invalid range`)
  assert.ok(n >= req.minWords && n <= req.maxWords,
    `${item.id}: sample has ${n} words, expected ${req.minWords}–${req.maxWords}`)
}
assert.deepEqual(writingRequirements('Write a notice recruiting volunteers.'), {
  minutes:null, minWords:null, maxWords:null
})
assert.equal(englishWordCount("Well-rounded students don't quit."), 5)
console.log(`写作要求校验通过：${bank.length} 篇范文（${explicitRange} 篇明示字数，${explicitTime} 篇明示用时），所有明示字数范围均满足。`)
