import katex from 'katex'
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// 仅允许 KaTeX 生成的 HTML，其余题干、选项及解析内容始终按纯文本转义。
export function renderCpaMath(value) {
  const s = String(value)
  const re = /(\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$)/g
  let result = '', last = 0
  for (const m of s.matchAll(re)) {
    result += escape(s.slice(last, m.index))
    result += katex.renderToString(m[2] ?? m[3], { displayMode:m[2] !== undefined, throwOnError:false, trust:false, strict:false })
    last = m.index + m[0].length
  }
  return result + escape(s.slice(last))
}
