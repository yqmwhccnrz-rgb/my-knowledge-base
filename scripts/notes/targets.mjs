import assert from 'node:assert/strict'
import { chapterOf } from '../../docs/.vitepress/theme/cpa-practice.js'

// 与 QuestionNote.vue 一样，先取特殊章键，再取题号、小节和默认章节。
export function resolvedTargets(questions, links) {
  const result = {}
  for (const q of questions) {
    const note = links[q.note]
    assert(note, q.id + ' 缺少课程映射')
    const keys = note.byId?.[q.id]
    const section = note.sections['@' + q.id] || note.sections[q.topic]
    const targets = keys ? keys.map(key => note.chapters[key]) : [section || note.chapters[chapterOf(q)]]
    assert(targets.length && targets.every(t => t?.[0] && t[1]), q.id + ' 缺少笔记目标')
    const type = keys ? 'byId' : section ? 'section' : 'chapter'
    const rows = result[q.note] ??= []
    rows.push([q.id, type, ...targets.map(t => t[0])])
  }
  return result
}
