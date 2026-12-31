// 仅切分已由 Markdown/Vue 完整渲染的纯静态正文。保留全部原始标题和章末入口；
// 片段插回时恢复原 DOM 兄弟关系，目录、锚点、打印、回链无需另一套内容。
import { parse } from '@vue/compiler-dom'
import { createHash } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'

// 明确列出经同条件测速的试点，不按所有笔记的文件大小自动推广。
const minimum = new Map([
  ...['math','mltheory','econometrics','interest','micro','datamining'].map(name=>[name,1_000_000]),
  ['network',800_000], ['coa',800_000], ['matlab',300_000], ['accounting',300_000],
  ...['finmgr','securities','datastructure','os','macro'].map(name=>[name,700_000]),
  ['database',600_000],
  ['tax',400_000], ['audit',200_000], ['java',400_000],
  ['welcome',350_000], ['finance',250_000],
  ['ml',200_000], ['strategy',180_000], ['econlaw',180_000]
])
export const isChapterSplitCandidate = name => minimum.has(name)
export function splitNote(name, html) {
  if (!isChapterSplitCandidate(name) || Buffer.byteLength(html) < minimum.get(name)) return null
  const errors = []
  const ast = parse(html, { onError: error => errors.push(error) })
  const root = ast.children[0]
  if (errors.length || ast.children.length !== 1 || root.tag !== 'div') throw new Error(name + ' 静态正文无法安全分章')
  const nodes = root.children
  const id = n => n.props?.find(p => p.name === 'id')?.value?.content
  const chapter = n => n.tag === 'h2' && /^第-?\d+-?章/.test(id(n) || '')
  // 部分 C 语言练习以独立容器包住 h3；目录依赖真实 DOM 标题。
  // 保留含目录标题的完整容器，不能为了切分而拆掉练习卡片或藏起目录项。
  const hasOutlineHeading = n => (['h2','h3'].includes(n.tag) && !!id(n)) ||
    (n.children || []).some(hasOutlineHeading)
  const first = nodes.findIndex(chapter)
  if (first < 0) throw new Error(name + ' 缺少首章')
  const next = nodes.findIndex((n, i) => i > first && n.tag === 'h2')
  if (next < 0) return null
  const escape = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  const source = n => html.slice(n.loc.start.offset, n.loc.end.offset)
  const deepIds = (n, out) => {
    if (id(n)) out.push(id(n))
    for (const child of n.children || []) deepIds(child, out)
  }
  // 现有 section-lines 优先；没有分组的短段用纯文本长度估计。
  const linesOf = body => {
    const defined = body.match(/--kb-section-lines:(\d+)/)
    if (defined) return Math.max(3, Number(defined[1]))
    return Math.max(3, Math.min(240, Math.ceil(body.replace(/<[^>]*>/g, '').length / 70)))
  }
  const assets = [], edits = []
  for (let start = next; start < nodes.length;) {
    let end = nodes.findIndex((n,i) => i > start && n.tag === 'h2')
    if (end < 0) end = nodes.length
    const anchors = []
    const parts = []
    const ranges = []
    let from = start + 1
    deepIds(nodes[start], anchors)
    function addPart(to) {
      if (to <= from) return
      const a = nodes[from].loc.start.offset
      const b = nodes[to-1].loc.end.offset
      const body = html.slice(a,b)
      if (!body.trim()) return
      parts.push(body)
      ranges.push({a,b,lines:linesOf(body)})
    }
    for (let i = from; i < end; i++) {
      const node = nodes[i]
      deepIds(node, anchors)
      // 标题和章末按钮始终在 DOM，避免旧锚点或按章刷题入口失效。
      if (hasOutlineHeading(node) || node.tag === 'h3' || node.tag === 'footer' && source(node).startsWith('<footer class="kb-end"')) {
        addPart(i)
        from = i + 1
      }
    }
    addPart(end)
    if (parts.length) {
      const bytes = deflateRawSync(JSON.stringify(parts), {level:9})
      const file = 'assets/note-chapters/' + createHash('sha256').update(bytes).digest('hex').slice(0,24) + '.bin'
      if(bytes.length > 480_000) throw new Error(name + ' 单章压缩片段过大')
      assets.push({ file, bytes })
      const url = '/' + file
      ranges.forEach(({a,b,lines},slot) => edits.push({
        a,b, value: '<div class="kb-chapter-gap" data-kb-fragment="'+url+'" data-kb-slot="'+slot+'"'+
          (slot === 0 ? ' data-kb-anchors="'+escape(JSON.stringify([...new Set(anchors)]))+'"' : '')+
          ' style="--kb-gap-lines:'+lines+'"><button type="button" class="kb-chapter-retry">加载本章</button></div>'
      }))
    }
    start = end
  }
  const light = edits.reverse().reduce((result,{a,b,value}) => result.slice(0,a)+value+result.slice(b),html)
  // 构建时拒绝任何目录标题缺失或顺序变化，而不仅靠浏览器专项发现。
  const outline = text => [...text.matchAll(/<h[23] id="([^"]+)"/g)].map(match=>match[1])
  if (JSON.stringify(outline(light)) !== JSON.stringify(outline(html))) throw new Error(name + ' 分章目录标题不完整')
  const byFile = new Map(assets.map(a => ['/'+a.file, JSON.parse(inflateRawSync(a.bytes))]))
  if (restoreNote(light, url => byFile.get(url)) !== html) throw new Error(name + ' 分章还原与原文不符')
  return { full:html, light, assets }
}

// 构建及产物审查共同使用；浏览器只读取固定 hash 的二进制片段。
export function restoreNote(html, readParts) {
  return html.replace(/<div class="kb-chapter-gap" data-kb-fragment="([^"]+)" data-kb-slot="(\d+)"[^>]*><button type="button" class="kb-chapter-retry">加载本章<\/button><\/div>/g,
    (_,url,slot) => {
      const part = readParts(url)?.[Number(slot)]
      if (typeof part !== 'string') throw new Error('缺少笔记片段 ' + url + ':' + slot)
      return part
    })
}
