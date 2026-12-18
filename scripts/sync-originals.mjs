import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const notesDir = path.join(root, 'docs', 'notes')
const filesDir = path.join(root, 'docs', 'public', 'files')
const imagesDir = path.join(root, 'docs', 'public', 'images')

// 历史遗留：早期版本会在每次 dev/build 直接删除 library.md（P0-5 已移除该破坏性行为）。
// 日常构建绝不删除任何文件；若发现遗留文件，只提示人工确认，不自动处理。
const legacy = path.join(notesDir, 'library.md')
if (fs.existsSync(legacy)) {
  console.log('[sync] 提示：检测到历史文件 docs/notes/library.md（已停用的「原件下载」页）。')
  console.log('[sync] 本脚本不会自动删除；如确认无用，请人工移除并单独提交。')
}

const pdfs = fs.existsSync(filesDir)
  ? fs.readdirSync(filesDir).filter((f) => /\.pdf$/i.test(f)).sort()
  : []
const images = fs.existsSync(imagesDir)
  ? fs.readdirSync(imagesDir).filter((f) => /\.(png|jpe?g|gif|svg|webp)$/i.test(f)).sort()
  : []

console.log(`[sync] 资源检查：${pdfs.length} 份 PDF / ${images.length} 张图片（放在 docs/public 下，可在笔记中引用）`)

// 笔记唯一权威源说明：docs/notes 为构建直接读取的源；scripts/notes_source 仅为历史归档。
// 这里只报告差异数量，绝不自动复制，避免用旧内容覆盖较新的笔记。
const archiveDir = path.join(root, 'scripts', 'notes_source')
if (fs.existsSync(archiveDir)) {
  const current = fs.readdirSync(notesDir).filter((f) => f.endsWith('.md')).sort()
  let differing = 0
  for (const f of current) {
    const archived = path.join(archiveDir, f)
    if (!fs.existsSync(archived)) continue
    const a = fs.readFileSync(path.join(notesDir, f), 'utf8')
    const b = fs.readFileSync(archived, 'utf8')
    if (a !== b) differing++
  }
  if (differing) {
    console.log(`[sync] 提示：scripts/notes_source 有 ${differing} 篇与 docs/notes 不同（历史归档，不自动同步；权威源为 docs/notes）`)
  }
}
