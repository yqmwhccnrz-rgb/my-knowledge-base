// 错题本（P1-4，第一版）：浏览器本地存储，不上传、不伪造数据。
// 数据模型：以题目稳定 id 为键，记录错误次数、最近作答时间、是否掌握。
// 换设备/清浏览器数据不会同步——界面需明确说明，避免误导用户。
const KEY = 'kb_mistakes_v1'
const MAX = 500

function read() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return {}
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {}
  } catch {
    return {}
  }
}

function write(obj) {
  try {
    localStorage.setItem(KEY, JSON.stringify(obj))
    return true
  } catch {
    return false // 隐私模式或配额满：静默失败，界面由调用方提示
  }
}

/** 记录一道答错的题；返回是否写入成功 */
export function recordMistake(q, userAnswer) {
  if (!q || !q.id) return false
  const all = read()
  const prev = all[q.id] || {}
  all[q.id] = {
    id: q.id,
    note: q.note || '',
    topic: q.topic || '',
    question: q.question || '',
    type: q.type || '',
    wrongCount: (prev.wrongCount || 0) + 1,
    lastWrongAt: new Date().toISOString(),
    userAnswer: userAnswer == null ? '' : String(userAnswer),
    mastered: false
  }
  // 超过上限时丢弃最旧的记录（按最近错误时间）
  const entries = Object.entries(all)
  if (entries.length > MAX) {
    entries.sort((a, b) => (a[1].lastWrongAt || '').localeCompare(b[1].lastWrongAt || ''))
    const keep = Object.fromEntries(entries.slice(entries.length - MAX))
    return write(keep)
  }
  return write(all)
}

/** 标记已掌握（仍保留记录，可从列表过滤） */
export function markMastered(id) {
  const all = read()
  if (!all[id]) return false
  all[id].mastered = true
  all[id].masteredAt = new Date().toISOString()
  return write(all)
}

/** 取消掌握 */
export function unmarkMastered(id) {
  const all = read()
  if (!all[id]) return false
  all[id].mastered = false
  delete all[id].masteredAt
  return write(all)
}

/** 删除单条 */
export function removeMistake(id) {
  const all = read()
  if (!(id in all)) return false
  delete all[id]
  return write(all)
}

/** 列出错题，按最近错误时间倒序；可过滤科目 */
export function listMistakes({ note = 'all', includeMastered = false } = {}) {
  const all = read()
  return Object.values(all)
    .filter((m) => includeMastered || !m.mastered)
    .filter((m) => note === 'all' || m.note === note)
    .sort((a, b) => (b.lastWrongAt || '').localeCompare(a.lastWrongAt || ''))
}

/** 统计（全部来自真实记录，无数据返回 0） */
export function mistakeStats() {
  const all = read()
  const values = Object.values(all)
  return {
    total: values.length,
    active: values.filter((m) => !m.mastered).length,
    mastered: values.filter((m) => m.mastered).length,
    byNote: values.filter((m) => !m.mastered).reduce((acc, m) => {
      acc[m.note || '未分类'] = (acc[m.note || '未分类'] || 0) + 1
      return acc
    }, {})
  }
}

/** 清空全部（提供二次确认由界面负责） */
export function clearMistakes() {
  try {
    localStorage.removeItem(KEY)
    return true
  } catch {
    return false
  }
}
