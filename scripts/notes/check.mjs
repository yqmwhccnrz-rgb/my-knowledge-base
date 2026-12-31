import { readFileSync, readdirSync } from 'node:fs'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'
import { digest, inspectNote } from './parse.mjs'
import { checkChapters, courses } from './catalog.mjs'
import { resolvedTargets } from './targets.mjs'
import { checkExplanation } from './explanations.mjs'

const { values } = parseArgs({ options:{ manifest:{ type:'boolean' } } })
const docs = new URL('../../docs/', import.meta.url)
const data = name => JSON.parse(readFileSync(new URL('public/data/' + name + '.json', docs)))
const subjects = data('subjects').filter(s => s.enabled)
const links = data('question-links')
const questions = data('questions')
const targets = resolvedTargets(questions, links)
const current = {}
const errors = []
for (const q of questions) {
  try { checkExplanation(q) }
  catch (error) { errors.push(q.id + ' ' + error.message) }
}
const filename = path => path.split('/').pop().replace(/\.html$/, '.md')
const files = readdirSync(new URL('notes/', docs), { withFileTypes:true })
  .filter(f => f.name.endsWith('.md')).map(f => {
    assert(f.isFile(), f.name + ' 必须是普通文件')
    return f.name
  })
assert.deepEqual(files.sort(), subjects.map(s => filename(s.notePath)).sort(), '笔记与注册表不一致')
for (const { id, notePath, questionKey } of subjects) {
  const file = filename(notePath)
  try {
    const text = readFileSync(new URL('notes/' + file, docs), 'utf8').replaceAll('\r\n','\n')
    const headings = []
    const stats = inspectNote(file, text, headings)
    if (questionKey) {
      checkChapters(courses.get(id), headings)
      assert.equal(links[questionKey].path, notePath, file + ' 回链路径错误')
      const rows = targets[questionKey]
      stats.questions = rows.length
      stats.targets = digest(JSON.stringify(rows.sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)))
    }
    current[file] = stats
  } catch (error) {
    errors.push(error.message)
  }
}

if (!values.manifest) {
  const baseline = JSON.parse(readFileSync(new URL('./baseline.json', import.meta.url)))
  for (const [file, stats] of Object.entries(current)) {
    if (!Object.hasOwn(baseline, file)) {
      errors.push(file + ' 未登记基线')
      continue
    }
    const changes = Object.keys(stats).filter(key => stats[key] !== baseline[file][key])
    if (changes.length) errors.push(file + ' 待核对 ' + changes.join(', '))
  }
  for (const file of Object.keys(baseline)) {
    if (!files.includes(file)) errors.push(file + ' 已从笔记目录移除')
  }
}
if (errors.length) {
  console.error(errors.join('\n'))
  console.error('检查失败。先检查 git diff 和批次来源，详见 NOTE-AUTHORING.md。')
  process.exitCode = 1
} else if (values.manifest) {
  console.log(JSON.stringify(current, null, 2))
} else {
  const sum = key => Object.values(current).reduce((n, stats) => n + stats[key], 0)
  console.log(`笔记检查通过：${files.length} 页，${sum('chapters')} 章，${sum('math')} 式，${sum('code')} 个代码块，${sum('tables')} 张表，${questions.length} 题`)
}
