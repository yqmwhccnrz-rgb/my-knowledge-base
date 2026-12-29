// 一次性生成知识点级图谱数据（P1-2）：从构建产物 dist 提取真实锚点，确保引用 100% 有效。
// 用法：先 npm run build，再 node scripts/gen-knowledge-points.mjs
// 输出：docs/public/data/knowledge-points.json（生成后人工复核并提交，不进日常构建）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distNotes = path.join(root, 'docs', '.vitepress', 'dist', 'notes')
const subjects = JSON.parse(fs.readFileSync(path.join(root, 'docs/public/data/subjects.json'), 'utf8'))

const REL_TYPES = ['prerequisite', 'derived_from', 'application', 'contrast', 'related_to']

// 从构建产物提取 h2/h3 的 id 与文本（真实锚点，不做猜测）
function headings(file) {
  if (!fs.existsSync(file)) return []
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
  return out
}

const chapters = []
const knowledgePoints = []
let anchorErrors = 0

for (const s of subjects) {
  if (!s.notePath || !s.notePath.startsWith('/notes/')) continue
  const fileName = s.notePath.split('/').pop().replace('.html', '') + '.html'
  const hs = headings(path.join(distNotes, fileName))
  const subjectAnchors = new Set(hs.map((h) => h.id))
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
    if (!subjectAnchors.has(h.id)) { anchorErrors++; continue }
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

fs.writeFileSync(path.join(root, 'docs/public/data/knowledge-points.json'), JSON.stringify(out, null, 2))
console.log(`生成 knowledge-points.json：${chapters.length} 章节 / ${knowledgePoints.length} 知识点 / ${relations.length} 关系`)
if (anchorErrors) console.warn(`警告：${anchorErrors} 个锚点未通过产物校验（已跳过）`)

// 与知识图谱共用构建产物的真实标题。按科目、章节限定同名考点的搜索范围。
const { chapterOf } = await import('../docs/.vitepress/theme/cpa-practice.js')
const questions = JSON.parse(fs.readFileSync(path.join(root, 'docs/public/data/questions.json'), 'utf8'))
const previous = JSON.parse(fs.readFileSync(path.join(root, 'docs/public/data/question-links.json'), 'utf8'))
const links = {}
let chapterCount = 0, sectionCount = 0
for (const s of subjects.filter(s => s.enabled && s.questionKey)) {
  const hs = headings(path.join(distNotes, path.basename(s.notePath)))
  const clean = title => title.replace(/^\d+(?:\.\d+)+\s*/, '').replace(/（★.*?）/g, '').trim()
  const chapters = {}, sections = {}
  for (const h of hs) {
    if (h.level !== 2) continue
    const number = h.label.match(/^第\s*(\d+)\s*章/)?.[1]
    if (number) chapters[number] = [h.id, h.label]
  }
  for (const q of questions.filter(q => q.note === s.questionKey)) {
    const n = chapterOf(q)
    const topic = q.topic?.split('·').at(-1).replace(/^第\s*\d+\s*章\s*/, '').trim()
    const hits = topic?.length >= 2 ? hs.filter(h => h.level === 3 &&
      (n === 'other' || h.label.startsWith(n+'.')) && clean(h.label) === topic) : []
    if (hits.length === 1) {
      sections[q.topic] = [hits[0].id, clean(hits[0].label)]
      sectionCount++
    } else if (chapters[n]) chapterCount++
  }
  const existing = previous[s.questionKey]
  for (const [key, target] of Object.entries(existing.sections)) {
    if (key.startsWith('@')) sections[key] = target
  }
  links[s.questionKey] = { path:s.notePath, chapters, sections, byId:existing.byId }
}
fs.writeFileSync(path.join(root, 'docs/public/data/question-links.json'), JSON.stringify(links, null, 2))
console.log('题目回链：小节', sectionCount, '章', chapterCount, '科目', questions.length - sectionCount - chapterCount)
