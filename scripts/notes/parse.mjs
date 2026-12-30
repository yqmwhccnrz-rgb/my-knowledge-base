import { createHash } from 'node:crypto'
import { createMarkdownRenderer } from 'vitepress'
import plugin from '@vscode/markdown-it-katex'
import katex from 'katex'

// 与站点使用相同的数学插件，在 reading.mjs 拆分推导、移动目录之前检查原稿。
const md = await createMarkdownRenderer('docs', {
  config: renderer => renderer.use(plugin.default || plugin, { katex, strict:false })
})
export const digest = text => createHash('sha256').update(text).digest('hex')

export function inspectNote(file, source, headings = [], protectedParts) {
  const lines = source.split('\n')
  const fail = (line, reason) => { throw new Error(`docs/notes/${file}:${line + 1} ${reason}`) }
  const bad = lines.findIndex(line => /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd\ufeff]/.test(line))
  if (bad !== -1) fail(bad, '异常字符')
  const end = lines.indexOf('---', 1)
  if (lines[0] !== '---' || end < 1 || !lines.slice(1,end).some(s => /^summary:\s*\S/.test(s))) {
    fail(0, '缺少完整的头部或 summary')
  }
  const env = { relativePath:'notes/' + file, path:'docs/notes/' + file }
  const tokens = md.parse('\n'.repeat(end + 1) + lines.slice(end + 1).join('\n'), env)
  const stats = { chapters:0, sections:0, math:0, code:0, tables:0, source:digest(source) }
  const stack = []
  const containerEnds = new Set()
  const overview = file === 'overview.md'
  let level = 0, titles = 0, toc = false, intro = false, line = 0

  function math(token) {
    if (!token.content.trim()) fail(line, '空公式')
    if (/(?<!\\)[_^]\s*\{\s*\}/.test(token.content)) fail(line, '上下标为空')
    // KaTeX 可以编译 2^20，但只把 2 放到上标，末尾的 0 仍在基线上。
    if (/(?<!\\)[_^]\s*\d(?:\d|\.\d)/.test(token.content)) fail(line, '多位数或小数上下标请用花括号包住')
    try {
      katex.renderToString(token.content, { displayMode:token.type === 'math_block', strict:false, throwOnError:true })
    } catch (error) {
      fail(line, error.message)
    }
    protectedParts?.math.push([token.type,token.content])
    stats.math++
  }

  function html(raw) {
    protectedParts?.markup.push(raw)
    if (!overview && /<\/?(?:script|iframe|style)\b|\son\w+\s*=/i.test(raw)) fail(line, '课程正文禁止脚本或事件属性')
    for (const [tag, name] of raw.matchAll(/<\/?(div|details|summary|figure)\b[^>]*>/g)) {
      if (tag.startsWith('</')) {
        if (stack.pop()?.name !== name) fail(line, tag + ' 闭合顺序错误')
      } else {
        if (name === 'div' && tag.includes('"kb-example"') && stack.some(x => x.example)) fail(line, '例题重复包裹')
        stack.push({ name, line, example:tag.includes('"kb-example"') })
      }
    }
  }

  function inline(token) {
    let dollars = 0
    for (const part of token.children) {
      if (part.type.startsWith('math_')) math(part)
      if (part.type === 'html_inline') html(part.content)
      if (part.type === 'code_inline') protectedParts?.code.push(part.content)
      if (part.type === 'link_open' || part.type === 'image') protectedParts?.markup.push(part.attrs)
      if (part.type === 'text') {
        if (/([。，、；])\1/.test(part.content)) fail(line, '中文标点重复')
        dollars += part.content.split('$').length - 1
      }
    }
    if (dollars > token.content.split('\\$').length - 1) fail(line, '数学定界符未配对，字面美元符请转义')
  }

  for (const [i,t] of tokens.entries()) {
    if (t.map) line = t.map[0]
    if (t.type === 'heading_open') {
      const depth = Number(t.tag[1])
      const title = tokens[i + 1].content.trim()
      if (!title) fail(line, '空标题')
      if (depth > level + 1) fail(line, '标题层级跳跃')
      const next = tokens[i + 3]
      if (!next || (next.type === 'heading_open' && Number(next.tag[1]) <= depth)) fail(line, '标题下没有内容')
      headings.push({ level:depth, title, line:line + 1 })
      level = depth
      if (depth === 1) titles++
      if (depth === 2 && title === '全书目录') toc = true
      if (depth === 2 && /^第\s*\d+\s*章/.test(title)) stats.chapters++
      if (depth === 3) stats.sections++
    }
    if (t.type === 'inline') inline(t)
    if (t.type === 'th_open' && !tokens[i + 1].content.trim()) fail(line, '表头为空')
    if (t.type === 'td_open' && tokens[i - 1].type === 'tr_open' && !tokens[i + 1].content.trim()) {
      fail(line, '表格行标题为空，请补齐分类或名称')
    }
    if (protectedParts && t.type === 'paragraph_open') protectedParts.paragraphs.push(tokens[i + 1].content.trim())
    if (t.type === 'html_block') html(t.content)
    if (t.type.startsWith('container_') && t.nesting === 1) {
      protectedParts?.markup.push(t.info)
      if (containerEnds.has(t.map[1]) || !/^:{3,}$/.test(lines[t.map[1]]?.trim())) fail(line, '提示框未闭合')
      containerEnds.add(t.map[1])
      if (t.info.trim() === 'info 笔记概要') intro = true
      inline(md.parseInline(t.info, env)[0])
    }
    if (t.type === 'math_block') {
      if (t.markup === '$$' && !lines[t.map[1] - 1]?.trim().endsWith('$$')) fail(line, '块公式定界符未闭合')
      math(t)
    }
    if (t.type === 'fence') {
      const last = lines[t.map[1] - 1].trim()
      if (t.map[1] <= line + 1 || !last.startsWith(t.markup) || !/^(`+|~+)$/.test(last)) fail(line, '代码围栏未闭合')
      if (!t.content.trim()) fail(line, '空代码块')
      protectedParts?.code.push([t.info,t.content])
      stats.code++
    }
    if (t.type === 'table_open') {
      const cells = row => row.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).length
      const width = cells(lines[line])
      if (t.map[1] - line < 3) fail(line, '表格缺少表体')
      for (let j = line + 1; j < t.map[1]; j++) {
        if (cells(lines[j]) !== width) fail(j, '表格列数与表头不符')
      }
      protectedParts?.tables.push(lines.slice(line, t.map[1]))
      stats.tables++
    }
  }
  if (stack.length) fail(stack.at(-1).line, stack.at(-1).name + ' 未闭合')
  if (titles !== 1) fail(0, '需要唯一的一级标题')
  if (!overview && (!intro || !toc || !stats.chapters)) fail(0, '缺笔记概要、全书目录或编号章')
  return stats
}
