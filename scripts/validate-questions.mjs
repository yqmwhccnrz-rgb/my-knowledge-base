#!/usr/bin/env node
// 题库数据契约校验：只报告错误，绝不自动改写题目或答案。
// 用法：node scripts/validate-questions.mjs
// 退出码：0 = 通过；1 = 有错误。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, 'docs', 'public', 'data')
const load = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'))
const questions = load('questions.json')
const reading = load('reading.json')
const subjects = load('subjects.json')
const questionKeys = new Set(subjects.filter((s) => s.questionKey).map((s) => s.questionKey))

const errors = []
const warnings = []
const err = (msg) => errors.push(msg)
const warn = (msg) => warnings.push(msg)
const nonEmpty = (v) => v !== undefined && v !== null && String(v).trim() !== ''

// ---------- questions.json ----------
const seen = new Set()
const ANSWER_TYPE = {
  choice: 'int', judge: 'int', multi: 'list',
  fill: 'list-or-string', program: 'string', essay: 'string'
}
const stats = { total: questions.length, byType: {}, bySubject: {} }
for (const [i, q] of questions.entries()) {
  const at = `questions[${i}]${q.id ? ` (${q.id})` : ''}`
  if (typeof q.id !== 'string' || !q.id) err(`${at}: 缺 id`)
  if (seen.has(q.id)) err(`${at}: id 重复`)
  seen.add(q.id)
  if (!questionKeys.has(q.note)) err(`${at}: note 未在课程注册表登记 (${q.note})`)
  if (!nonEmpty(q.question)) err(`${at}: 题干为空`)
  if (!nonEmpty(topicOrBlank(q.topic))) warn(`${at}: topic 为空`)
  const t = q.type
  stats.byType[t] = (stats.byType[t] || 0) + 1
  stats.bySubject[q.note] = (stats.bySubject[q.note] || 0) + 1
  const want = ANSWER_TYPE[t]
  if (!want) { err(`${at}: 未知题型 ${t}`); continue }
  const atype = Array.isArray(q.answer) ? 'list' : Number.isInteger(q.answer) ? 'int' : typeof q.answer
  if (want === 'list-or-string' ? !['list', 'string'].includes(atype) : atype !== want) {
    err(`${at}: 题型 ${t} 的 answer 类型应为 ${want}，实际 ${atype}`)
  }
  if (['choice', 'judge', 'multi'].includes(t)) {
    if (!Array.isArray(q.options) || q.options.length < 2) err(`${at}: options 非法`)
    else if (q.options.some((o) => !nonEmpty(o))) warn(`${at}: 存在空选项（疑似历史数据把字符串逐字符拆成数组，需人工修复）`)
    else if (q.options.length > 8) warn(`${at}: 选项数 ${q.options.length} 异常偏多，疑似数据结构错误`)
    if (t === 'multi') {
      if (!Array.isArray(q.answer) || q.answer.length === 0) err(`${at}: multi 答案须为非空索引数组`)
      else if (q.answer.some((a) => !Number.isInteger(a) || a < 0 || a >= q.options.length)) err(`${at}: multi 答案索引越界`)
      else if (new Set(q.answer).size !== q.answer.length) err(`${at}: multi 答案索引重复`)
    } else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options?.length || 0)) {
      err(`${at}: ${t} 答案索引越界`)
    }
  }
  if (t === 'program' && (!Array.isArray(q.blanks) || q.blanks.length === 0)) err(`${at}: program 缺 blanks`)
  if (!nonEmpty(q.explanation)) warn(`${at}: 解析为空`)
}
function topicOrBlank(x) { return x }

// ---------- reading.json ----------
const readingStats = {}
for (const [sec, arr] of Object.entries(reading)) {
  readingStats[sec] = arr.length
  const ids = new Set()
  for (const [i, it] of arr.entries()) {
    const at = `reading/${sec}[${i}]${it.id ? ` (${it.id})` : ''}`
    if (typeof it.id !== 'string' || !it.id) err(`${at}: 缺 id`)
    if (ids.has(it.id)) err(`${at}: id 重复`)
    ids.add(it.id)
    if (!['CET-4', 'CET-6'].includes(it.level)) err(`${at}: level 非法 (${it.level})`)
    if (sec === 'phrase') {
      const slots = [...it.passage.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]))
      const ansKeys = Object.keys(it.answers || {})
      if (slots.some((n) => !ansKeys.includes(String(n)))) err(`${at}: 空位无对应答案`)
      if (ansKeys.some((k) => !slots.includes(Number(k)))) err(`${at}: 答案无对应空位`)
      const keys = new Set(Object.keys(it.explain || {}))
      if (ansKeys.some((k) => !keys.has(k))) err(`${at}: 解析未覆盖全部空位`)
      const bankKeys = new Set((it.bank || []).map((b) => b.key))
      if ((it.bank || []).length !== bankKeys.size) err(`${at}: bank key 重复`)
      if (Object.values(it.answers).some((a) => !bankKeys.has(a))) err(`${at}: 答案字母不在 bank`)
    }
    if (sec === 'reading') {
      if (!Array.isArray(it.questions) || it.questions.length === 0) err(`${at}: 缺 questions`)
      for (const [j, sub] of (it.questions || []).entries()) {
        if (!Array.isArray(sub.options) || sub.options.length !== 4) err(`${at} Q${j}: 选项非4个`)
        if (!Number.isInteger(sub.answer) || sub.answer < 0 || sub.answer >= (sub.options?.length || 0)) err(`${at} Q${j}: 答案越界`)
      }
    }
    if (sec === 'phrasebook' && (!Array.isArray(it.items) || it.items.some((x) => !x.en || !x.zh))) err(`${at}: items 不完整`)
  }
}

// ---------- 报告 ----------
console.log(`questions.json: ${stats.total} 题，题型 ${Object.keys(stats.byType).map((t) => `${t}=${stats.byType[t]}`).join(' ')}`)
console.log(`reading.json: ${Object.entries(readingStats).map(([k, v]) => `${k}=${v}`).join(' ')}`)
if (warnings.length) {
  warnings.slice(0, 20).forEach((w) => console.log('WARN ' + w))
  if (warnings.length > 20) console.log(`WARN ... 另有 ${warnings.length - 20} 条`)
}
if (errors.length) {
  errors.slice(0, 40).forEach((e) => console.error('ERROR ' + e))
  if (errors.length > 40) console.error(`ERROR ... 另有 ${errors.length - 40} 条`)
  console.error(`\n校验失败：${errors.length} 个错误`)
  process.exit(1)
}
console.log(`校验通过：ID 唯一、课程关联有效、答案类型合法（警告 ${warnings.length} 条，不阻断）`)
