#!/usr/bin/env node
// 课程注册表校验：只报告错误，不改写任何数据。
// 用法：node scripts/validate-subjects.mjs
// 退出码：0 = 通过；1 = 有错误。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const subjectsPath = path.join(root, 'docs', 'public', 'data', 'subjects.json')
const questionsPath = path.join(root, 'docs', 'public', 'data', 'questions.json')
const notesDir = path.join(root, 'docs', 'notes')

const errors = []
const warnings = []
const subjects = JSON.parse(fs.readFileSync(subjectsPath, 'utf8'))

if (!Array.isArray(subjects)) {
  console.error('subjects.json 顶层必须是数组')
  process.exit(1)
}

const REQUIRED = ['id', 'name', 'category', 'group', 'notePath', 'questionKey', 'level', 'tags', 'enabled', 'sort']
const LEVELS = ['beginner', 'intermediate', 'advanced']
const GROUPS = ['408', 'cpa', 'prog', 'other']
const seenIds = new Set()
const seenKeys = new Set()

for (const [i, s] of subjects.entries()) {
  const at = `subjects[${i}]${s.id ? ` (${s.id})` : ''}`
  for (const f of REQUIRED) {
    if (!(f in s)) errors.push(`${at}: 缺字段 ${f}`)
  }
  if (typeof s.id !== 'string' || !/^[a-z0-9-]+$/.test(s.id || '')) errors.push(`${at}: id 非法（须小写字母/数字/连字符）`)
  if (seenIds.has(s.id)) errors.push(`${at}: id 重复 ${s.id}`)
  seenIds.add(s.id)
  if (s.questionKey !== null) {
    if (typeof s.questionKey !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(s.questionKey)) errors.push(`${at}: questionKey 非法`)
    if (seenKeys.has(s.questionKey)) errors.push(`${at}: questionKey 重复 ${s.questionKey}`)
    seenKeys.add(s.questionKey)
  }
  if (!LEVELS.includes(s.level)) errors.push(`${at}: level 非法 ${s.level}`)
  if (!GROUPS.includes(s.group)) errors.push(`${at}: group 非法 ${s.group}`)
  if (typeof s.enabled !== 'boolean') errors.push(`${at}: enabled 必须是布尔值`)
  if (!Number.isInteger(s.sort)) errors.push(`${at}: sort 必须是整数`)
  if (!Array.isArray(s.tags) || s.tags.some((t) => typeof t !== 'string')) errors.push(`${at}: tags 必须是字符串数组`)
  if (typeof s.notePath !== 'string' || !/^\/notes\/[a-z0-9-]+\.html$/.test(s.notePath)) {
    errors.push(`${at}: notePath 格式非法 ${s.notePath}`)
  } else {
    const file = path.join(notesDir, path.basename(s.notePath, '.html') + '.md')
    if (!fs.existsSync(file)) errors.push(`${at}: notePath 对应笔记不存在 ${file}`)
  }
}

// 交叉检查：题库里出现的每个 note 值都必须在注册表中有对应 questionKey
const questions = JSON.parse(fs.readFileSync(questionsPath, 'utf8'))
const noteKeys = new Set(questions.map((q) => q.note))
const missing = [...noteKeys].filter((k) => !seenKeys.has(k)).sort()
if (missing.length) errors.push(`题库中有 ${missing.length} 个 note 值未在注册表登记: ${missing.join(', ')}`)
const unused = [...seenKeys].filter((k) => !noteKeys.has(k)).sort()
if (unused.length) warnings.push(`注册表中有 ${unused.length} 个 questionKey 无对应题目: ${unused.join(', ')}`)

console.log(`课程注册表: ${subjects.length} 条（启用 ${subjects.filter((s) => s.enabled).length} 条）`)
console.log(`题库科目: ${noteKeys.size} 种，题目 ${questions.length} 道`)
if (warnings.length) warnings.forEach((w) => console.log('WARN ' + w))
if (errors.length) {
  errors.forEach((e) => console.error('ERROR ' + e))
  console.error(`\n校验失败：${errors.length} 个错误`)
  process.exit(1)
}
console.log('校验通过：ID 唯一、字段完整、路由有效、题库科目全部覆盖')
