// 先构建再预演。--emit graph 或 --emit links 只向标准输出发送选中的候选 JSON。
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { resolvedTargets, noteAnchors } from './notes/targets.mjs'
import { readBuiltNote } from './read-built-note.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distNotes = path.join(root, 'docs', '.vitepress', 'dist', 'notes')
const subjects = JSON.parse(fs.readFileSync(path.join(root, 'docs/public/data/subjects.json'), 'utf8'))

const { values:{ emit } } = parseArgs({ options:{ emit:{ type:'string' } } })
assert(emit === undefined || ['graph','links'].includes(emit), '仅支持 --emit graph 或 --emit links')
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'docs/public/data', name + '.json'), 'utf8'))
const graph = read('knowledge-points')
const previous = read('question-links')
const questions = read('questions')
const pages = new Map()
const REL_TYPES = ['prerequisite', 'derived_from', 'application', 'contrast', 'related_to']

// 从构建产物提取 h2/h3 的 id 与文本（真实锚点，不做猜测）
function headings(file) {
  const html = fs.readFileSync(file, 'utf8')
  const re = /<h([23])[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g
  const out = []
  let m
  while ((m = re.exec(html)) !== null) {
    // 清理零宽空格等不可见字符（公众号复制常见），并压缩空白
    const label = m[3].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')
      .replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim()
    if (!label || label === '全书目录') continue
    out.push({ level: Number(m[1]), id: m[2], label })
  }
  if (path.basename(file) === 'overview.html') {
    for (const node of graph.chapters.filter(n => n.subjectId === 'overview')) {
      const id = node.notePath.split('#')[1]
      assert(html.includes(`<ul id="${id}"`), node.notePath + ' 导览目标失效')
      out.push({ level:2, id, label:node.label })
    }
  }
  assert(out.length, file + ' 无有效标题')
  return out
}

const chapters = []
const knowledgePoints = []

for (const s of subjects) {
  if (!s.notePath || !s.notePath.startsWith('/notes/')) continue
  const fileName = s.notePath.split('/').pop().replace('.html', '') + '.html'
  const hs = headings(path.join(distNotes, fileName))
  pages.set(s.notePath, hs)
  // 章节层：H2
  for (const h of hs.filter((x) => x.level === 2)) {
    chapters.push({
      id: `ch:${s.id}:${h.id}`,
      label: h.label,
      subjectId: s.id,
      level: 'chapter',
      notePath: `${s.notePath}#${h.id}`
    })
  }
  // 知识点层：每篇取前 6 个 H3（代表性知识点，控制规模），仅当锚点真实存在
  for (const h of hs.filter((x) => x.level === 3).slice(0, 6)) {
    knowledgePoints.push({
      id: `kp:${s.id}:${h.id}`,
      label: h.label,
      subjectId: s.id,
      level: 'knowledge',
      type: 'concept',
      notePath: `${s.notePath}#${h.id}`
    })
  }
}

// 关系：课程级关系由 knowledge-graph.json 承载，本文件只描述章节/知识点层。
// 知识点层按同课程文档顺序建立「前一知识点 → 后一知识点」的 related_to 关系。
const relations = []
for (const s of subjects) {
  const kps = knowledgePoints.filter((k) => k.subjectId === s.id)
  for (let i = 1; i < kps.length; i++) {
    relations.push({ from: kps[i - 1].id, to: kps[i].id, type: 'related_to' })
  }
}

const out = {
  version: 2,
  description: '知识点级图谱：课程（来自 knowledge-graph.json）+ 章节层（笔记 H2）+ 知识点层（笔记 H3，每篇取前 6 个代表）。所有锚点从构建产物提取，确保有效。',
  relationTypes: REL_TYPES,
  chapters,
  knowledgePoints,
  relations
}

const ids = new Set([...chapters, ...knowledgePoints].map(node => node.id))
for (const node of [...graph.chapters, ...graph.knowledgePoints]) {
  assert(ids.has(node.id), '生成将丢失已有图谱节点 ' + node.id)
}

// 与知识图谱共用构建产物的真实标题。按科目、章节限定同名考点的搜索范围。
const { chapterOf } = await import('../docs/.vitepress/theme/cpa-practice.js')
const links = structuredClone(previous)
for (const s of subjects.filter(s => s.enabled && s.questionKey)) {
  const hs = pages.get(s.notePath)
  const clean = title => title.replace(/^\d+(?:\.\d+)+\s*/, '').replace(/（★.*?）/g, '').trim()
  const { chapters, sections, byId } = links[s.questionKey]
  assert.equal(links[s.questionKey].path, s.notePath)
  const anchors = noteAnchors(readBuiltNote(path.basename(s.notePath)))
  for (const [id] of [...Object.values(chapters), ...Object.values(sections)]) {
    assert(anchors.has(id), s.notePath + ' 失效锚点 ' + id)
  }
  for (const h of hs) {
    if (h.level !== 2) continue
    const number = h.label.match(/^第\s*(\d+)\s*章/)?.[1]
    if (number && !Object.hasOwn(chapters, number)) chapters[number] = [h.id, h.label]
  }
  for (const q of questions.filter(q => q.note === s.questionKey)) {
    if (byId?.[q.id] || sections['@' + q.id] || Object.hasOwn(sections, q.topic)) continue
    const n = chapterOf(q)
    const topic = q.topic?.split('·').at(-1).replace(/^第\s*\d+\s*章\s*/, '').trim()
    const hits = topic?.length >= 2 ? hs.filter(h => h.level === 3 &&
      (n === 'other' || h.label.startsWith(n+'.')) && clean(h.label) === topic) : []
    if (hits.length === 1) {
      sections[q.topic] = [hits[0].id, clean(hits[0].label)]
    }
  }
}
const before = resolvedTargets(questions, previous)
const after = resolvedTargets(questions, links)
for (const [key, rows] of Object.entries(before)) {
  for (const [i, row] of rows.entries()) {
    assert.deepEqual(after[key][i], row, row[0] + ' 回查目标发生变化')
  }
}
if (emit) {
  console.log(JSON.stringify(emit === 'graph' ? out : links, null, 2))
} else {
  console.log(`只读预演：${chapters.length} 章级节点，${knowledgePoints.length} 代表点，${questions.length} 道题回查目标不变`)
}
