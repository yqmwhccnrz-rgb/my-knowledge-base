// 错题本 v2（P1-1）：浏览器本地存储，不上传。升级为间隔复习（SM-2）。
// 数据模型：以题目稳定 id 为键；答案保留原始 JSON 类型，不 String() 化。
// v1 -> v2 兼容迁移：读取旧 key 后补全新字段，不删除旧 key（可回滚）。
import { review, isDue } from './sm2.js'

const KEY = 'kb_mistakes_v2'
const OLD_KEY = 'kb_mistakes_v1'
const SCHEMA_VERSION = 2
const MAX = 500

function read() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const obj = JSON.parse(raw)
      if (obj && obj.schemaVersion === SCHEMA_VERSION && obj.items && !Array.isArray(obj.items)) {
        return obj.items
      }
    }
  } catch { /* 损坏则尝试迁移 */ }
  // 迁移 v1：{ [id]: { id, note, ..., wrongCount, lastWrongAt, userAnswer, mastered } }
  try {
    const oldRaw = localStorage.getItem(OLD_KEY)
    if (!oldRaw) return {}
    const old = JSON.parse(oldRaw)
    if (!old || typeof old !== 'object' || Array.isArray(old)) return {}
    const items = {}
    for (const [id, m] of Object.entries(old)) {
      items[id] = {
        ...m,
        questionId: id,
        subjectId: m.note || '',
        knowledgePointId: m.knowledgePointId || null,
        userAnswer: m.userAnswer, // 保留原类型（v1 里已被 String 化，无法还原，但不二次破坏）
        correctCount: m.correctCount || 0,
        lastReviewedAt: m.lastReviewedAt || null,
        nextReviewAt: null, // 迁移后视为待复习
        reviewHistory: [],
        repetitions: 0, interval: 0, ease: 2.5, lapses: 0
      }
    }
    // 迁移后写入新 key（旧 key 保留，便于回滚）
    write(items)
    return items
  } catch { return {} }
}

function write(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, items }))
    return true
  } catch {
    return false // 隐私模式或配额满：静默失败，界面由调用方提示
  }
}

function trim(items) {
  const entries = Object.entries(items)
  if (entries.length <= MAX) return items
  entries.sort((a, b) => (a[1].lastWrongAt || '').localeCompare(b[1].lastWrongAt || ''))
  return Object.fromEntries(entries.slice(entries.length - MAX))
}

/** 记录一道答错的题；返回是否写入成功。userAnswer 保留原始类型。 */
export function recordMistake(q, userAnswer) {
  if (!q || !q.id) return false
  const all = read()
  const prev = all[q.id] || {}
  all[q.id] = {
    id: q.id,
    questionId: q.id,
    subjectId: q.subjectId || q.note || '',
    note: q.note || '',
    topic: q.topic || '',
    question: q.question || '',
    type: q.type || '',
    knowledgePointId: q.knowledgePointId || null,
    wrongCount: (prev.wrongCount || 0) + 1,
    correctCount: prev.correctCount || 0,
    lastWrongAt: new Date().toISOString(),
    userAnswer, // 原类型：数组/对象/布尔/数字均不转换
    mastered: false,
    lastReviewedAt: prev.lastReviewedAt || null,
    nextReviewAt: null,
    reviewHistory: prev.reviewHistory || [],
    repetitions: prev.repetitions || 0,
    interval: prev.interval || 0,
    ease: prev.ease || 2.5,
    lapses: prev.lapses || 0
  }
  return write(trim(all))
}

/** 一次复习反馈：更新 SM-2 状态并记入 reviewHistory */
export function reviewMistake(id, rating, correct = false) {
  const all = read()
  const m = all[id]
  if (!m) return false
  const result = review(m, rating)
  m.repetitions = result.repetitions
  m.interval = result.interval
  m.ease = result.ease
  m.lapses = result.lapses
  m.mastered = result.mastered
  m.lastReviewedAt = result.lastReviewedAt
  m.nextReviewAt = result.nextReviewAt
  m.correctCount = (m.correctCount || 0) + (correct ? 1 : 0)
  m.reviewHistory = [...(m.reviewHistory || []), {
    at: result.lastReviewedAt, rating, correct
  }].slice(-30)
  return write(all)
}

/** 今日待复习（到期且未掌握），可按科目筛选 */
export function dueMistakes({ note = 'all', now = Date.now() } = {}) {
  return Object.values(read())
    .filter((m) => !m.mastered && isDue(m, now))
    .filter((m) => note === 'all' || m.note === note)
    .sort((a, b) => (a.nextReviewAt || a.lastWrongAt || '').localeCompare(b.nextReviewAt || b.lastWrongAt || ''))
}

/** 标记已掌握（仍保留记录，可从列表过滤） */
export function markMastered(id) {
  const all = read()
  if (!all[id]) return false
  all[id].mastered = true
  all[id].masteredAt = new Date().toISOString()
  return write(all)
}

export function unmarkMastered(id) {
  const all = read()
  if (!all[id]) return false
  all[id].mastered = false
  delete all[id].masteredAt
  return write(all)
}

export function removeMistake(id) {
  const all = read()
  if (!(id in all)) return false
  delete all[id]
  return write(all)
}

/** 列出错题，按最近错误时间倒序；可过滤科目 */
export function listMistakes({ note = 'all', includeMastered = false } = {}) {
  return Object.values(read())
    .filter((m) => includeMastered || !m.mastered)
    .filter((m) => note === 'all' || m.note === note)
    .sort((a, b) => (b.lastWrongAt || '').localeCompare(a.lastWrongAt || ''))
}

/** 统计（全部来自真实记录，无数据返回 0） */
export function mistakeStats(now = Date.now()) {
  const values = Object.values(read())
  const due = values.filter((m) => !m.mastered && isDue(m, now))
  return {
    total: values.length,
    active: values.filter((m) => !m.mastered).length,
    mastered: values.filter((m) => m.mastered).length,
    due: due.length,
    overdue: due.filter((m) => m.nextReviewAt && new Date(m.nextReviewAt) < now - 86400000).length,
    byNote: values.filter((m) => !m.mastered).reduce((acc, m) => {
      acc[m.note || '未分类'] = (acc[m.note || '未分类'] || 0) + 1
      return acc
    }, {})
  }
}

/** 导出：带版本号与导出时间，说明范围（本地全部错题） */
export function exportMistakes() {
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    source: 'kb-local-mistakes',
    items: read()
  }, null, 2)
}

/** 导入：先校验结构，成功才整体替换（不部分覆盖）；返回 {ok, count, error} */
export function importMistakes(json) {
  let parsed
  try { parsed = typeof json === 'string' ? JSON.parse(json) : json } catch { return { ok: false, error: 'JSON 解析失败' } }
  if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !parsed.items || typeof parsed.items !== 'object' || Array.isArray(parsed.items)) {
    return { ok: false, error: '数据结构或版本不匹配' }
  }
  const items = {}
  for (const [id, m] of Object.entries(parsed.items)) {
    if (!m || typeof m !== 'object' || !m.id) return { ok: false, error: `记录 ${id} 缺 id` }
    // 逐字段保留原类型，不强制 String
    items[id] = { ...m, questionId: m.questionId || id }
  }
  if (!write(trim(items))) return { ok: false, error: '写入失败（配额或隐私模式）' }
  return { ok: true, count: Object.keys(items).length }
}

export function clearMistakes() {
  try {
    localStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}
