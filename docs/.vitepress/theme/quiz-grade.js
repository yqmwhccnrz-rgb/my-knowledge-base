// 判分规则纯函数（P1-3）：从 Quiz.vue 抽出，便于单元测试。
export function normalize(s) {
  return String(s).trim().toLowerCase()
}

export function fillAnswers(blank) {
  const value = blank.answer
  return Array.isArray(value) ? value : value == null ? [] : [value]
}

// 程序填空采用区分大小写的词法匹配；仅忽略 token 之间的空白。
// 保留字符串内容、变量边界和连续运算符（例如 ++、**、.*），避免把非法代码判为正确。
const CODE_TOKEN = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|>>>|<<=|>>=|\*\*|\.\*|\.\/|\.\^|\+\+|--|==|!=|<=|>=|&&|\|\||\+=|-=|\*=|\/=|::|->|<<|>>|[^\s]/g
export function isProgramBlankCorrect(blank, answer) {
  if (typeof answer !== 'string' || !answer.trim()) return false
  const key = value => JSON.stringify(String(value).match(CODE_TOKEN) || [])
  return fillAnswers(blank).some(value => key(value) === key(answer))
}
// 仅显式标注的数值题允许十进制等值写法，不用浮点容差，避免近似错误被判正确。
function decimalKey(value) {
  const m = /^([+-]?)(\d+)(?:\.(\d+))?(%?)$/.exec(value)
  if (!m) return null
  const integer = m[2].replace(/^0+(?=\d)/, '')
  const fraction = (m[3] || '').replace(/0+$/, '')
  const negative = m[1] === '-' && (integer !== '0' || fraction)
  return (negative ? '-' : '') + integer + (fraction ? '.' + fraction : '') + m[4]
}
export function isFillCorrect(blank, a) {
  if (typeof a !== 'string' || !a.trim()) return false
  const key = value => {
    const text = blank.matchCase ? String(value).trim() : normalize(value)
    if (blank.type !== 'fill') return text
    return text.replace(/−/g, '-').replace(/\s*[;；，、]\s*/g, ';')
      .replace(/\s*([,+\-*/=])\s*/g, '$1')
  }
  // 仅显式标记为顺序不限的列举题按集合顺序无关匹配。
  // 不放宽多空公式填空、代码题的顺序、个数或大小写。
  if (blank.answerOrder === 'any') {
    const listKey = value => JSON.stringify(key(value).split(/[;；，、,\/\s]+/).filter(Boolean).sort())
    const got = listKey(a)
    return fillAnswers(blank).some(ans => listKey(ans) === got)
  }
  const got = key(a)
  return got !== '' && fillAnswers(blank).some(ans => {
    const expected = key(ans)
    if (expected === got) return true
    // 保留百分号单位，不自动将百分数、小数、科学计数或多空公式互相转换。
    if (blank.type === 'fill' && blank.numericEquivalent === true) {
      const number = decimalKey(expected)
      if (number !== null && number === decimalKey(got)) return true
    }
    // 仅参考答案已明确使用分隔符的位置接受英文逗号。
    // 不把公式内部原有逗号、数字小数点、代码语法或答案顺序全局改写。
    if (blank.type !== 'fill' || !expected.includes(';')) return false
    const parts = expected.split(';')
    if (parts.some(part => !part)) return false
    const pattern = parts.map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[;,]')
    return new RegExp('^' + pattern + '$').test(got)
  })
}

// 多选题严格匹配：排序后比较（集合相等，不计顺序）
export function multiStrict(user, answer) {
  if (!Array.isArray(user) || !Array.isArray(answer)) return false
  const norm = (x) => [...x].sort((m, n) => m - n).join(',')
  return norm(user) === norm(answer)
}

// 多选题部分得分：正确选中数/正确总数 - 错选惩罚，范围 [0,1]。
// 规则明确：score = max(0, (命中 - 错选) / 正确总数)。全对时=1。
export function multiPartial(user, answer) {
  if (!Array.isArray(user) || !Array.isArray(answer) || answer.length === 0) return 0
  const u = new Set(user), a = new Set(answer)
  let hit = 0, wrong = 0
  for (const x of a) u.has(x) ? hit++ : 0
  for (const x of u) if (!a.has(x)) wrong++
  return Math.max(0, (hit - wrong) / a.size)
}

// 单题判分：返回 0/1（练习模式严格）；多选可返回部分分
export function gradeQuestion(q, answer, { partialMulti = false } = {}) {
  if (q.type === 'essay') return null // 主观题需人工判断，不计分
  if (q.type === 'fill') return isFillCorrect(q, answer) ? 1 : 0
  if (q.type === 'program') {
    if (!answer) return 0
    return (q.blanks || []).every((blk, b) => answer[b] != null && isProgramBlankCorrect(blk, answer[b])) ? 1 : 0
  }
  if (q.type === 'multi') {
    if (partialMulti) return multiPartial(answer, q.answer)
    return multiStrict(answer, q.answer) ? 1 : 0
  }
  return answer === q.answer ? 1 : 0
}

// 难度筛选：题目 difficulty 缺失时视为未知（不参与筛选时的严格匹配）
export function matchesDifficulty(q, diff) {
  if (!diff || diff === 'all') return true
  return q.difficulty === diff
}

// 普通习题按课程注册表的非 CPA 科目白名单加载，避免「全部」模式抽到 CPA 题。
export function generalQuizOptions(subjects) {
  return subjects.filter(s => s.enabled && s.questionKey && s.group !== 'cpa')
    .sort((a, b) => a.sort - b.sort)
    .map(s => ({ key: s.questionKey, label: s.name }))
}

export function generalQuizBank(questions, options) {
  const allowed = new Set(options.filter(s => s.key !== 'all').map(s => s.key))
  return questions.filter(q => allowed.has(q.note))
}
