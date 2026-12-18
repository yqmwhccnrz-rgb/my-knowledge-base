// 内链与资源路径检查（P0-5）：扫描 Markdown 里的站内链接与 public 资源引用，
// 报告失效目标并让 CI/validate 失败。只读，不修改任何文件。
// 豁免项集中在白名单并注明原因；VitePress 自身的死链检查由 config.mjs 严格模式负责。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = path.join(root, 'docs')
const publicDir = path.join(docsDir, 'public')

// 明确豁免：无法在静态构建中解析、但已确认无害的路径（附原因）
const ALLOW = new Set([
  // Cloudflare Pages Functions 接口，本地静态构建不存在，线上由 CF 提供
  '/api/favorites',
  '/api/records',
  '/api/logout'
])

// 只认 Markdown 链接语法 [text](target) 与图片 ![alt](target) 的目标
const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist' || ent.name.startsWith('.')) continue
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(p, out)
    else if (ent.name.endsWith('.md')) out.push(p)
  }
  return out
}

// 目标是否存在：.html 映射到同名 .md；其余查 public / docs；允许省略扩展名的页面
function resolveTarget(urlPath) {
  const clean = decodeURIComponent(urlPath.split('#')[0].split('?')[0])
  if (!clean || clean === '/') return true
  if (ALLOW.has(clean)) return true
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('mailto:')) return true

  if (clean.endsWith('.html')) {
    return fs.existsSync(path.join(docsDir, clean.slice(0, -5) + '.md'))
  }
  if (fs.existsSync(path.join(publicDir, clean))) return true
  if (fs.existsSync(path.join(docsDir, clean))) return true
  if (fs.existsSync(path.join(docsDir, clean + '.md'))) return true
  if (fs.existsSync(path.join(docsDir, clean, 'index.md'))) return true
  return false
}

const files = walk(docsDir)
const broken = []
let total = 0
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  let m
  LINK_RE.lastIndex = 0
  while ((m = LINK_RE.exec(text)) !== null) {
    const url = m[1]
    if (!url.startsWith('/')) continue // 只检查站内绝对路径，外链/相对锚点交给 VitePress
    total++
    if (!resolveTarget(url)) {
      const line = text.slice(0, m.index).split('\n').length
      broken.push({ file: path.relative(root, file), line, url })
    }
  }
}

if (broken.length) {
  console.error(`链接检查失败：${broken.length} 处死链（共检查 ${total} 条站内链接）`)
  for (const b of broken) console.error(`  ${b.file}:${b.line}  ->  ${b.url}`)
  process.exit(1)
}
console.log(`链接检查通过：${total} 条站内链接均可解析（豁免 ${ALLOW.size} 个 API 路径）`)
