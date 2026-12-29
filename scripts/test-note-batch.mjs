import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { courses } from './notes/catalog.mjs'
import { review } from './notes/review.mjs'
import { digest } from './notes/parse.mjs'

const course = courses.get('math')
const sample = [
  '---','summary: 测试','---','','# 测试稿','','::: info 笔记概要','定义。',':::','','## 全书目录','','各章。',
  ...[...course.chapters].flatMap(([n, row]) => [
    '', '## 第 ' + n + ' 章 ' + row.title, '', '第 ' + n + ' 个测试案例。'
  ]), '', '### 测试例子', '', '指数 $x^2$。', '', '~~~matlab','A.*B','~~~','',
  '| A | B |','| --- | --- |','| 1 | 2 |',''
].join('\n')
const edit = { course:'math', mode:'format', before:'第 1 个测试案例。', after:'第 1 个测试 案例。' }
const check = change => review(course, sample, [{ ...edit, ...change }])
const rewrite = { mode:'rewrite', evidence:'合成算例，第 1 节' }
assert.equal(check({}).locations[0].source, course.chapters.get('1'))
assert.throws(() => check({ mode:'rewrite' }), /来源/)
assert.throws(() => check({ after:'删除' }), /文字/)
assert.throws(() => check({ ...rewrite, after:'第 2 个测试案例。' }), /数值变动/)
assert.throws(() => check({ before:'测试案例。' }), /不唯一/)
assert.throws(() => review(course, sample, [edit, edit]), /重叠/)
for (const [before,after] of [['x^2','x^3'],['A.*B','A*B'],['| 1 |','| 3 |']]) {
  assert.throws(() => check({ ...rewrite, before, after }), /受保护|数值变动/)
  assert.equal(check({ ...rewrite, mode:'correct', before, after }).changes.length, 1)
}
assert.throws(() => check({ ...rewrite, after:'第 1 个{{ data }}' }), /模板/)
assert.throws(() => check({ ...rewrite, after:'1\n\n' + '重复'.repeat(35) + '\n\n' + '重复'.repeat(35) }), /重复段落/)

// 仅用合成文本验证真实 Git 补丁，绝不对当前工作树执行应用或撤销。
const tmp = mkdtempSync(join(tmpdir(), 'notes-test-'))
const cwd = join(tmp,'example')
const request = join(tmp,'request.json')
const file = join(cwd,'docs/notes/math.md')
const manifest = join(cwd,'scripts/notes/baseline.json')
const git = (...args) => execFileSync('git', ['-c','user.name=Test','-c','user.email=test@example.invalid',
  '-c','commit.gpgsign=false','-c','core.hooksPath=/dev/null', ...args], { cwd,encoding:'utf8' }).trim()
const run = (...args) => spawnSync(process.execPath,[resolve('scripts/notes/batch.mjs'),request,...args],{cwd,encoding:'utf8'})
try {
  mkdirSync(join(cwd,'docs/notes'), {recursive:true})
  mkdirSync(join(cwd,'scripts/notes'), {recursive:true})
  writeFileSync(file, sample)
  writeFileSync(manifest, JSON.stringify({ 'math.md':{source:digest(sample)} }, null, 2) + '\n')
  git('init','-q')
  git('add','.')
  git('commit','-qm','init')
  const base = git('rev-parse','HEAD')
  const submit = items => writeFileSync(request, JSON.stringify({base,items}))
  submit([edit])
  const preview = run()
  assert.equal(preview.status, 0, preview.stderr)
  assert.equal(run().stdout, preview.stdout)
  assert.equal(git('status','--porcelain'), '')
  const key = preview.stdout.match(/"reviewId": "([a-f0-9]{64})"/)[1]
  const report = JSON.parse(run('--json').stdout)
  assert.equal(report.reviewId, key)
  assert.equal(report.report[0].changes[0].reference.title,course.chapters.get('1').title)
  const apply = () => run('--approve', key)
  submit([{...edit,after:'第 1 个 测试案例。'}])
  assert.notEqual(apply().status,0)
  submit([edit, {...edit,course:'invalid'}])
  assert.notEqual(apply().status,0)
  assert.equal(git('status','--porcelain'), '')
  submit([edit])
  const ok = apply()
  assert.equal(ok.status,0,ok.stderr)
  assert.equal(readFileSync(file,'utf8'), sample.replace(edit.before, edit.after))
  assert.equal(JSON.parse(readFileSync(manifest))['math.md'].source,digest(readFileSync(file,'utf8')))
  assert.notEqual(apply().status,0)
  git('commit','-qam','candidate')
  assert.notEqual(apply().status,0)
  git('revert','--no-edit','HEAD')
  assert.equal(git('diff',base,'HEAD'),'')
} finally {
  rmSync(tmp, {recursive:true, force:true})
}
console.log('候选保护、重复预演、审批失效、应用和回退检查通过')
