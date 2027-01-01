// 索引和分片由同一权威题库构建，身份和原顺序不改变。
export const CPA_BATCH_SIZE = 24
export function cpaBatchKey(note, ordinal) {
  return note + '-b' + Math.floor(ordinal / CPA_BATCH_SIZE)
}
function batchesFor(index, batchKey) {
  const counts = new Map(), byId = new Map(), batches = new Map()
  for (const row of index) {
    const ordinal = counts.get(row.note) || 0
    counts.set(row.note, ordinal + 1)
    const key = batchKey(row.note, ordinal)
    byId.set(row.id, key)
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(row)
  }
  return {byId, batches}
}
export function cpaBatches(index) { return batchesFor(index, cpaBatchKey) }
export const GENERAL_BATCH_SIZE = 24
export function generalBatchKey(note, ordinal) {
  return note + '-b' + Math.floor(ordinal / GENERAL_BATCH_SIZE)
}
export function generalBatches(index) { return batchesFor(index, generalBatchKey) }
// 单科直达时可能根本没有加载全库索引，先验证正文自身的最小数据契约。
const generalTypes = new Set(['choice','judge','multi','fill','program','essay'])
const nonEmptyText = value => typeof value === 'string' && !!value.trim()
const textAnswers = value => Array.isArray(value)
  ? value.length > 0 && value.every(nonEmptyText) : nonEmptyText(value)
export function validateGeneralRows(rows, subjects) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('empty general subject bank')
  const keys = new Set(subjects), ids = new Set()
  for (const q of rows) {
    if (!q || !nonEmptyText(q.id) || ids.has(q.id) || !keys.has(q.note) ||
        !generalTypes.has(q.type) || !nonEmptyText(q.topic) || !nonEmptyText(q.question) ||
        !nonEmptyText(q.explanation)) throw new Error('invalid general question')
    ids.add(q.id)
    if (['choice','judge','multi'].includes(q.type)) {
      const options = q.options
      const optionIndex = a => Number.isInteger(a) && a >= 0 && a < options.length
      if (!Array.isArray(options) || options.length < 2 || !options.every(nonEmptyText) ||
          new Set(options.map(o => o.trim())).size !== options.length ||
          (q.type === 'multi' ? !Array.isArray(q.answer) || !q.answer.length ||
            new Set(q.answer).size !== q.answer.length || !q.answer.every(optionIndex) : !optionIndex(q.answer)))
        throw new Error('invalid general question options')
    } else if (q.type === 'program') {
      if (typeof q.answer !== 'string' || !Array.isArray(q.blanks) || !q.blanks.length ||
          !q.blanks.every(blank => blank && textAnswers(blank.answer))) throw new Error('invalid general program question')
    } else if (q.type === 'fill' ? !textAnswers(q.answer) : !nonEmptyText(q.answer)) {
      throw new Error('invalid general question answer')
    }
  }
  return rows
}

export function generalIndex(rows) {
  const stems = new Map()
  return rows.map(q => {
    const stem = String(q.question || '').trim()
    if (!stems.has(stem)) stems.set(stem, stems.size)
    return [q.id, q.note, q.type, q.topic, stems.get(stem)]
  })
}
export function parseGeneralIndex(rows, subjects) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('empty general index')
  const keys = new Set(subjects), ids = new Set()
  return rows.map(row => {
    if (!Array.isArray(row) || row.length !== 5 ||
        typeof row[0] !== 'string' || !row[0] || ids.has(row[0]) ||
        !keys.has(row[1]) || !generalTypes.has(row[2]) ||
        typeof row[3] !== 'string' || !Number.isSafeInteger(row[4]) || row[4] < 0) {
      throw new Error('invalid general index')
    }
    ids.add(row[0])
    return {id:row[0], note:row[1], type:row[2], topic:row[3], stemKey:row[4]}
  })
}
export function verifyGeneralBatch(expected, rows, note) {
  if (!expected?.length || expected.length !== rows.length || rows.some((q,i) =>
    q.id !== expected[i].id || q.note !== note || q.type !== expected[i].type || q.topic !== expected[i].topic)) {
    throw new Error('general question partition does not match index')
  }
}
export function verifyGeneralSubject(index, rows, note) {
  verifyGeneralBatch(index.filter(q => q.note === note), rows, note)
}
