import { chapterOf } from './theme/cpa-practice.js'
import { descriptions, cleanHeading } from './theme/courseGroups.js'

// 保留原表格语义和打印结构，只给纯文字对照表标注窄屏用的列名。
function comparison(tokens, start, end) {
  const labels = []
  const cells = []
  let longText = false
  for (let i = start + 1; i < end; i++) {
    const token = tokens[i]
    if (token.type === 'th_open' && !token.attrGet('scope')) labels.push(tokens[i + 1].content)
    if (token.type === 'td_open' || token.attrGet('scope') === 'row') cells.push(token)
    if (token.type === 'inline' && token.content.length >= 20) longText = true
    if (token.type === 'inline' && (/[$<>|`%％￥]/.test(token.content) ||
        /^[-+.,\d\s]+$/.test(token.content))) return
  }
  if (labels.length === 2 && cells.length > 16) return
  if (labels.length < 2 || labels.length > 5 || labels.some(s => !s || s.length > 24)) return
  if (!longText) return
  cells.forEach((cell, i) => {
    const column = i % labels.length
    if (column) cell.attrSet('data-column', labels[column].replaceAll('**', ''))
  })
}

export function reading(md, subjects, questions) {
  const pools = new Set(questions.map(q => q.note + '/' + chapterOf(q)))
  md.core.ruler.push('course-layout', state => {
    const path = '/' + state.env.relativePath?.replace(/\.md$/, '.html')
    const course = subjects.find(s => s.enabled && s.notePath === path)
    if (course) layout(state, course, pools)
  })
  md.core.ruler.after('row-headers', 'note-reading', ({ tokens }) => {
    let start = -1
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]
      if (token.type === 'table_open') start = i
      if (token.type === 'table_close') {
        comparison(tokens, start, i)
        start = -1
      }
      if (start !== -1 || token.type !== 'inline' || tokens[i - 1]?.type !== 'paragraph_open') continue
      const parts = token.children
      parts.forEach((part, j) => {
        if (part.type !== 'math_inline' || part.content.length < 46) return
        const next = parts[j + 1]
        const punctuation = next?.type === 'text' && /^[：，。；、！？]/.test(next.content) ? next.content[0] : ''
        if (punctuation) next.content = next.content.slice(1)
        part.meta = { punctuation }
      })
    }
  })
  const render = md.renderer.rules.math_inline
  md.renderer.rules.math_inline = (tokens, index, ...args) => {
    const html = render(tokens, index, ...args)
    const meta = tokens[index].meta
    return meta ? '<span class="kb-equation">' + html + meta.punctuation + '</span>' : html
  }
}

// 只在普通文本的句界插入视觉间隔。链接、公式、代码和标点仍使用原来的 token。
function spaceIdeas(parts, Token) {
  let width = 0, depth = 0, link = false
  const cuts = []
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (part.type === 'link_open') link = true
    if (part.type === 'link_close') link = false
    if (part.type !== 'text' || link) {
      width += Math.min(part.content.length, 30)
      continue
    }
    for (let j = 0; j < part.content.length; j++) {
      const c = part.content[j]
      if ('（「【“《('.includes(c)) depth++
      if ('）」】”》)'.includes(c)) depth = Math.max(0, depth - 1)
      width++
      if (!depth && '。！？；'.includes(c)) cuts.push({i, end:j + 1, width})
      if (depth === 1 && c === '；') cuts.push({i, end:j + 1, width, nested:true})
    }
  }
  if (width < 78) return
  let start = 0
  const breaks = []
  for (const cut of cuts) {
    if (cut.width - start < (cut.nested ? 80 : 32) || width - cut.width < 16) continue
    breaks.push(cut)
    start = cut.width
  }
  for (const {i, end} of breaks.reverse()) {
    const gap = new Token('html_inline', '', 0)
    gap.content = '<span class="kb-pause" aria-hidden="true"></span>'
    const tail = new Token('text', '', 0)
    tail.content = parts[i].content.slice(end)
    parts[i].content = parts[i].content.slice(0, end)
    parts.splice(i + 1, 0, gap, tail)
  }
}

function layout({ tokens, Token, md }, course, pools) {
  const block = content => Object.assign(new Token('html_block', '', 0), { content })
  const headings = []
  let intro
  tokens.forEach((token, i) => {
    if (token.type === 'heading_close' && token.tag === 'h1') intro = i + 1
    if (token.type === 'heading_open') {
      const heading = tokens[i + 1]
      heading.content = cleanHeading(heading.content)
      for (const part of heading.children) {
        if (part.type === 'text') part.content = cleanHeading(part.content)
        if (part.type === 'link_open' && part.attrGet('aria-label')) {
          part.attrSet('aria-label', cleanHeading(part.attrGet('aria-label')))
        }
      }
    }
    if (token.type === 'heading_open' && token.tag === 'h2') {
      const title = tokens[i + 1].content
      headings.push({ i, id:token.attrGet('id'), title, num:title.match(/^第\s*(\d+)\s*章/)?.[1] })
    }
    if (token.type === 'inline' && token.content.length >= 78 &&
        ['paragraph_open','td_open'].includes(tokens[i - 1]?.type)) spaceIdeas(token.children, Token)
  })
  const [toc, first] = headings
  if (toc?.title !== '全书目录' || !first) return
  const chapters = headings.filter(h => h.num)
  const link = h => '#' + encodeURIComponent(h.id)
  const escape = md.utils.escapeHtml
  for (let i = toc.i; i < first.i; i++) {
    if (tokens[i].type !== 'tr_open' || tokens[i + 1].type !== 'td_open') continue
    const cell = tokens[i + 2]
    const num = cell.content.replaceAll('**', '').trim().match(/^(?:第\s*)?(\d+)(?:\s*章|$)/)?.[1]
    const chapter = chapters.find(h => h.num === num)
    if (!chapter) continue
    const a = new Token('link_open', 'a', 1)
    a.attrSet('href', link(chapter))
    cell.children.unshift(a)
    cell.children.push(new Token('link_close', 'a', -1))
    const topics = tokens[i + 8]?.type === 'inline' && /^\d+$/.test(cell.content.trim()) ? tokens[i + 8] : tokens[i + 5]
    if (topics?.type === 'inline') chapter.review = topics.content.replace(/\b\d+\.\d+ /g, '').replace(/[*`]/g, '')
  }
  for (let i = headings.length - 1; i > 0; i--) {
    const h = headings[i], next = headings[i + 1]
    if (!h.num) continue
    const route = course.group === 'cpa' ? 'cpa-practice' : 'quiz'
    const practice = pools.has(course.questionKey + '/' + h.num)
      ? `<a href="/${route}.html?subject=${encodeURIComponent(course.questionKey)}&amp;chapter=${h.num}">练习本章</a>` : ''
    const onward = next?.num ? `<a href="${link(next)}">下一章 · ${escape(next.title.replace(/^第\s*\d+\s*章\s*/, ''))}</a>` : ''
    const review = h.review && !/[$<>\[\]]/.test(h.review) ? `<p>回顾 · ${escape(h.review)}</p>` : ''
    tokens.splice(next?.i ?? tokens.length, 0, block(`<footer class="kb-end">${review}${practice}${onward}</footer>`))
  }
  const [, summary] = descriptions[course.notePath.split('/').pop().slice(0, -5)]
  const tableEnd = tokens.findIndex((t, i) => i > toc.i && t.type === 'table_close') + 1
  if (!tableEnd || tableEnd > first.i) return
  const info = tokens.slice(intro, toc.i)
  tokens.splice(intro, tableEnd - intro,
    block(`<div class="kb-lead">${summary}</div><details class="kb-index"><summary>`),
    ...tokens.slice(toc.i, toc.i + 3), block('</summary>'),
    ...tokens.slice(toc.i + 3, tableEnd), ...info, block('</details>'))
}
