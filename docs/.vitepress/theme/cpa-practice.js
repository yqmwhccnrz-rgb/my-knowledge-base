import { gradeQuestion } from './quiz-grade.js'

// 财管原题仅标注考点，按现有财管笔记的 20 章归类；其他科目保留原题章节编号。
const fcmGroups = [
  ['财务管理概述'], ['财务比率分析', '财务预测'], ['货币时间价值', '风险与报酬', '债券股票估值'],
  ['资本成本'], ['项目评价方法', '现金流量估计', '敏感分析'],
  ['期权基础', '期权价值', '期权定价', '实物期权'], ['现金流量折现', '相对价值'],
  ['资本结构理论', '杠杆系数', '资本结构决策'], ['长期债务', '普通股筹资', '混合筹资', '租赁筹资'],
  ['股利政策', '股票分割', '股票回购', '股利理论'], ['营运资本策略', '现金管理', '存货管理', '应收账款', '短期债务'],
  ['成本分类', '成本分解', '成本原则'], ['费用分配', '完工与在产品', '成本计算方法', '联副主品'],
  ['标准成本制定', '差异分析'], ['作业成本法', '生命周期成本法'],
  ['本量利一般关系', '保本分析', '保利分析', '多品种本量利'], ['相关成本', '生产决策', '定价决策'],
  ['预算编制方法', '营业预算', '财务预算'], ['责任中心', '内部转移价格', '责任成本'],
  ['经济增加值', '平衡计分卡', '绩效棱柱', '标杆管理']
]
const fcmChapter = new Map(fcmGroups.flatMap((topics, i) => topics.map(t => [t, String(i + 1)])))
export function chapterOf(q) {
  return q.topic?.match(/^第\s*(\d+)\s*章/)?.[1] || (q.note === 'FCM' ? fcmChapter.get(q.topic) : null) || 'other'
}
export function cpaBank(questions, subjects) {
  const keys = new Set(subjects.filter(s => s.enabled && s.group === 'cpa').map(s => s.questionKey))
  return questions.filter(q => keys.has(q.note))
}
export function poolFor(bank, subject, chapter) {
  return bank.filter(q => (subject === 'all' || q.note === subject) && (chapter === 'all' || chapterOf(q) === chapter))
}
export function sessionIds(pool, random, rng = Math.random) {
  const ids = [...new Set(pool.map(q => q.id))]
  if (random) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
  }
  return ids
}
// 随机按钮单次只返回一个 ID；当题库不止一题时避免紧接着重复同一题。
export function drawQuestionId(pool, currentId, rng = Math.random) {
  const ids = sessionIds(pool, false)
  if (!ids.length) return null
  const candidates = ids.length > 1 ? ids.filter(id => id !== currentId) : ids
  return candidates[Math.floor(rng() * candidates.length)]
}

// 从旧版进度推断原来选择的科目和章节（旧版没有在 session 内记录筛选条件）。
export function sessionScope(session, bank) {
  if (!session?.ids?.length) return { subject: 'all', chapter: 'all' }
  const byId = new Map(bank.map(q => [q.id, q]))
  const items = session.ids.map(id => byId.get(id)).filter(Boolean)
  if (!items.length) return { subject: 'all', chapter: 'all' }
  if (session.subject && session.chapter &&
      items.every(q => (session.subject === 'all' || q.note === session.subject) &&
        (session.chapter === 'all' || chapterOf(q) === session.chapter))) {
    return { subject: session.subject, chapter: session.chapter }
  }
  const subjects = new Set(items.map(q => q.note))
  const chapters = new Set(items.map(chapterOf))
  const subject = subjects.size === 1 ? items[0].note : 'all'
  return { subject, chapter: subject !== 'all' && chapters.size === 1 ? chapterOf(items[0]) : 'all' }
}

export function restoreOrderedSession(saved, pool, subject, chapter) {
  const restored = restoreSession(saved, pool)
  const ids = sessionIds(pool, false)
  if (!ids.length) return null
  if (!restored) return { kind: 'order', subject, chapter, ids, index: 0, records: {} }
  // 追加新增题；旧题游标和已提交记录不变。
  const seen = new Set(restored.ids)
  return { ...restored, kind: 'order', subject, chapter,
    ids: restored.ids.concat(ids.filter(id => !seen.has(id))) }
}

export function hasAnswer(q, a) {
  if (q.type === 'essay' || q.type === 'fill') return typeof a === 'string' && a.trim().length > 0
  if (q.type === 'multi') return Array.isArray(a) && a.length > 0
  return Number.isInteger(a) && a >= 0 && a < (q.options?.length || 0)
}
export function resultFor(q, a) {
  if (q.type === 'essay') return null
  return gradeQuestion(q, a) === 1
}
export function restoreSession(saved, bank) {
  if (!saved || !Array.isArray(saved.ids)) return null
  const available = new Set(bank.map(q => q.id))
  const ids = [...new Set(saved.ids.filter(id => available.has(id)))]
  if (!ids.length) return null
  const records = Object.fromEntries(Object.entries(saved.records || {}).filter(([id]) => ids.includes(id)))
  const cursor = saved.ids[saved.index]
  return { ...saved, ids, records, index: Math.max(0, ids.indexOf(cursor)) }
}
