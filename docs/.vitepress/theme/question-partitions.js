// 索引和分片由同一权威题库构建，身份和原顺序不改变。
export const CPA_BATCH_SIZE = 24
export function cpaBatchKey(note, ordinal) {
  return note + '-b' + Math.floor(ordinal / CPA_BATCH_SIZE)
}
export function cpaBatches(index) {
  const counts = new Map(), byId = new Map(), batches = new Map()
  for (const row of index) {
    const ordinal = counts.get(row.note) || 0
    counts.set(row.note, ordinal + 1)
    const key = cpaBatchKey(row.note, ordinal)
    byId.set(row.id, key)
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(row)
  }
  return {byId, batches}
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
        !keys.has(row[1]) || typeof row[2] !== 'string' ||
        typeof row[3] !== 'string' || !Number.isSafeInteger(row[4]) || row[4] < 0) {
      throw new Error('invalid general index')
    }
    ids.add(row[0])
    return {id:row[0], note:row[1], type:row[2], topic:row[3], stemKey:row[4]}
  })
}
export function verifyGeneralSubject(index, rows, note) {
  const expected = index.filter(q => q.note === note)
  if (expected.length !== rows.length || rows.some((q,i) =>
    q.id !== expected[i].id || q.note !== note || q.type !== expected[i].type || q.topic !== expected[i].topic)) {
    throw new Error('general subject bank does not match index')
  }
}
