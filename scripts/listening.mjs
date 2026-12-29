import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ffmpeg from '@ffmpeg-installer/ffmpeg'

// 每篇按顺序存储 [英文句数, 中文句数]，避免靠全文长度推算字幕。
const pairs = JSON.parse(readFileSync(new URL('./listening-pairs.json', import.meta.url)))
const cuts = JSON.parse(readFileSync(new URL('./listening-cuts.json', import.meta.url)))
const root = fileURLToPath(new URL('../docs/public', import.meta.url))
mkdirSync(root + '/listening/clips', { recursive: true })

// 标题的转写时间常包含上篇读题和等待时间。切点取正文首尾，保留短暂余量。
export function prepareListening(row) {
  const { id, segs } = row
  for (let i = segs.length - 1; i > 0; i--) {
    const prev = segs[i - 1], cur = segs[i]
    const quote = cur.text.trim() === '"'
    if (quote || /\b(Mr|Mrs|Ms|Dr|St)\.$/.test(prev.text)) {
      prev.text += quote ? '"' : ' ' + cur.text
      if (!quote) prev.t1 = cur.t1
      segs.splice(i, 1)
    }
  }
  const { duration, cuts: ranges } = cuts[id]
  row.duration = duration
  const heads = segs.flatMap((s, i) => /^(Conversation|Passage|Lecture|Section) /.test(s.text) ? [i] : [])
  assert.equal(heads.length, ranges.length, id)
  const [transcript, translatedQuestions] = row.zh.split(/\n+题目\n+/)
  row.qZh = translatedQuestions
  const zh = transcript.split(/\n+(?=(?:[ABC] 节|对话|篇章|讲座)[^\n]{0,30}(?:\n|$))/)
  const questions = row.q.split(/\n+(?=\d+\.)/)
  if (ranges.length) assert.equal(zh.length, ranges.length, id)
  // 第三章的第 12 题归属随篇目变化。
  const starts = id.startsWith('c2-') ? [1, 5] : id.startsWith('c3-') ?
    [9, ['c3-01','c3-02','c3-04','c3-05'].includes(id) ? 12 : 13] :
    heads.map(i => Number(segs[i].text.match(/Questions (\d+)/)[1]))
  row.clips = ranges.map(([first, last], n) => {
    const index = heads[n]
    const next = heads[n + 1] ?? segs.length
    const start = first - 0.18
    const end = last + 0.28
    const audio = '/listening/clips/' + id + '-' + (n + 1) + '.m4a'
    assert(start >= 0 && end < duration && first < last, id)
    segs[index].heading = true
    segs[index].t0 = segs[index].t1 = segs[index + 1].t0 = first
    const body = segs.slice(index + 1, next)
    body.at(-1).t1 = last
    const q = questions.filter(line => {
      const num = parseInt(line, 10)
      return num >= starts[n] && (n === starts.length - 1 || num < starts[n + 1])
    })
    assert(q.length, id)
    const qZh = translatedQuestions?.split(/\n+/).filter(line => q.some(en => parseInt(en,10) === parseInt(line,10)))
    if (qZh) assert.equal(qZh.length, q.length, id)
    const title = zh[n].split('\n')[0].replace(/^[ABC] 节 · /, '').split('（')[0]
    execFileSync(ffmpeg.path, ['-loglevel','error','-y','-ss',String(start),'-i',root + row.audio,
      '-t',String(end - start),'-c:a','copy','-movflags','+faststart',root + audio])
    return { title, audio, start, duration: end - start, index, next, zh: zh[n], qZh: qZh?.join('\n'), q: q.join('\n') }
  })
  const clips = ranges.length ? row.clips : [{ index: -1, next: segs.length, zh: row.zh }]
  clips.forEach(({index, next, zh}, n) => {
    const key = id + '-' + (n + 1)
    const text = index < 0 ? zh : zh.slice(zh.indexOf('\n') + 1)
    const lines = text.match(/[^。！？!?\n]+[。！？!?]*/g).map(s => s.trim()).filter(Boolean)
    let i = index + 1, j = 0
    for (const [enCount, zhCount] of pairs[key]) {
      segs[i].translation = lines.slice(j, j + zhCount).join('')
      for (let k = 0; k < enCount; k++) segs[i+k].group = i
      i += enCount
      j += zhCount
    }
    assert.equal(i, next, key)
    assert.equal(j, lines.length, key)
  })
  if (ranges.length) assert.equal(row.clips.map(c => c.q).join('\n'), row.q.replace(/\n+/g,'\n'), id)
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]
    if (s.heading) continue
    const next = segs[i + 1]
    if (next) s.t1 = Math.min(s.t1, next.t0)
    assert(s.t0 >= 0 && s.t0 < s.t1 && s.t1 <= duration + 0.1, id + ':' + i)
  }
}
