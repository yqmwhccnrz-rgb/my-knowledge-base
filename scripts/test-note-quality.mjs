import assert from 'node:assert/strict'
import { inspectNote } from './notes/parse.mjs'
import { resolvedTargets, noteAnchors } from './notes/targets.mjs'
import { checkExplanation } from './notes/explanations.mjs'

const inspectAnswer = explanation => checkExplanation({ id:'fixture', explanation })
inspectAnswer('2+4+…+100；$s 和 $t；\\(v^{10}\\)')
assert.throws(() => inspectAnswer('aₙ×…代入得 2'), /中断/)
assert.throws(() => inspectAnswer('缺右括号 \\(1+x'), /未配对/)
assert.throws(() => inspectAnswer('\\(x^10\\)'), /上下标/)
assert.throws(() => inspectAnswer('\\(\\frac{1}\\)'), /KaTeX/)

const sample = String.raw`---
summary: 测试
---

# 样稿

::: info 笔记概要
先读定义。
:::

## 全书目录

内容

## 第 0 章 准备

### A.1 计算

::: tip 公式 $x_1$
价格为 \$5。数组 $x_{12}$。
:::

~~~matlab
A\b % $X_1$ | ###
~~~

| A | B |
| --- | --- |
| 1 | $\left\|x\right\|$ |

<div class="kb-example">

<div class="kb-q">

计算。

</div>

</div>
`
const inspect = text => inspectNote('sample.md', text)
assert.throws(() => inspect(sample.replace('x_{12}', '\\ln[\\cdots]')), /函数参数/)
inspect(sample.replace('x_{12}', '\\ln(1+x+\\cdots+x^n)'))
const original = inspect(sample)
assert.equal(original.chapters, 1)
assert.equal(original.math, 3)
for (const [before, after, error] of [
  ['计算。', '计算。 $x_1', /定界/],
  ['公式 $x_1$', '公式 $\\badxyz$', /KaTeX/],
  ['x_{12}', 'x_{12', /KaTeX/],
  ['x_{12}', 'x_12', /上下标/],
  ['x_{12}', 'x^{}', /上下标为空/],
  ['x_{12}', 'a_{ }', /上下标为空/],
  ['x_{12}', '2^20', /上下标/],
  ['x_{12}', 'e^0.09', /上下标/],
  ['~~~\n', '', /围栏/],
  ['~~~matlab', '~~~', /语言标记/],
  ['计算。', '**计算。', /粗体定界符/],
  ['计算。', '计算。__定义', /粗体定界符/],
  ['计算。', String.raw`裸公式 \frac{1}{2}`, /裸 LaTeX/],
  ['计算。', '裸公式 x_{12}', /裸 LaTeX/],
  ['| --- | --- |', '| --- |', /表格未被解析/],
  ['### A.1', '#### A.1', /层级/],
  ['### A.1 计算', '### ', /标题/],
  ['| 1 |', '| 1 ', /列数/],
  ['| A | B |', '| A |   |', /表头为空/],
  ['| 1 |', '|   |', /行标题为空/],
  ['计算。', '计算。。', /标点重复/],
  ['</div>', '', /闭合/],
  ['<div class="kb-q">', '<div class="kb-example">', /重复包裹/],
  ['计算。', '$$x+1', /定界/],
  ['计算。', '计\uFFFD算。', /异常字符/],
  ['\n:::\n', '\n', /闭合/],
  ['计算。', '<script>alert(1)</script>', /脚本/]
]) {
  assert.throws(() => inspect(sample.replace(before, after)), error)
}
for (const text of [sample.replace('x_{12}', 'x_{21}'), sample.replace('A\\b', 'A*b'),
  sample.replace('计算。', ''), sample.replace('| 1 |', '| 2 |')]) {
  assert.notEqual(inspect(text).source, original.source)
}
assert.deepEqual(inspect(sample), original)
inspect(sample.replace('x_{12}', '2^{20}+e^{0.09}+x^2').replace('计算。', '`2^20` 和 `。。`'))
inspect(sample.replace('$\\left\\|x\\right\\|$', ''))
inspect(sample.replace('计算。', '字面 \\*\\* 和 \\_\\_，代码 `**x**`、`\\frac{1}{2}`。'))
inspect(sample.replace('A\\b % $X_1$ | ###', '| A | B |\n**测试\n\\frac{1}{2}'))

const q = { id:'cd7', note:'Python', topic:'类型' }
assert.deepEqual([...noteAnchors('<h4 id="detail"></h4><div class="kb-example" id="ex-1"></div>')], ['detail','ex-1'])
assert.throws(() => noteAnchors('<h3 id="dup"></h3><h4 id="dup"></h4>'), /重复/)
const note = { path:'/notes/python.html', chapters:{ A2:['container','容器'] }, sections:{}, byId:{ cd7:['A2'] } }
assert.deepEqual(resolvedTargets([q], { Python:note }).Python, [['cd7', 'byId', 'container']])
assert.throws(() => resolvedTargets([q], { Python:{ ...note, chapters:{} } }), /cd7/)
const item = { ...q, id:'test', note:'Math', topic:'第1章 类型' }
const chapter = { chapters:{ 1:['chapter','章'] }, sections:{ [item.topic]:['section','节'] } }
assert.deepEqual(resolvedTargets([item], { Math:chapter }).Math[0], ['test','section','section'])
assert.deepEqual(resolvedTargets([item], { Math:{ ...chapter, sections:{} } }).Math[0], ['test','chapter','chapter'])
console.log('笔记格式、内容变更和附录回链故障测试通过')
