import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanHeading } from '../../docs/.vitepress/theme/courseGroups.js'

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const profiles = JSON.parse(read('profiles.json'))
const subjects = JSON.parse(read('../../docs/public/data/subjects.json'))
export const courses = new Map()
for (const subject of subjects.filter(s => s.enabled && s.questionKey)) {
  const match = Object.entries(profiles).filter(([, p]) => p.courses.includes(subject.id))
  assert.equal(match.length, 1, subject.id + ' 需要唯一的学科模板')
  const [[name, profile]] = match
  courses.set(subject.id, { ...subject, name, profile, chapters:new Map() })
}

for (const line of read('sources.tsv').trimEnd().split(/\r?\n/).slice(1)) {
  const [id, number, title, status, reference, extra] = line.split('\t')
  const course = courses.get(id)
  assert(course && /^\d+$/.test(number) && title && !extra, id + ' 来源记录格式错误')
  assert(!course.chapters.has(number), id + ' 来源章号重复 ' + number)
  assert(['公开参考','本地参考','大纲参考','第三方整理'].includes(status), id + ' 来源类别不明')
  assert(status === '本地参考' ? reference?.startsWith('本地') : reference?.includes('](https://'), id + ' 缺来源 ' + number)
  course.chapters.set(number, { title, status, reference })
}

export function checkChapters(course, headings) {
  const chapters = headings.filter(h => h.level === 2 && /^第\s*\d+\s*章/.test(h.title))
  assert.equal(chapters.length, course.chapters.size, course.id + ' 章数与来源记录不符')
  for (const [index, [number, row]] of [...course.chapters].entries()) {
    const h = chapters[index]
    const actual = cleanHeading(h.title).replace(/\s+/g, '')
    assert.equal(actual, ('第' + number + '章' + row.title).replace(/\s+/g, ''), course.notePath + ':' + h.line + ' 来源章名不符')
  }
}
