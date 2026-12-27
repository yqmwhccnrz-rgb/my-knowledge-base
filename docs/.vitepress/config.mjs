import { defineConfig } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)

// 站点域名与规范化链接：用于 canonical / og:url，避免搜索结果重复收录
const SITE_URL = 'https://my-knowledge-base-e0h.pages.dev'
function canonicalUrl(relativePath) {
  if (!relativePath || relativePath === 'index.md') return SITE_URL + '/'
  return SITE_URL + '/' + relativePath.replace(/\.md$/, '.html')
}

// KaTeX 公式渲染插件（CommonJS）
// 插件内置的是 KaTeX 0.16，而主题样式来自顶层 KaTeX 0.19；
// 这里显式传入顶层实例，让「渲染 HTML」与「CSS 样式」版本一致，
// 否则 \ne 等叠字会错位（斜线浮在等号旁边而不是叠成 ≠）。
const katex = require('katex')
const katexPluginModule = require('@vscode/markdown-it-katex')
const katexPlugin = katexPluginModule.default || katexPluginModule
const here = path.dirname(fileURLToPath(import.meta.url))
const notesDir = path.resolve(here, '../notes')

function readTitle(file) {
  const raw = fs.readFileSync(path.join(notesDir, file), 'utf8')
  const match = raw.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : file.replace(/\.md$/, '')
}

function noteLinks() {
  if (!fs.existsSync(notesDir)) return []
  // 全站导览（overview.md）排最前，其余按文件名顺序；「原件下载」页已移除，不进导航
  const rank = (f) => (f === 'overview.md' ? 0 : 1)
  return fs.readdirSync(notesDir)
    .filter((f) => f.endsWith('.md') && f !== 'library.md')
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((f) => ({
      text: readTitle(f),
      link: `/notes/${f.replace(/\.md$/, '')}.html`
    }))
}

