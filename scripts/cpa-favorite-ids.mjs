// 与题库同步的服务端 ID 白名单。新增 CPA 题后重新生成并提交。
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read = name => JSON.parse(fs.readFileSync(new URL('../docs/public/data/' + name + '.json', import.meta.url), 'utf8'))
const cpa = new Set(read('subjects').filter(s => s.enabled && s.group === 'cpa').map(s => s.questionKey))
const ids = read('questions').filter(q => cpa.has(q.note)).map(q => q.id).sort()
assert.equal(new Set(ids).size, ids.length)
assert.ok(ids.every(id => /^[A-Za-z0-9_-]{1,80}$/.test(id)))
const file = new URL('../functions/_cpa-favorite-ids.js', import.meta.url)
const lines = []
for (let i = 0; i < ids.length; i += 12) lines.push('  ' + ids.slice(i, i + 12).map(id => JSON.stringify(id)).join(', ') + ',')
const content = '// 自动生成：node scripts/cpa-favorite-ids.mjs --write\nexport const CPA_FAVORITE_IDS = new Set([\n' + lines.join('\n') + '\n])\n'
if (process.argv.includes('--write')) fs.writeFileSync(file, content)
else assert.equal(fs.readFileSync(file, 'utf8'), content, 'CPA 收藏 ID 白名单过期，运行 node scripts/cpa-favorite-ids.mjs --write')
console.log('CPA 收藏 ID 白名单：' + ids.length + ' 道题')
