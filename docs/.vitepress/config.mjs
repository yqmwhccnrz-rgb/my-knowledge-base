import { reading } from './reading.mjs'
import { compact, searchIndexInput } from './compact.mjs'
import { courseGroups, cleanHeading } from './theme/courseGroups.js'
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

const data = name => JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/' + name + '.json'), 'utf8'))
const subjects = data('subjects')
const groups = courseGroups(subjects)
const counts = new Map()
const questions = data('questions')
for (const { note } of questions) counts.set(note, (counts.get(note) || 0) + 1)
const sidebarGroups = groups.map(({ name, ids }) => ({
  text: name, collapsed: true,
  items: ids.map(id => ({ text: readTitle(id + '.md'), link: '/notes/' + id + '.html' }))
}))

// 每页独立的 description，避免全站共用一句站点描述（利于搜索结果与分享卡片）
const PAGE_DESCRIPTIONS = {
  'index.md': `个人知识库：${groups.flatMap(g => g.ids).length} 门课程精要笔记、${questions.length} 道习题、四六级英语阅读、听力与听写训练。`,
  'cpa-practice.md': 'CPA 六科按章节顺序或随机刷题，逐题判分、按需查看解析，支持收藏题目。',
  'quiz.md': '按非 CPA 科目随机抽题，覆盖单选、多选、判断、填空、程序设计与计算分析题，提交后即时判分并查看解析。',
  'listening.md': '75 段英语听力真题，按章节与分段筛选，支持逐句高亮对照英文原文与中文翻译。',
  'reading.md': '英语练习：词组填空、词组短语背诵、短篇阅读、写作练习、翻译练习、长难句测试与听写训练七大板块，可按 CET-4 / CET-6 难度切换；词组短语支持遮盖自测，写作与翻译附参考范文与考点点拨，听写含 200 段盲听打字与逐词核对。'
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

const chapterPlans = new Map()

export default defineConfig({
  vite: {
    plugins: [searchIndexInput(), compact(chapterPlans)],
    // 直接替换默认目录，避免两套滚动监听并存以及离页后更新已卸载的标记。
    resolve: { alias: { './VPDocAsideOutline.vue': path.resolve(here, 'theme/NoteOutline.vue') } }
  },
  title: '我的知识库',
  description: '笔记与课程刷题',
  lang: 'zh-CN',
  // 关掉「Last updated」：Cloudflare Pages 用浅克隆构建，git 时间等于构建时间，
  // 各页显示的日期都相同且失真，英文文案也与全站中文不一致，容易误导。
  lastUpdated: false,
  // PWA：可安装为 App，断网时展示离线提示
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
  // 仅在用户指向课程时预取，避免首页和侧栏一次下载整组笔记。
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
      md.use(reading, subjects, questions)
    }
  },
  // 首页笔记卡片由 docs/notes 自动生成，新增笔记后无需手改首页；
  // 数据写入 noteCards（而非默认的 features），这样 VitePress 默认网格不渲染，
  // 改由首页工作台按课程分类展示。
  // 同时为每页写入独立 description（SSR 与客户端路由都会用到）
  transformPageData(pageData) {
    const rp = pageData.relativePath || ''
    if (rp === 'index.md' && pageData.frontmatter.layout === 'home') {
      pageData.frontmatter.noteCards = [
        { title: '全站导览', link: '/notes/overview.html' },
        ...sidebarGroups.flatMap(g => g.items.map(({ text, link }) => ({ title: text, link })))
      ]
    }
    if (rp === 'notes/overview.md') {
      pageData.frontmatter.courses = subjects.filter(s => s.enabled && s.questionKey).map(s => {
        const raw = fs.readFileSync(path.join(notesDir, path.basename(s.notePath, '.html') + '.md'), 'utf8')
        const chapters = raw.match(/^## 第\s*\d+\s*章/gm)?.length || 0
        const target = s.group === 'cpa' ? 'cpa-practice' : 'quiz'
        return { path: s.notePath, chapters, count: counts.get(s.questionKey) || 0,
          practice: '/' + target + '.html?subject=' + encodeURIComponent(s.questionKey) }
      })
    }
    if (rp === 'cpa-practice.md' || rp === 'quiz.md') {
      const paths = JSON.parse(fs.readFileSync(path.resolve(here, '../public/data/question-links.json'), 'utf8'))
      for (const { chapters, sections } of Object.values(paths)) {
        for (const pair of [...Object.values(chapters), ...Object.values(sections)]) pair[1] = cleanHeading(pair[1])
      }
      pageData.frontmatter.questionLinks = Object.fromEntries(subjects
        .filter(s => s.questionKey && (s.group === 'cpa') === (rp === 'cpa-practice.md'))
        .map(s => [s.questionKey, paths[s.questionKey]]))
    }
    if (rp === 'cpa-practice.md') {
      pageData.frontmatter.cpaChapters = Object.fromEntries(subjects.filter(s => s.enabled && s.group === 'cpa').map(s => {
        const raw = fs.readFileSync(path.join(notesDir, s.id + '.md'), 'utf8')
        return [s.questionKey, Object.fromEntries([...raw.matchAll(/^## 第\s*(\d+)\s*章\s*(.+)$/gm)].map(m => [m[1], cleanHeading(m[2].trim())]))]
      }))
    }
    const desc = pageDescription(rp)
    if (desc) return { description: cleanDescription(desc) }
  },
  // 去掉 VitePress 默认注入的 Inter 字体 preload 标签：站点已统一用系统字体，
  // 无需下载 66KB 的 woff2（@font-face 的 Inter 也因字体变量被覆盖而不再被引用）。
  async transformHtml(html, file) {
    const note = file.match(/(?:^|\/)notes\/([\w-]+)\.html$/)?.[1]
    const plan = chapterPlans.get(note)
    if (plan) {
      if (!html.includes(plan.full)) throw new Error(note + ' 静态正文与分章产物不一致')
      html = html.replace(plan.full, () => plan.light)
    }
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
    groups,
    nav: [
      { text: '首页', link: '/' },
      { text: '笔记', link: '/notes/overview.html' },
      { text: '课程刷题', link: '/quiz.html' },
      { text: 'CPA 刷题', link: '/cpa-practice.html' },
      { text: '英语练习', link: '/reading.html' },
      { text: '英语听力', link: '/listening.html' }
    ],
    sidebar: [{ text: '笔记', items: sidebarGroups }],
    darkModeSwitchLabel: '外观',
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
    outline: { level: [2, 3], label: '章节目录' },
    docFooter: { prev: false, next: false },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '切换课程',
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
