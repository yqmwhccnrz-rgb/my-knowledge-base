#!/usr/bin/env node
// 从 docs/notes/*.md 生成轻量检索索引：只含标题/章节/摘要/路由，不存全文。
// 用法：node scripts/build-search-index.mjs
import fs from 'node:fs'
import { groups, descriptions, entries } from '../docs/.vitepress/theme/courseGroups.js'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const notesDir = path.join(root, 'docs', 'notes')
const out = path.join(root, 'docs', 'public', 'data', 'search-index.json')

const subjects = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'public', 'data', 'subjects.json'), 'utf8'))
const bySlug = new Map(subjects.map((s) => [path.basename(s.notePath, '.html'), s]))

// 导览由 Vue 渲染，检索与问答共用页面的课程描述。
function noteBody(slug, raw) {
  if (slug !== 'overview') return raw.replace(/^---\n[\s\S]*?\n---\n/, '')
  const headings = { CPA: 'CPA（注册会计师六科）', '408': '408 统考' }
  const sections = groups.map(({ name, ids }) =>
    '## ' + (headings[name] || name) + '\n' + ids.map(id => descriptions[id].join('：')).join('。'))
  return ['# 全站导览', ...sections, '## 练习入口',
    entries.map(([, label, path]) => '[' + label + '](/' + path + '.html)').join(' · ')].join('\n')
}

const index = []
for (const f of fs.readdirSync(notesDir).filter((f) => f.endsWith('.md')).sort()) {
  const slug = f.replace(/\.md$/, '')
  const raw = fs.readFileSync(path.join(notesDir, f), 'utf8')
  const body = noteBody(slug, raw)
  const title = (body.match(/^#\s+(.+)$/m) || [])[1]?.trim() || slug
  // 摘要：优先 frontmatter summary，否则取笔记概要块首段，否则取正文首段
  const summary = (raw.match(/^summary:\s*["']?(.+?)["']?\s*$/m) || [])[1]
    || (body.match(/::: info 笔记概要\s*\n\s*[-*]\s+(.+)/) || [])[1]
    || (body.match(/^(?!#|>|:|```)([^\n]{20,160})/m) || [])[1]
    || ''
  const sections = [...body.matchAll(/^#{2,3}\s+(.+)$/gm)]
    .map((m) => m[1].replace(/[*`]/g, '').trim())
    .filter(Boolean)
  const s = bySlug.get(slug)
  index.push({
    id: slug,
    title,
    summary: summary.replace(/[*_`]/g, '').slice(0, 200),
    category: s?.category || '未分类',
    level: s?.level || '',
    tags: s?.tags || [],
    notePath: `/notes/${slug}.html`,
    sections
  })
}

fs.writeFileSync(out, JSON.stringify(index, null, 1))
console.log(`检索索引: ${index.length} 篇，章节 ${index.reduce((a, x) => a + x.sections.length, 0)} 条，${(fs.statSync(out).size / 1024).toFixed(1)}KB`)

// ---------- P2-1：段落级 RAG chunk（只读问答 MVP 的检索层） ----------
// 锚点复用 knowledge-points.json 里从构建产物提取的真实 id，确保 100% 可点击。
const kpPath = path.join(root, 'docs', 'public', 'data', 'knowledge-points.json')
const anchorMap = new Map()
if (fs.existsSync(kpPath)) {
  const kp = JSON.parse(fs.readFileSync(kpPath, 'utf8'))
  for (const n of [...(kp.chapters || []), ...(kp.knowledgePoints || [])]) {
    const clean = n.label.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[*`]/g, '').trim()
    const noteSlug = (n.notePath || '').match(/\/notes\/([^.]+)\.html/)?.[1]
    if (noteSlug) anchorMap.set(noteSlug + '|' + clean, n.notePath)
  }
}

const chunks = []
for (const f of fs.readdirSync(notesDir).filter((f) => f.endsWith('.md')).sort()) {
  const slug = f.replace(/\.md$/, '')
  const raw = fs.readFileSync(notesDir + '/' + f, 'utf8')
  const body = noteBody(slug, raw)
  const s = bySlug.get(slug)
  // 按 H2/H3 切段
  const re = /^(#{2,3})\s+(.+)$/gm
  const marks = []
  let m
  while ((m = re.exec(body)) !== null) marks.push({ start: m.index, end: m.index + m[0].length, level: m[1].length, title: m[2].replace(/[*`]/g, '').trim() })
  for (let i = 0; i < marks.length; i++) {
    const cur = marks[i]
    const nextStart = i + 1 < marks.length ? marks[i + 1].start : body.length
    let text = body.slice(cur.end, nextStart)
      .replace(/```[\s\S]*?```/g, ' ')   // 去代码块
      .replace(/\$\$[\s\S]*?\$\$/g, ' ') // 去块公式
      .replace(/\$[^$]+\$/g, ' ')        // 去行内公式
      .replace(/<[^>]+>/g, ' ')          // 去 HTML
      .replace(/^:::[\s\S]*?:::$/gm, ' ') // 去提示块
      .replace(/\s+/g, ' ').trim()
    if (text.length < 30) continue
    const cleanTitle = cur.title.replace(/[\u200b-\u200d\ufeff]/g, '').trim()
    const notePath = anchorMap.get(slug + '|' + cleanTitle) || `/notes/${slug}.html`
    chunks.push({
      id: `${slug}-c${i}`,
      subjectId: s?.id || slug,
      notePath,
      heading: cleanTitle,
      text: text.slice(0, 600),
      source: `${s?.name || slug} · ${cleanTitle}`
      // 不写 updatedAt：检索层没有可靠的笔记内容更新时间，避免伪造字段
    })
  }
}
const ragPath = path.join(root, 'docs', 'public', 'data', 'rag-chunks.json')
fs.writeFileSync(ragPath, JSON.stringify(chunks, null, 1))
console.log(`RAG chunk: ${chunks.length} 段，${(fs.statSync(ragPath).size / 1024).toFixed(1)}KB（锚点来自构建产物，不编造）`)
