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
    if (token.type === 'inline' && /[\d$<>|`%％￥]/.test(token.content)) return
  }
  if (labels.length < 3 || labels.length > 5 || labels.some(s => !s || s.length > 24)) return
  if (!longText) return
  cells.forEach((cell, i) => {
    const column = i % labels.length
    if (column) cell.attrSet('data-column', labels[column].replaceAll('**', ''))
  })
}

export function reading(md) {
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
