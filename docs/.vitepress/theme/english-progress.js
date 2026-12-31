// 英语练习旧版记录可能缺字段，按当前题目恢复合法值，不转换答案类型。
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(x))
const modes = ['phrase','reading','writing','translation','phrasebook','longsentence','dictation']
const levels = ['all','CET-4','CET-6']

export function englishFilters(value) {
  return {
    mode:record(value) && modes.includes(value.mode) ? value.mode : 'phrase',
    level:record(value) && levels.includes(value.level) ? value.level : 'all'
  }
}

export function englishPosition(value, rows) {
  return typeof value === 'string' ? Math.max(0, rows.findIndex(row => row.id === value)) : 0
}

export function restoreEnglishItem(value, mode, item) {
  const saved = record(value) ? value : {}
  const rawAnswers = record(saved.answers) ? saved.answers : {}
  const answers = {}
  let complete = false
  if (mode === 'phrase') {
    const keys = Object.keys(item.answers)
    const options = new Set(item.bank.map(option => option.key))
    for (const key of keys) {
      if (Object.hasOwn(rawAnswers, key) && options.has(rawAnswers[key])) answers[key] = rawAnswers[key]
    }
    complete = keys.length > 0 && Object.keys(answers).length === keys.length
  } else if (mode === 'reading') {
    item.questions.forEach((q, i) => {
      const v = rawAnswers[i]
      if (Object.hasOwn(rawAnswers, i) && Number.isInteger(v) && v >= 0 && v < q.options.length) answers[i] = v
    })
    complete = item.questions.length > 0 && Object.keys(answers).length === item.questions.length
  }
  const subjective = mode === 'writing' || mode === 'translation'
  const validDraft = subjective && typeof saved.draft === 'string'
  return {
    draft:validDraft ? saved.draft : '',
    answers,
    submitted:saved.submitted === true && complete,
    // 已对照参考后用户仍可编辑或清空草稿，合法空字符串仍保留旧揭晓状态。
    revealed:saved.revealed === true && (mode === 'longsentence' || validDraft)
  }
}

export function dictationDrafts(value) {
  if (!record(value)) return {}
  // 保留语法合法的旧题号草稿，即使新版题库暂未收录该题；只剔除异常字段。
  return Object.fromEntries(Object.entries(value).filter(([key, text]) => /^d\d+$/.test(key) && typeof text === 'string'))
}

export function dictationPosition(value, rows) {
  const saved = record(value) ? value : {}
  const units = [...new Set(rows.map(row => row.unit))].sort((a,b) => a-b)
  const unit = Number.isInteger(saved.unit) && units.includes(saved.unit) ? saved.unit : (units[0] ?? 1)
  const groups = [...new Set(rows.filter(row => row.unit === unit).map(row => row.group))].sort((a,b) => a-b)
  const group = Number.isInteger(saved.group) && groups.includes(saved.group) ? saved.group : (groups[0] ?? 1)
  return {unit, group}
}

export function listeningId(value) {
  if (typeof value !== 'string') return null
  const match = /^c([1-5])-(\d+)(?:-(\d+))?$/.exec(value)
  if (!match) return null
  const chapter = Number(match[1])-1
  const row = Number(match[2])
  const clip = match[3] === undefined ? null : Number(match[3])
  if (!Number.isSafeInteger(row) || row < 1 || (clip !== null && (!Number.isSafeInteger(clip) || clip < 1))) return null
  return {chapter,row,clip}
}

export function listeningRequestedFilter(value, groups) {
  const id = listeningId(value)
  if (!id) return null
  const p = Math.floor((id.row-1)/(id.chapter === 4 ? 1 : 3))
  return groups[id.chapter]?.parts[p] ? {c:id.chapter,p,single:true} : null
}

export function listeningFilter(value, groups, readLegacyOpen = () => null) {
  const saved = record(value) ? value : {}
  const c = Number.isInteger(saved.c) && groups[saved.c]?.parts.length ? saved.c : 0
  const validChapter = c === saved.c
  let p = validChapter && Number.isInteger(saved.p) && saved.p >= 0 ? saved.p : 0
  let migratedOpen = null
  // 旧综合训练每组三套，迁移到当前每组一套。坏 ID 绝不调用 split 或生成错误路径。
  if (validChapter && c === 4 && (saved.single === undefined || saved.single === false)) {
    const start = p * 3
    if (Number.isSafeInteger(start) && groups[c].parts[start]) {
      p = start
      const old = readLegacyOpen(start)
      const id = listeningId(old)
      if (id?.chapter === 4 && id.row > start && id.row <= start + 3 && groups[c].parts[id.row-1]) {
        p = id.row-1
        migratedOpen = old
      }
    } else p = 0
  }
  if (!groups[c]?.parts[p]) p = 0
  return {c,p,single:true,migratedOpen}
}

export function listeningView(value) {
  return {en:record(value) && value.en === true, zh:record(value) && value.zh === true}
}

export function listeningTime(value, duration) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 &&
    Number.isFinite(duration) && duration > 0 && value <= duration ? value : null
}

export function listeningRate(value, speeds) {
  return speeds.includes(value) ? value : 1
}

export function listeningRecent(value) {
  if (!record(value) || value.name !== '英语听力' || typeof value.title !== 'string' ||
    !value.title.trim() || !Number.isFinite(value.time) || value.time <= 0 ||
    typeof value.search !== 'string' || !value.search.startsWith('?resume=') ||
    !listeningId(value.search.slice('?resume='.length))) return null
  return {name:value.name,title:value.title,time:value.time,search:value.search}
}
