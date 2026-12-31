import { chapterOf } from './theme/cpa-practice.js'
import { staticDemo } from './demos.mjs'
import { descriptions, cleanHeading } from './theme/courseGroups.js'

// 保留原表格语义和打印结构，给讲解型对照表标注窄屏用的列名。
function comparison(tokens, start, end) {
  const labels = []
  const cells = []
  let longText = false
  for (let i = start + 1; i < end; i++) {
    const token = tokens[i]
    if (token.type === 'th_open' && !token.attrGet('scope')) labels.push(tokens[i + 1].content)
    if (token.type !== 'td_open') continue
    const value = tokens[i + 1].content.trim()
    if (!value) return
    const column = cells.length % labels.length
    // 数字矩阵、财务报表保留横向比较。首列的行号不参与判断。
    if (column && !/章节?$/.test(labels[column]) && /^[-+.,%％￥\d\s]+$/.test(value)) return
    if (value.length >= 20 && /[一-龥`]/.test(value)) longText = true
    cells.push(token)
  }
  if (labels.length < 2 || labels.length > 5 || labels.some(s => !s || s.length > 40 || /[$<>`]/.test(s))) return
  if (!longText && labels[0] !== '#') return
  cells.forEach((cell, i) => {
    const column = i % labels.length
    if (column) cell.attrSet('data-column', labels[column].replaceAll('**', ''))
  })
}

// 宽表独立滚动。单列讲解按原换行分步，真正的多列对齐和嵌套环境仍交给 KaTeX。
function readingBlocks(token, Token) {
  if (token.type !== 'table_open' && token.type !== 'table_close' && token.type !== 'math_block') return token
  const div = name => {
    const open = new Token('div_open', 'div', 1)
    open.attrSet('class', name)
    return open
  }
  if (token.type === 'table_open') return [div('kb-table'), token]
  if (token.type === 'table_close') return [token, new Token('div_close', 'div', -1)]
  const match = token.content.trim().match(/^\\begin\{aligned\}([\s\S]+)\\end\{aligned\}$/)
  if (!match || match[1].includes('\\begin')) return token
  const lines = match[1].split('\\\\').map(line => line.trim())
  if (!lines.every(line => /^&[^&]+$/.test(line))) return token
  const steps = lines.map(line => Object.assign(new Token('math_block', 'math', 0), { content:line.slice(1) }))
  return [div('kb-steps'), ...steps, new Token('div_close', 'div', -1)]
}

export function reading(md, subjects, questions) {
  const pools = new Set(questions.map(q => q.note + '/' + chapterOf(q)))
  md.core.ruler.push('course-layout', state => {
    const path = '/' + state.env.relativePath?.replace(/\.md$/, '.html')
    const course = subjects.find(s => s.enabled && s.notePath === path)
    if (!course) return
    for (const token of state.tokens) {
      if (token.type !== 'html_block') continue
      const marker = token.content.match(/^<!-- demo:(\w+) -->/)
      const figure = token.content.match(/^<figure class="note-figure" data-demo="(\w+)">(.+)<\/figure>/)
      if (marker) token.content = staticDemo(marker[1])
      if (figure) token.content = staticDemo(figure[1], figure[2])
    }
    layout(state, course, pools)
    state.tokens = groupLongSections(state.tokens.flatMap(token => readingBlocks(token, state.Token)), state.Token)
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
        const prev = parts[j - 1]
        const next = parts[j + 1]
        // 括注留在句中。独立公式带上紧跟的单位和标点，避免它们单独成行。
        if (prev?.type === 'text' && /[（「“][^）」”]*$/.test(prev.content)) return
        const punctuation = next?.type === 'text' ? next.content.match(/^(?:\s*(?:万元|元|股|万)(?=[，。；！？]|$))?[：，。；、！？]?/)[0] : ''
        if (punctuation) next.content = next.content.slice(punctuation.length)
        part.meta = { punctuation }
      })
    }
  })
  const render = md.renderer.rules.math_inline
  md.renderer.rules.math_inline = (tokens, index, ...args) => {
    const html = render(tokens, index, ...args)
    const { content, meta } = tokens[index]
    // 短算式整体换行，避免比较符和结果分落在两行。
    if (content.length <= 16 && /[=+<>-]/.test(content)) return html.replace('class="katex"', 'class="katex kb-short"')
    return meta ? '<span class="kb-equation">' + html + meta.punctuation + '</span>' : html
  }
}

