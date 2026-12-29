import { readFileSync } from 'node:fs'
import { descriptions } from '../docs/.vitepress/theme/courseGroups.js'
import { inspectNote } from './notes/parse.mjs'
const path = new URL('../CONTENT-AUDIT.md', import.meta.url)
const history = readFileSync(path,'utf8').split('# 历史记录\n').pop()
const rows = ['# 当前笔记结构','', '运行 `node scripts/audit-notes.mjs` 只读预览。章只统计编号章。解析数只统计明确标为“查看解析”的折叠区。长行统计解析中超过 120 个字符的源代码行，包含公式，供人工筛查。','',
'| 课程 | 源文件行数 | 章 | 节 | 解析 | 解析长行 |','| --- | ---: | ---: | ---: | ---: | ---: |']
for (const [id,[name]] of Object.entries(descriptions)) {
  const src = readFileSync(new URL('../docs/notes/'+id+'.md',import.meta.url),'utf8')
  const stats = inspectNote(id + '.md', src.replaceAll('\r\n', '\n'))
  const body = src.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm,'')
  const answers = [...body.matchAll(/<summary>查看解析<\/summary>([\s\S]*?)<\/details>/g)]
  const long = answers.flatMap(m=>m[1].split('\n')).filter(l=>l.length>120)
  rows.push('| '+[name,src.trimEnd().split('\n').length,stats.chapters,stats.sections,answers.length,long.length].join(' | ')+' |')
}
console.log(rows.join('\n')+'\n\n# 历史记录\n'+history.trimEnd())
