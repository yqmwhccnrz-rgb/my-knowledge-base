import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { inspectNote } from './parse.mjs'
import { checkChapters } from './catalog.mjs'

function analyze(course, text) {
  const headings = []
  const parts = { math:[], code:[], tables:[], markup:[], paragraphs:[] }
  const stats = inspectNote(course.notePath.split('/').pop().replace('.html','.md'), text, headings, parts)
  checkChapters(course, headings)
  return { headings, parts, stats }
}

// 用源码唯一片段定位，保留片段外的字节。替换内容从不当作正则或模板执行。
export function review(course, original, edits) {
  const before = analyze(course, original)
  const locations = edits.map(edit => {
    assert(['format','rewrite','correct'].includes(edit.mode), '不支持的修改类型')
    assert(typeof edit.before === 'string' && edit.before.trim() && typeof edit.after === 'string' && edit.after.trim(), '需要非空的原片段和候选片段')
    assert(edit.before !== edit.after && !edit.after.includes('\r'), '无变化或含非 LF 换行')
    const start = original.indexOf(edit.before)
    assert(start >= 0 && original.lastIndexOf(edit.before) === start, course.id + ' 原片段不存在或位置不唯一')
    const end = start + edit.before.length
    const line = original.slice(0,start).split('\n').length
    const last = line + edit.before.split('\n').length - 1
    const section = before.headings.findLast(h => h.line <= line)
    assert(section && section.line < line && !before.headings.some(h => h.line > line && h.line <= last), '修改应在单一标题下，不得跨节')
    const chapter = before.headings.findLast(h => h.level === 2 && h.line <= line)
    const number = chapter?.title.match(/^第\s*(\d+)\s*章/)?.[1]
    const source = course.chapters.get(number)
    assert(source, '批处理仅接受已登记来源的编号章')
    if (edit.mode === 'rewrite') {
      const numbers = s => s.match(/[+−-]?\d+(?:[.,]\d+)*[%％‰]?/g)
      assert(isDeepStrictEqual(numbers(edit.before), numbers(edit.after)), '润色涉及数值变动，请改用专业修订')
    }
    if (edit.mode !== 'format') {
      assert(typeof edit.evidence === 'string' && edit.evidence.trim(), '正文修订缺少来源版本和页码或节号')
    } else {
      const visible = text => text.replace(/[ \t\n]+/g, '')
      assert.equal(visible(edit.before), visible(edit.after), '排版任务改变了文字或符号')
    }
    assert(!/\{\{|^\s*<<<|<!--\s*@include|<\/?(?:script|style|iframe)\b/im.test(edit.after), '不允许导入模板表达式、脚本或外部包含')
    return { start, end, line, section:section.title, source, edit }
  }).sort((a,b) => a.start - b.start)
  let text = original
  for (let i = locations.length - 1; i >= 0; i--) {
    const change = locations[i]
    if (i + 1 < locations.length) assert(change.end <= locations[i + 1].start, '片段重叠')
    text = text.slice(0,change.start) + change.edit.after + text.slice(change.end)
  }
  assert(text !== original, '候选稿无实际变化')
  const directives = s => s.match(/\{\{|^\s*<<<|<!--\s*@include/gm)
  assert(isDeepStrictEqual(directives(text), directives(original)), '模板表达式或外部包含发生变化')
  const after = analyze(course, text)
  const names = list => list.map(h => [h.level,h.title])
  assert(isDeepStrictEqual(names(before.headings), names(after.headings)), '标题或章节顺序变化，请单独审核锚点迁移')
  assert(isDeepStrictEqual(before.parts.markup, after.parts.markup), '容器、链接或图示变动，请单独审核')
  const changes = ['math','code','tables'].filter(k => !isDeepStrictEqual(before.parts[k],after.parts[k]))
  if (changes.length) {
    assert(edits.every(e => e.mode === 'correct'), '受保护内容变化 ' + changes.join(', '))
    assert(edits.length === 1, '公式、代码或表格修订请按课程每次单独审核一处')
  }
  const selfTests = s => s.match(/^\*\*试一试\*\*/gm)?.length
  assert.equal(selfTests(text), selfTests(original), '自测题数发生变化')
  const counts = new Map()
  for (const p of before.parts.paragraphs) counts.set(p, (counts.get(p) || 0) + 1)
  const seen = new Set()
  for (const p of after.parts.paragraphs) {
    if (p.length < 60) continue
    assert(!seen.has(p) || counts.get(p) > 0, '新增重复段落 ' + p.slice(0,30))
    seen.add(p)
    if (counts.has(p)) counts.set(p, counts.get(p) - 1)
  }
  return { text, stats:after.stats, locations, changes }
}
