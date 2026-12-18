// 只读检索问答的检索逻辑（P2-1）：纯函数，无大模型、不生成内容。
// 从真实笔记 chunk 中找证据，返回可点击引用；无证据时返回空，由 UI 明确提示资料不足。

export function tokenize(q) {
  return String(q || '').toLowerCase().split(/[\s,，。？?、]+/).filter((t) => t.length >= 2)
}

// 中文按 2-gram 切分，提升无空格文本的召回
export function ngrams(text, n = 2) {
  const s = String(text || '').toLowerCase().replace(/[\s\p{P}]/gu, '')
  const out = []
  for (let i = 0; i <= s.length - n; i++) out.push(s.slice(i, i + n))
  return out
}

export function searchChunks(chunks, query, { limit = 5, subjectId = 'all' } = {}) {
  const terms = tokenize(query)
  if (!terms.length) return []
  const grams = new Set(terms.flatMap((t) => (t.length >= 2 ? ngrams(t) : [])))
  const scored = []
  for (const c of chunks) {
    if (subjectId !== 'all' && c.subjectId !== subjectId) continue
    const head = (c.heading || '').toLowerCase()
    const text = (c.text || '').toLowerCase()
    let score = 0
    for (const t of terms) {
      if (head.includes(t)) score += 6
      if (text.includes(t)) score += 3
    }
    // 2-gram 命中：对中文长词有较好召回
    const textGrams = ngrams(c.text || '')
    for (const g of grams) if (textGrams.includes(g)) score += 0.5
    if (score > 0) scored.push({ ...c, score: Math.round(score * 10) / 10 })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}

// 抽取式片段：从命中文本中截取包含关键词的上下文，避免整段照搬
export function excerpt(text, query, max = 220) {
  const s = String(text || '')
  const terms = tokenize(query)
  const lower = s.toLowerCase()
  let pos = -1
  for (const t of terms) {
    const i = lower.indexOf(t)
    if (i >= 0) { pos = i; break }
  }
  if (pos < 0) return s.slice(0, max)
  const start = Math.max(0, pos - 60)
  const end = Math.min(s.length, start + max)
  return (start > 0 ? '…' : '') + s.slice(start, end) + (end < s.length ? '…' : '')
}