// 从每篇笔记里提取最关键信息，作为首页卡片的简要内容
function readSummary(file) {
  const raw = fs.readFileSync(path.join(notesDir, file), 'utf8')
  const frontmatter = raw.match(/^---\n([\s\S]*?)\n---/)
  const own = frontmatter?.[1].match(/^summary:\s*(.+)$/m)
  if (own) return own[1].trim().replace(/^["']|["']$/g, '')

  // 优先「笔记概要」里的核心内容，其次取第一段正文
  const core = raw.match(/\*\*核心内容\*\*[：:]\s*(.+)/)
  let text = core ? core[1] : ''
  if (!text) {
    const para = raw.split(/\n\s*\n/).find((p) => {
      const t = p.trim()
      return t && !/^(#|>|:::|\||---|\*\*)/.test(t)
    })
    text = para || ''
  }
  text = text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 78 ? `${text.slice(0, 76)}…` : text
}

// 首页卡片覆盖全部笔记，避免只有按字母序的前三篇能被首页直达。
// 顺序与侧栏一致（overview.md 全站导览排最前，其余按文件名）。生成的卡片由
// HomeNotes 组件以左右滑动轮播展示（一次一张），不再走 VitePress 默认网格。
function featureCards() {
  if (!fs.existsSync(notesDir)) return []
  const files = fs.readdirSync(notesDir)
    .filter((f) => f.endsWith('.md') && f !== 'library.md')
    .sort((a, b) => {
      const rank = (x) => (x === 'overview.md' ? 0 : 1)
      return rank(a) - rank(b) || a.localeCompare(b)
    })
  return files.map((f) => ({
    title: readTitle(f),
    details: readSummary(f),
    link: `/notes/${f.replace(/\.md$/, '')}.html`,
    linkText: '阅读笔记'
  }))
}

// 每页独立的 description，避免全站共用一句站点描述（利于搜索结果与分享卡片）
const PAGE_DESCRIPTIONS = {
  'index.md': '个人知识库：25 门课程精要笔记、4490 道习题、四六级英语阅读、75 段英语听力与 200 题听写训练，能读、能查、能练。',
  'cpa-practice.md': 'CPA 六科按章节顺序或随机刷题，逐题判分、按需查看解析，自动保存进度。',
  'quiz.md': '按 19 门非 CPA 科目随机抽题，覆盖单选、多选、判断、填空、程序设计与计算分析题，提交后即时判分并查看解析。',
  'listening.md': '75 段英语听力真题，按章节与分段筛选，支持逐句高亮对照英文原文与中文翻译。',
  'reading.md': '英语练习：词组填空、词组短语背诵、短篇阅读、写作练习、翻译练习与听写训练六大板块，可按 CET-4 / CET-6 难度切换；词组短语支持遮盖自测，写作与翻译附参考范文与考点点拨，听写含 200 段盲听打字与逐词核对。'
}

function readNoteDescription(file) {
  const raw = fs.readFileSync(path.join(notesDir, file), 'utf8')
  const m = raw.match(/^---\n([\s\S]*?)\n---/)
  const own = m?.[1].match(/^summary:\s*(.+)$/m)
  if (!own) return ''
  return own[1].trim().replace(/^["']|["']$/g, '')
}

function pageDescription(relativePath) {
  if (PAGE_DESCRIPTIONS[relativePath]) return PAGE_DESCRIPTIONS[relativePath]
  const name = relativePath.startsWith('notes/') ? relativePath.slice(6) : ''
  if (name.endsWith('.md')) {
    const d = readNoteDescription(name)
    if (d) return d
  }
  return ''
}

function cleanDescription(text) {
  const s = String(text).replace(/\s+/g, ' ').trim()
  return s.length > 150 ? `${s.slice(0, 148)}…` : s
}

const notes = noteLinks()

// 阅读页与首页使用相同的分组顺序。
const slugs408 = ['datastructure', 'coa', 'os', 'network']
const is408 = (n) => slugs408.some((s) => n.link === `/notes/${s}.html`)
// 按 408 统考科目顺序整理，便于查阅
const notes408 = slugs408
  .map((slug) => notes.find((n) => n.link === `/notes/${slug}.html`))
  .filter(Boolean)
const isCPA = (n) => n.text.includes('（CPA）')
const cpaNotes = notes.filter(isCPA)
// 程序类分组：按「语言 → 数据库 → Python 系 → 理论」的学习顺序排列
const slugsProg = ['welcome', 'java', 'matlab', 'database', 'python', 'datamining', 'ml', 'mltheory']
const isProg = (n) => slugsProg.some((s) => n.link === `/notes/${s}.html`)
const notesProg = slugsProg
  .map((slug) => notes.find((n) => n.link === `/notes/${slug}.html`))
  .filter(Boolean)
const otherNotes = notes.filter((n) => !isCPA(n) && !is408(n) && !isProg(n) && n.link !== '/notes/overview.html')
// 按 CPA 考试试卷顺序整理，便于查阅
const cpaOrder = ['会计', '审计', '税法', '经济法', '财务成本管理', '公司战略']
cpaNotes.sort((a, b) => {
  const ia = cpaOrder.findIndex((k) => a.text.includes(k))
  const ib = cpaOrder.findIndex((k) => b.text.includes(k))
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
})

export default defineConfig({
  title: '我的知识库',
  description: '笔记与课程刷题',
  lang: 'zh-CN',
  // 关掉「Last updated」：Cloudflare Pages 用浅克隆构建，git 时间等于构建时间，
  // 各页显示的日期都相同且失真，英文文案也与全站中文不一致，容易误导。
  lastUpdated: false,
  // PWA：可安装为 App + 离线缓存已访问页面
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' }],
    ['link', { rel: 'manifest', href: '/manifest.webmanifest' }],
    // 与站点灰白主调一致（原为 VitePress 默认蓝）
    ['meta', { name: 'theme-color', content: '#fafaf9' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: '我的知识库' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }],
    ['link', { rel: 'apple-touch-icon', href: '/icon-192.png' }],
    ['script', { src: '/register-sw.js', defer: '' }]
  ],
  // 开放浅色 / 深色 / 跟随系统三档主题切换（自定义组件已有 .dark 样式覆盖）
  appearance: true,
  // 关掉 VitePress 的全站自动预取：侧栏 8 篇笔记链接都在视口内，会一次性预取
  // 约 1.4MB 的完整页面 chunk，与题库/听力数据争抢带宽。站内导航由浏览器 HTTP
  // 缓存与 Service Worker 缓存保障，点击时按需加载即可。
  router: { prefetchLinks: false },
  // 死链检查改为严格模式（P0-5）：默认任何失效内链都会让构建失败。
  // 仅在白名单里列出确实无法解析、且已确认无害的路径（附原因），不得随意扩充。
  ignoreDeadLinks: [
    // 站内组件里指向 Cloudflare Pages Functions 的 API：本地静态构建时不存在，
    // 属预期 404（README 已说明），仅豁免这三个路径。
    /^\/api\/favorites(?:\?.*)?$/,
    /^\/api\/records(?:\?.*)?$/,
    /^\/api\/logout(?:\?.*)?$/
  ],
  srcExclude: ['public/**'],
  // KaTeX：笔记里的 $...$ / $$...$$ 由 markdown-it-katex 插件在页面渲染。
  markdown: {
    config(md) {
      // 只为明确标为行标题的加粗首列生成语义表头，避免在浏览器反复扫描表格。
      md.core.ruler.after('inline', 'row-headers', ({ tokens }) => {
        for (let i = 1; i < tokens.length; i++) {
          if (tokens[i].type !== 'td_open' || tokens[i - 1].type !== 'tr_open') continue
          if (!/^\*\*[^*]+\*\*$/.test(tokens[i + 1].content)) continue
          tokens[i].tag = tokens[i + 2].tag = 'th'
          tokens[i].attrSet('scope', 'row')
        }
      })
      md.use(katexPlugin, { katex, throwOnError: false, strict: false })
    }
  },
  // 首页笔记卡片由 docs/notes 自动生成，新增笔记后无需手改首页；
  // 数据写入 noteCards（而非默认的 features），这样 VitePress 默认网格不渲染，
  // 改由首页工作台按课程分类展示。
  // 同时为每页写入独立 description（SSR 与客户端路由都会用到）
  transformPageData(pageData) {
    const rp = pageData.relativePath || ''
    if (rp === 'index.md' && pageData.frontmatter.layout === 'home') {
      pageData.frontmatter.noteCards = featureCards()
    }
    if (rp === 'notes/overview.md') {
      const data = name => JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/' + name + '.json'), 'utf8'))
      const counts = new Map()
      for (const { note } of data('questions')) counts.set(note, (counts.get(note) || 0) + 1)
      pageData.frontmatter.courses = data('subjects').filter(s => s.enabled && s.questionKey).map(s => {
        const raw = fs.readFileSync(path.join(notesDir, path.basename(s.notePath, '.html') + '.md'), 'utf8')
        const chapters = raw.match(/^## 第\s*\d+\s*章/gm)?.length || 0
        const target = s.group === 'cpa' ? 'cpa-practice' : 'quiz'
        return { path: s.notePath, chapters, count: counts.get(s.questionKey) || 0,
          practice: '/' + target + '.html?subject=' + encodeURIComponent(s.questionKey) }
      })
    }
    if (rp === 'cpa-practice.md' || rp === 'quiz.md') {
      const paths = JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/question-links.json'), 'utf8'))
      const subjects = JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/subjects.json'), 'utf8'))
      pageData.frontmatter.questionLinks = Object.fromEntries(subjects
        .filter(s => s.questionKey && (s.group === 'cpa') === (rp === 'cpa-practice.md'))
        .map(s => [s.questionKey, paths[s.questionKey]]))
    }
    if (rp === 'cpa-practice.md') {
      const subjects = JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/subjects.json'), 'utf8'))
      pageData.frontmatter.cpaChapters = Object.fromEntries(subjects.filter(s => s.enabled && s.group === 'cpa').map(s => {
        const raw = fs.readFileSync(path.join(notesDir, s.id + '.md'), 'utf8')
        return [s.questionKey, Object.fromEntries([...raw.matchAll(/^## 第\s*(\d+)\s*章\s*(.+)$/gm)].map(m => [m[1], m[2].trim()]))]
      }))
    }
    const desc = pageDescription(rp)
    if (desc) return { description: cleanDescription(desc) }
  },
  // 去掉 VitePress 默认注入的 Inter 字体 preload 标签：站点已统一用系统字体，
  // 无需下载 66KB 的 woff2（@font-face 的 Inter 也因字体变量被覆盖而不再被引用）。
  async transformHtml(html) {
    return html.replace(/<link rel="preload"[^>]*inter-roman[^>]*>/g, '')
  },
  // 社交分享卡片（Open Graph / Twitter）
  transformHead({ title, description, page }) {
    const desc = cleanDescription(description || '笔记与课程刷题')
    // VitePress 的 transformHead 中 page 是字符串路径（如 notes/math.md），
    // 不是 PageData 对象；pageData.relativePath 才是对象形式，勿混用。
    const canonical = canonicalUrl(typeof page === 'string' ? page : '')
    return [
      ['link', { rel: 'canonical', href: canonical }],
      ['meta', { property: 'og:url', content: canonical }],
      // 1200×630 社交分享图（2x 高清渲染）
      ['meta', { property: 'og:image', content: SITE_URL + '/og-image.png' }],
      ['meta', { property: 'og:locale', content: 'zh_CN' }],
      ['meta', { name: 'robots', content: 'index,follow' }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: '我的知识库' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: desc }],
      ['meta', { name: 'twitter:card', content: 'summary' }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: desc }]
    ]
  },
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '笔记', link: '/notes/overview.html' },
      { text: '课程刷题', link: '/quiz.html' },
      { text: 'CPA 刷题', link: '/cpa-practice.html' },
      { text: '英语练习', link: '/reading.html' },
      { text: '英语听力', link: '/listening.html' }
    ],
    sidebar: [
      {
        text: '笔记',
        items: [
          { text: '<i class="kb-guide-dot"></i>全站导览', link: '/notes/overview.html' },
          {text:'CPA', collapsed:true, items:cpaNotes},
          {text:'数学与经济金融', collapsed:true, items:otherNotes},
          {text:'408', collapsed:true, items:notes408},
          {text:'编程与数据科学', collapsed:true, items:notesProg}
        ]
      },
      {
        text: '练习',
        items: [
          { text: '课程刷题', link: '/quiz.html' },
          { text: 'CPA 刷题', link: '/cpa-practice.html' },
          { text: '英语练习', link: '/reading.html' },
          { text: '英语听力', link: '/listening.html' }
        ]
      }
    ],
    search: {
      provider: 'local',
      options: {
        miniSearch: { searchOptions: { boost: { title: 6, titles: 3, text: 1 } } },
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            noResultsText: '没有找到相关内容',
            resetButtonTitle: '清除搜索',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
            displayDetails: '显示详情',
            backButtonTitle: '返回'
          }
        }
      }
    },
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: false, next: false },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    skipToContentLabel: '跳到正文',
    // 404 页文案（VitePress 默认英文）
    notFound: {
      title: '页面不存在',
      quote: '这个地址可能已经移动或从未存在过。',
      linkLabel: '返回首页',
      linkText: '回到首页',
      code: '404'
    }
  }
})
