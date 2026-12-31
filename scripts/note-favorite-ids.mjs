import fs from 'node:fs'
import assert from 'node:assert/strict'
const ids = fs.readdirSync(new URL('../docs/notes/', import.meta.url)).filter(name => name.endsWith('.md')).map(name => name.slice(0, -3)).sort()
assert.ok(ids.every(id => /^[A-Za-z0-9_-]{1,80}$/.test(id)))
const file = new URL('../functions/_note-favorite-ids.js', import.meta.url)
const content = '// 自动生成：node scripts/note-favorite-ids.mjs --write\nexport const NOTE_FAVORITE_IDS = new Set(' + JSON.stringify(ids) + ')\n'
if (process.argv.includes('--write')) fs.writeFileSync(file, content)
else assert.equal(fs.readFileSync(file, 'utf8'), content, '笔记收藏 ID 白名单过期，运行 node scripts/note-favorite-ids.mjs --write')
