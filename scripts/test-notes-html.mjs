// 先 npm run build，再 node scripts/test-notes-html.mjs。仅检查产物，不写入数据。
import assert from 'node:assert/strict'
import { createMarkdownRenderer } from 'vitepress'
import config from '../docs/.vitepress/config.mjs'
import { demos, picture } from '../docs/.vitepress/demos.mjs'
import { chapterOf } from '../docs/.vitepress/theme/cpa-practice.js'
import decode from '../docs/.vitepress/decode.mjs'
import { readBuiltNote } from './read-built-note.mjs'
import { noteAnchors } from './notes/targets.mjs'
import { checkStudyDiagrams } from './test-study-diagrams.mjs'
import { readFileSync, readdirSync, statSync } from 'node:fs'
const readRaw = path => readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8')
const read = path => path.startsWith('.vitepress/dist/notes/')
  ? readBuiltNote(path.slice('.vitepress/dist/notes/'.length)) : readRaw(path)
// 按站点插件变换后的顺序比对，包含拆行推导和提示框标题。
const md = await createMarkdownRenderer('docs', config.markdown)
const normalize = s => s.trim().replace(/\s+/g, ' ')
const decodeText = s => s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, entity => md.utils.unescapeAll(entity))
function checkContent(name, source, html) {
  const env = { relativePath:'notes/' + name, path:'docs/notes/' + name }
  const tokens = md.parse(source.replace(/^---\n[\s\S]*?\n---\n/, ''), env)
  const math = [], code = []
  for (const t of tokens) {
    if (t.type === 'fence') code.push(t.content.trim())
    const parts = t.type.startsWith('container_') && t.nesting === 1
      ? md.parseInline(t.info, env)[0].children : t.children || [t]
    for (const part of parts) {
      if (part.type.startsWith('math_')) math.push(normalize(part.content))
    }
  }
  const actual = [...html.matchAll(/<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/g)]
    .map(m => normalize(decodeText(m[1])))
  const blocks = [...html.matchAll(/<pre\b[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/g)]
    .map(m => decodeText(m[1].replace(/<[^>]+>/g, '')).trim())
  assert.equal(actual.length, math.length, name + ' 公式数量')
  math.forEach((tex, i) => assert.equal(actual[i], tex, name + ' 公式 ' + (i+1)))
  assert.equal(blocks.length, code.length, name + ' 代码块数量')
  code.forEach((text, i) => assert.equal(blocks[i], text, name + ' 代码块 ' + (i+1)))
}
const anchors = new Map()
const demoKeys = []
const noteLinks = []
const noteIds = new Map()
const subjects = JSON.parse(read('public/data/subjects.json'))
const cpa = new Set(subjects.filter(s => s.group === 'cpa').map(s => s.notePath))
let linkCount = 0, solutions = 0, tableCount = 0
for (const name of readdirSync(new URL('../docs/notes/', import.meta.url)).filter(f => f.endsWith('.md'))) {
  const source = read('notes/' + name).replaceAll('\r\n', '\n')
  const src = source.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '')
  const path = '/notes/' + name.replace(/\.md$/, '.html')
  const html = read('.vitepress/dist' + path)
  assert.doesNotMatch(html, /class="katex-error"/, name)
  assert.doesNotMatch(src, /!\[[^\]]*\]\([^)]*\.svg\)|<img\s/i, name)
  for (const level of [2,3]) {
    const count = (src.match(new RegExp('^#{'+level+'} +','gm')) || []).length
    assert.equal((html.match(new RegExp('<h'+level+' id=', 'g')) || []).length, count, name+' H'+level)
  }
  if (name !== 'overview.md') {
    checkContent(name, source, html)
    const body = html.split('class="kb-lead">')[1]?.split('</main>')[0]
    assert.doesNotMatch(body, /<p>\s*:::|<p>\s*\|[^<]+?\||<p class="katex-block katex-error"/, name + ' 正文残留标记')
    for (const [, key, paper] of body.matchAll(/<figure [^>]*data-demo="(\w+)"[^>]*>(.*?)<\/figure>/gs)) {
      assert.match(paper, /class="demo-paper"><svg /, name + ' 缺少静态图')
      assert.match(paper, /class="demo-toggle"/, name + ' 缺少演示入口')
      demoKeys.push(key)
    }
    const tables = [...body.matchAll(/<div class="kb-table">\s*<table[^>]*>([\s\S]*?)<\/table>/g)]
    const originals = src.match(/^\|.*(?:\n\|.*)*/gm) || []
    assert.equal(tables.length, originals.length, name + ' 表格数量')
    const expectedRows = originals.map(raw => {
      const rows = raw.split('\n')
      const label = name + ' ' + rows[0]
      assert.ok(rows.length >= 3 && /^\|[- :|]+\|\s*$/.test(rows[1]), label + ' 缺少表头、分隔行或表体')
      const columns = rows[0].split(/(?<!\\)\|/).length - 2
      for (const row of rows) assert.equal(row.split(/(?<!\\)\|/).length - 2, columns, label + ' 列数不符')
      return rows.length - 1
    })
    // 目录会提前展示，原稿的跨科表在目录之后。
    const actualRows = tables.map(([,table]) => table.match(/<tr>/g).length)
    assert.deepEqual(actualRows.sort(), expectedRows.sort(), name + ' 正文误入表格或表格缺行')
    tableCount += tables.length
    assert.doesNotMatch(body, /<strong>(?:(?!<\/strong>).)*?<strong>/s, name + ' 嵌套加粗')
    assert.ok(body?.includes('<details class="kb-index">'), name + ' 折叠目录')
    assert.doesNotMatch(body.replace(/<[^>]*>/g, ''), /★|重要度/, name + ' 可见星级')
    const chapters = body.split('<h2 id=').filter(part => /^"[^"]+"[^>]*>第\s*\d+\s*章/.test(part))
    assert.equal(chapters.length, src.match(/^## 第\s*\d+\s*章/gm).length, name + ' 编号章节')
    assert.equal(body.match(/data-print-chapter=/g)?.length, chapters.length, name + ' 章节打印入口')
    assert.doesNotMatch(body.replace(/<pre[^>]*>[\s\S]*?<\/pre>|<code[^>]*>[\s\S]*?<\/code>/g, ''), /\*\*[^*<>]+\*\*/, name + ' 残留加粗标记')
    for (const chapter of chapters) {
      const label = name + '#' + chapter.split('"')[1]
      const parts = chapter.split('<strong>试一试</strong>')
      assert.equal(parts.length, 2, label + ' 每章一道自测')
      assert.match(parts[1], /^[\s\S]+？<\/p>\s*<details class="kb-reveal">\s*<summary>查看解析<\/summary>/, label + ' 自测后紧跟解析')
    }
    const ids = new Set([...body.matchAll(/ id="([^"]+)"/g)].map(m => m[1]))
    if (cpa.has(path)) {
      assert.match(src, /^> \*\*版本说明\*\*.*\[中注协 2026 年专业阶段考试大纲\]\(https:\/\/www\.cicpa\.org\.cn\//m, name)
    }
    noteIds.set(path, ids)
    for (const [, target, hash] of body.matchAll(/href="(?:\/notes\/|\.\/)([\w-]+\.html)#([^"]+)"/g)) {
      noteLinks.push([name, '/notes/' + target, decodeURIComponent(hash)])
    }
    for (const [, hash] of body.matchAll(/href="#([^"]+)"/g)) {
      assert.ok(ids.has(decodeURIComponent(hash)), name + ' 失效锚点 ' + hash)
    }
  }
  const answers = [...html.matchAll(/<details class="kb-reveal">\s*<summary>查看解析<\/summary>([\s\S]*?)<\/details>/g)]
  assert.equal(answers.length, src.split('<summary>查看解析</summary>').length - 1, name + ' 解析折叠')
  for (const [,body] of answers) {
    assert.ok(body.trim(), name + ' 空解析')
    assert.doesNotMatch(body, /<details|<h[23] |\$\$|&lt;\/details&gt;/, name + ' 解析边界或公式')
  }
  solutions += answers.length
  if (name === 'accounting.md') {
    const example = html.split('例题 · 权益法核算')[1]?.split('</details>')[0] || ''
    const [prompt, solution] = example.split('<details class="kb-reveal">')
    assert.match(prompt, /具有重大影响/)
    assert.equal(solution.match(/<table[ >]/g)?.length, 2)
    assert.match(solution, /长投——损益调整/)
    assert.match(solution, /1\\,105/)
  }
  anchors.set(path, noteAnchors(html))
}
assert.deepEqual(demoKeys.sort(), Object.keys(demos).sort(), '演示缺失或重复')
for (const demo of Object.values(demos)) {
  const samples = demo.steps ? Array.from({length:demo.steps}, (_,i) => [i])
    : ['min','value','max'].map(key => demo.inputs.map(input => input[key]))
  for (const values of samples) assert.doesNotMatch(picture(demo, values), /NaN|undefined|Infinity/, demo.title)
}
assert.match(picture(demos.residual, [4]), /7 − 7.1 = -0.1/)
assert.match(picture(demos.market, [50]), /均衡价格 12，均衡数量 26/)
assert.match(picture(demos.compound, [10, 2]), /121 元/)
assert.match(picture(demos.gradient, [0.1, 1]), /损失 ≈ 2.56/)
console.log('静态图和交互演示检查通过', demoKeys.length, '处')
for (const [name, target, hash] of noteLinks) {
  assert.ok(noteIds.get(target)?.has(hash), name + ' 失效笔记链接 ' + target + '#' + hash)
}
console.log('笔记间定位检查通过', noteLinks.length, '处')
const links = JSON.parse(read('public/data/question-links.json'))
const questions = JSON.parse(read('public/data/questions.json'))
const questionNotes = new Map(questions.map(q => [q.id, q.note]))
for (const [note, {path, chapters, sections}] of Object.entries(links)) {
  for (const key of Object.keys(sections)) {
    if (key.startsWith('@')) assert.equal(questionNotes.get(key.slice(1)), note, key)
  }
  assert.ok(anchors.has(path), path)
  for (const [id] of [...Object.values(chapters), ...Object.values(sections)]) {
    assert.ok(anchors.get(path).has(id),path + '#' + id)
    linkCount++
  }
}
// 核实每个按章练习入口确实能抽到该科该章的题。
const pools = new Set()
let linked = 0
for (const q of questions) {
  const course = links[q.note]
  const chapter = chapterOf(q)
  const keys = course.byId?.[q.id]
  if (keys) assert.ok(keys.length && keys.every(key => course.chapters[key]), q.id)
  assert.ok(keys || course.sections['@' + q.id] || course.sections[q.topic] || course.chapters[chapter], q.id + ' 缺少笔记定位')
  linked++
  if (chapter !== 'other') pools.add(q.note + '/' + chapter)
}
let practiceCount = 0
for (const { path } of Object.values(links)) {
  const html = read('.vitepress/dist' + path)
  for (const [, subject, chapter] of html.matchAll(/subject=([^"&]+)&amp;chapter=(\d+)">练习本章/g)) {
    assert.ok(pools.has(decodeURIComponent(subject) + '/' + chapter), path + ' 空题池 ' + chapter)
    practiceCount++
  }
}
assert.ok(practiceCount >= 306, '按章练习入口数量下降')
console.log('已定位题目', linked, '按章练习入口', practiceCount)
console.log('笔记渲染检查通过', anchors.size, '页，题库目标锚点', linkCount, '项')

console.log('表格结构检查通过', tableCount, '张，折叠解析', solutions, '处')

const home = read('.vitepress/dist/index.html')
for (const href of ['notes/overview','quiz','cpa-practice','reading']) {
  assert.ok(home.includes('href="/'+href+'.html"'),href)
}
for (const page of ['qa','dashboard','graph','path']) {
  assert.ok(!home.includes('href="/'+page+'.html"'),page)
}

// 检查磁盘上的真实字节数，包含构建插件额外生成的正文与检索分块。
const assets = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
let largest = 0, compressed = 0
for (const file of readdirSync(assets, { recursive: true })) {
  if (!file.endsWith('.js')) continue
  const url = new URL(file, assets)
  const size = statSync(url).size
  assert.ok(size <= 500000, file + ' 超过 500 kB')
  largest = Math.max(largest, size)
  const note = file.match(/^notes_(.+)\.md\.[\w-]+\.js$/)
  if (!note) continue
  const code = readFileSync(url, 'utf8')
  const parts = [...code.matchAll(/import part\d+ from "([^"]+)"/g)]
  if (!parts.length) continue
  const encoded = await Promise.all(parts.map(async m => (await import(new URL(m[1], url))).default))
  const body = decode(encoded.join(''))
  assert.ok(body.startsWith('<div>') && readRaw('.vitepress/dist/notes/' + note[1] + '.html').includes(body),
    file + ' 解压正文与直达页不一致')
  compressed++
}
console.log('最大 JS 文件', largest, '字节，压缩正文比对通过', compressed, '篇')

checkStudyDiagrams(true)
