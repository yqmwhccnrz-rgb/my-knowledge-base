import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { courses } from './catalog.mjs'
import { digest } from './parse.mjs'
import { review } from './review.mjs'

const git = (...args) => execFileSync('git', args, { encoding:'utf8' }).trim()
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n','\n')
const baseline = 'scripts/notes/baseline.json'

// Git 从 stdin 读取候选，不创建临时笔记。补丁目标只取站内已登记的文件。
function patch(path, text) {
  const result = spawnSync('git', ['diff','--no-index','--no-ext-diff','--no-color','--',path,'-'],
    { input:text, encoding:'utf8', maxBuffer:8 * 1024 * 1024 })
  const first = result.stdout?.indexOf('@@ ')
  assert(result.status === 1 && first > 0, path + ' 无可用差异')
  return `--- a/${path}\n+++ b/${path}\n` + result.stdout.slice(first)
}

function batch(file, { approve, json }) {
  assert.equal(git('rev-parse','--show-toplevel'), process.cwd(), '请在仓库根目录执行')
  const input = realpathSync(file)
  assert(relative(process.cwd(), input).startsWith('..' + sep), '批次清单须在仓库外')
  const request = JSON.parse(read(input))
  const { base, items } = request
  assert.equal(base, git('rev-parse','HEAD'), '提交已变化，需重新核对批次')
  assert(Array.isArray(items) && items.length, '缺少候选片段')
  assert(!json || approve === undefined, 'JSON 报告仅限预演')
  const updates = new Map()
  for (const item of items) {
    assert(courses.has(item.course), '未登记课程 ' + item.course)
    if (!updates.has(item.course)) updates.set(item.course, [])
    updates.get(item.course).push(item)
  }
  const clean = () => assert(!git('status','--porcelain','--','docs/notes','docs/public/data','scripts/notes','docs/.vitepress/theme/courseGroups.js'), '笔记、数据或校验规则有未提交修改')
  clean()
  const manifest = JSON.parse(read(baseline))
  const report = []
  let diff = ''
  for (const [id, edits] of updates) {
    const course = courses.get(id)
    const path = 'docs' + course.notePath.replace(/\.html$/, '.md')
    assert(/^docs\/notes\/[a-z0-9-]+\.md$/.test(path), '课程路径不合法')
    const name = path.split('/').pop()
    const original = read(path)
    assert.equal(manifest[name].source, digest(original), path + ' 已偏离基线')
    const result = review(course, original, edits)
    Object.assign(manifest[name], result.stats)
    diff += patch(path, result.text)
    report.push({ course:id, template:course.name, review:course.profile.review,
      input:digest(original), output:result.stats.source, protectedChanges:result.changes,
      changes:result.locations.map(({line,section,source,edit}) => ({
        line, section, mode:edit.mode, reference:source, evidence:edit.evidence,
        characters:[edit.before.length, edit.after.length]
      })) })
  }
  diff += patch(baseline, JSON.stringify(manifest, null, 2) + '\n')
  const key = digest(JSON.stringify([request, report, diff]))
  execFileSync('git', ['apply','--check','-'], { input:diff })
  console.log(JSON.stringify({ base, reviewId:key, report }, null, 2))
  if (json) return
  console.log(diff)
  if (approve === undefined) {
    console.log('仅预演，未写入。审核后使用 --approve ' + key)
    return
  }
  assert.equal(approve, key, '审核编号与当前候选不符')
  clean()
  assert.equal(git('rev-parse','HEAD'), base, '提交已变化')
  execFileSync('git', ['apply','-'], { input:diff })
  console.log('已应用至工作区，尚未提交。请复核 git diff 并运行 npm run build。')
}

const { values, positionals } = parseArgs({
  options:{ json:{ type:'boolean' }, template:{ type:'string' }, approve:{ type:'string' } }, allowPositionals:true
})
if (values.template !== undefined) {
  const course = courses.get(values.template)
  assert(course && !positionals.length && values.approve === undefined, '请单独指定已登记的课程 ID')
  console.log(course.name + ' · ' + course.id)
  console.log(course.profile.outline.map(title => '**' + title + '**').join('\n\n'))
  console.log('\n复核要点：' + course.profile.review)
} else {
  assert.equal(positionals.length, 1, '用法：npm run notes:review -- 仓库外的批次.json')
  batch(positionals[0], values)
}
