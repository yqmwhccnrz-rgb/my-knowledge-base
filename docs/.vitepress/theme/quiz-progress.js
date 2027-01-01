// 普通课程练习的 sessionStorage 不可信：只恢复当前题组中仍有明确归属的合法状态。
// 题目 ID、选项值和程序空号均按原类型校验，不做字符串转数字等判分放宽。
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const chapterKey = value => typeof value === 'string' && /^\d+$/.test(value) ? value : null
const isOption = (q, value) => Number.isInteger(value) && value >= 0 && value < (q.options || []).length
const quizTypes = ['all', 'choice', 'multi', 'judge', 'fill', 'program', 'essay']

// 与真实练习初始化一致：明确全科才提前下载全科索引。
export function wantsGeneralIndex(last, requested) {
  return requested === 'all' || (!requested && (!Array.isArray(last) || !last[0] || last[0] === 'all'))
}

export function quizFilters(saved, subjects, requested = null, target = null) {
  const validSubject = value => typeof value === 'string' && subjects.includes(value)
  const last = Array.isArray(saved) ? saved : []
  // URL 的科目、章节优先于同一入口的上一次筛选状态。
  if (validSubject(last[0]) && (!requested || last[0] === requested) && (!target || last[1] === target)) {
    return [
      last[0],
      last[0] === 'all' ? null : chapterKey(last[1]),
      [5, 10].includes(last[2]) ? last[2] : 5,
      quizTypes.includes(last[3]) ? last[3] : 'all',
      ['practice', 'exam'].includes(last[4]) ? last[4] : 'practice'
    ]
  }
  const subject = validSubject(requested) ? requested : 'all'
  return [subject, subject === 'all' ? null : chapterKey(target), 5, 'all', 'practice']
}

function validMulti(q, answer) {
  return Array.isArray(answer) && Array.from(answer).every(value => isOption(q, value)) &&
    new Set(answer).size === answer.length
}

export function hasQuizAnswer(q, answer) {
  if (q.type === 'fill' || q.type === 'essay') return typeof answer === 'string' && !!answer.trim()
  if (q.type === 'multi') return validMulti(q, answer) && answer.length > 0
  if (q.type === 'program') return record(answer) && Array.isArray(q.blanks) && q.blanks.length > 0 &&
    q.blanks.every((_, i) => Object.hasOwn(answer, i) && typeof answer[i] === 'string' && !!answer[i].trim())
  return isOption(q, answer)
}

// 对程序题可保留尚合法的单空草稿；多选不能自动删除非法选项后判分。
function recoverAnswer(q, answer) {
  if (q.type === 'fill' || q.type === 'essay') {
    return typeof answer === 'string' ? {value:answer, intact:true} : null
  }
  if (q.type === 'multi') return validMulti(q, answer) ? {value:[...answer], intact:true} : null
  if (q.type === 'program') {
    if (!record(answer)) return null
    const value = {}
    for (let i = 0; i < (q.blanks || []).length; i++) {
      if (Object.hasOwn(answer, i) && typeof answer[i] === 'string') value[i] = answer[i]
    }
    // 丢掉非数字空号、越界字段、非字符串值；该题需要重新确认。
    return {value, intact:Object.keys(value).length === Object.keys(answer).length}
  }
  return isOption(q, answer) ? {value:answer, intact:true} : null
}

export function quizGroupRows(saved, bank, size) {
  if (!record(saved) || !Array.isArray(saved.ids) || saved.ids.length !== Math.min(size, bank.length) ||
    Array.from(saved.ids).some(id => typeof id !== 'string') || new Set(saved.ids).size !== saved.ids.length) return null
  const pool = new Map(bank.map(q => [q.id, q]))
  const rows = saved.ids.map(id => pool.get(id))
  // 无法确认题目身份或顺序时，只重抽本组；绝不把原下标答案套给不同题。
  if (rows.some(q => !q)) return null

  return rows
}

export function restoreQuizGroup(saved, bank, size, mode) {
  const rows = quizGroupRows(saved, bank, size)
  if (!rows) return null
  const rawAnswers = record(saved.answers) ? saved.answers : {}
  const rawConfirmed = new Set(Array.isArray(saved.confirmed) ? saved.confirmed.filter(Number.isInteger) : [])
  const answers = {}
  const confirmed = []
  const complete = new Set()
  rows.forEach((q, index) => {
    if (!Object.hasOwn(rawAnswers, index)) return
    const repaired = recoverAnswer(q, rawAnswers[index])
    if (!repaired) return
    answers[index] = repaired.value
    if (!repaired.intact || !hasQuizAnswer(q, repaired.value)) return
    complete.add(index)
    // 单选/判断在练习模式选中时本来就立即确认，恢复合法选择时也恢复其锁定。
    if (mode === 'practice' && (rawConfirmed.has(index) || q.type === 'choice' || q.type === 'judge')) {
      confirmed.push(index)
    }
  })
  const allComplete = rows.length > 0 && complete.size === rows.length
  return {
    rows, answers, confirmed,
    submitted: mode === 'exam' ? saved.submitted === true && allComplete
      : rows.length > 0 && confirmed.length === rows.length
  }
}

// 首页继续学习仅接受本站普通练习的记录，坏记录不得拖垮首页或拼出错误链接。
export function quizRecent(value) {
  if (!record(value) || value.name !== '课程刷题' || typeof value.title !== 'string' ||
    !value.title.trim() || !Number.isFinite(value.time) || value.time <= 0 ||
    typeof value.search !== 'string' || (value.search !== '' && !/^\?[^#\x00-\x1f\x7f]*$/.test(value.search))) return null
  return {name:value.name, title:value.title, time:value.time, search:value.search}
}