// 只在普通文本的句界插入视觉间隔。链接、公式、代码和标点仍使用原来的 token。
function spaceIdeas(parts, Token) {
  const breaks = []
  let width = 0, depth = 0, link = false
  let candidates = []
  function finish() {
    let start = 0
    while (width - start >= 66) {
      // 优先完整句。只在仍然很长时才按分句或并列项断开。
      const choices = candidates.filter(c => c.width >= start + 30 && c.width <= width - 16)
      const cut = choices.find(c => c.rank === 1 && c.width <= start + 82)
        || choices.find(c => c.rank <= 2 && c.width >= start + 45 && c.width <= start + 88)
        || (width - start > 90 && choices.find(c => c.width >= start + 52))
      if (!cut) break
      breaks.push(cut)
      start = cut.width
    }
    width = 0
    candidates = []
  }
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (part.type === 'link_open') link = true
    if (part.type === 'link_close') link = false
    if (part.type === 'softbreak') {
      const next = parts[i + 1]
      if (next?.type === 'strong_open' || /^(?:[①-⑳]|（\d+）)/.test(next?.content)) part.type = 'hardbreak'
    }
    if ((part.type === 'math_inline' && part.meta) || part.type === 'hardbreak' || part.content === '<br>') {
      finish()
      continue
    }
    if (part.type !== 'text' || link) {
      width += Math.min(part.content.length, 30)
      continue
    }
    for (let j = 0; j < part.content.length; j++) {
      const c = part.content[j]
      if ('（「【“《('.includes(c)) depth++
      if ('）」】”》)'.includes(c)) depth = Math.max(0, depth - 1)
      width++
      if (!'。！？；，、→'.includes(c)) continue
      const nextItem = /^[①-⑳]/.test(part.content[j + 1])
      if (depth > 1 || (depth && c !== '；')) continue
      const rank = !depth && ('。！？；'.includes(c) || nextItem) ? 1 : '，；'.includes(c) ? 2 : 3
      candidates.push({i, end:j + 1, width, rank})
    }
  }
  finish()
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
    if (token.type === 'inline' && (token.content.length >= 66 || token.content.includes('\n')) &&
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
  }
  for (let i = headings.length - 1; i > 0; i--) {
    const h = headings[i], next = headings[i + 1]
    if (!h.num) continue
    const route = course.group === 'cpa' ? 'cpa-practice' : 'quiz'
    const practice = pools.has(course.questionKey + '/' + h.num)
      ? `<a href="/${route}.html?subject=${encodeURIComponent(course.questionKey)}&amp;chapter=${h.num}">练习本章</a>` : ''
    const onward = next?.num ? `<a href="${link(next)}">下一章 · ${escape(next.title.replace(/^第\s*\d+\s*章\s*/, ''))}</a>` : ''
    tokens.splice(next?.i ?? tokens.length, 0, block(`<footer class="kb-end">${practice}<button type="button" data-print-chapter="${escape(h.id)}">打印本章</button>${onward}</footer>`))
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

// 公式密集的长课将每小节正文作为一个屏幕外布局单元。标题仍是原级别的
// 独立节点，目录、原有锚点、全书搜索和打印都不依赖额外请求。
function groupLongSections(tokens, Token) {
  const inlineMath = tokens.reduce((n, token) => n + (token.children || []).filter(t => t.type === 'math_inline').length + (token.type === 'math_block' ? 1 : 0), 0)
  if (inlineMath < 250 || tokens.some(t => t.type === 'heading_open' && ['h2','h3'].includes(t.tag) && t.level !== 0)) return tokens
  const result = []
  let start = -1
  const appendBody = end => {
    if (start < 0) return
    const body = tokens.slice(start, end)
    // 小节内估计行数；手机行宽比桌面窄，由 CSS 调整。高度只在首次进入屏幕前使用。
    let lines = 0
    for (const token of body) {
      if (token.type === 'inline') lines += Math.max(1, Math.ceil(token.content.length / 38))
      else if (token.type === 'math_block') lines += 3
      else if (token.type === 'fence') lines += token.content.split('\n').length + 2
      else if (token.type === 'paragraph_open' || token.type === 'tr_open') lines += .5
    }
    if (lines >= 10) {
      const open = new Token('div_open', 'div', 1)
      open.attrSet('class', 'kb-section-body')
      open.attrSet('style', '--kb-section-lines:' + Math.ceil(lines))
      result.push(open, ...body, new Token('div_close', 'div', -1))
    } else result.push(...body)
    start = -1
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type === 'heading_open' && ['h2','h3'].includes(token.tag)) appendBody(i)
    if (start < 0) result.push(token)
    if (token.type === 'heading_close' && token.tag === 'h3') start = i + 1
  }
  appendBody(tokens.length)
  return result
}
