import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { chapterOf, drawQuestionId } from '../docs/.vitepress/theme/cpa-practice.js'
import { CPA_BATCH_SIZE, cpaBatches, generalIndex, generalBatches, GENERAL_BATCH_SIZE } from '../docs/.vitepress/theme/question-partitions.js'
import { readBuiltNote } from './read-built-note.mjs'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/favorites', route => route.fulfill({ json: {scope:'N'.repeat(43), favorites:[]} }))
})

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(e => e.message)).toEqual([])
})

test('课程排序、长笔记和解析', async ({ page }) => {
  const requests = []
  page.on('request', r => requests.push(r.url()))
  await page.goto('/')
  await expect(page.locator('.study-list a').nth(2)).toHaveAttribute('href', '/notes/tax.html')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-tabs button').nth(1).click()
  await expect(page.locator('.study-list a').first()).toHaveAttribute('href', '/notes/math.html')
  expect(requests.some(url => /questions.*json|Reading\.|Listening\.|Quiz\./.test(url))).toBe(false)
  await expect(page.locator('.study-actions')).toHaveCount(0)
  await page.locator('.study-list a').first().click()
  const focus = page.locator('.kb-doc-actions .kb-focus-btn')
  await focus.click()
  await expect(page.locator('.VPNav')).toBeHidden()
  await page.getByRole('button', { name: '退出专注' }).click()
  await expect(focus).toBeVisible()
  await expect(page.locator('.VPSidebar a[href="/quiz.html"]')).toHaveCount(0)
  await expect(page.locator('.vp-doc .katex').first()).toBeAttached()
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const offset = await page.locator('.vp-doc h2[id]').nth(7).evaluate(async el => {
    el.scrollIntoView({ behavior: 'instant' })
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return Math.abs(el.getBoundingClientRect().top)
  })
  expect(offset).toBeLessThan(180)
  await page.goto('/notes/accounting.html')
  const summary = page.locator('details.kb-reveal summary').first()
  await summary.click()
  await expect(page.locator('details.kb-reveal[open]').first()).toBeVisible()
})

test('题库失败重试、判分与 CPA 收藏', async ({ page }) => {
  await page.route('**/questions-general-index.json', route => route.abort(), { times: 1 })
  await page.goto('/quiz.html')
  await page.getByRole('button', { name: '重试' }).click()
  await page.locator('.quiz-bar select').nth(2).selectOption('choice')
  await page.locator('.quiz-card input[type=radio]').first().check()
  await expect(page.locator('.quiz-result').first()).toBeVisible()
  await page.goto('/cpa-practice.html?subject=Accounting')
  await page.locator('.favorite').click()
  await page.reload()
  await expect(page.locator('.saved-filter')).toContainText('(1)')
  await page.getByText('随机一题', { exact: true }).click()
  await expect(page.locator('.stem')).toHaveCount(1)
})

test('按章练习只加载当前课程，切换与重试正常', async ({ page }) => {
  // 此处精确核对前台分片请求；省流模式关闭随机预取，预取另有专项覆盖。
  await page.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}))
  const requested = []
  page.on('request', r => {
    const name = new URL(r.url()).pathname
    if (name.startsWith('/data/questions-general')) requested.push(name)
  })
  await page.goto('/quiz.html?subject=Math&chapter=1')
  await expect(page.locator('.quiz-tip')).toContainText('第 1 章')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(requested).toEqual(['/data/questions-general-Math.json'])
  await page.getByText('查看全科').click()
  await expect(page.locator('.quiz-tip')).not.toContainText('第 1 章')
  expect(requested).toHaveLength(1)
  await page.route('**/questions-general-Micro.json', route => route.abort(), { times: 1 })
  await page.locator('.quiz-bar select').first().selectOption('Micro')
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.locator('.quiz-bar select').first()).toHaveValue('Micro')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  await page.locator('.quiz-bar select').first().selectOption('all')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  await expect(page.locator('.quiz-bar select').first()).toHaveValue('all')
  expect(requested.slice(0,4)).toEqual(['/data/questions-general-Math.json',
    '/data/questions-general-Micro.json', '/data/questions-general-Micro.json',
    '/data/questions-general-index.json'])
  expect(requested).not.toContain('/data/questions-general.json')
  expect(requested.filter(path => path === '/data/questions-general-Math.json')).toHaveLength(1)
  expect(requested.filter(path => path === '/data/questions-general-Micro.json')).toHaveLength(2)
  expect(requested.length).toBeLessThanOrEqual(9)
})

test('听写、音频失败和恢复', async ({ page }) => {
  await page.goto('/reading.html')
  await expect(page.locator('.rd-badge')).toBeVisible()
  await page.getByText('听写训练', { exact: true }).click()
  await expect(page.locator('.dict-card')).toHaveCount(10)
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error('offline'))
  })
  await page.goto('/listening.html')
  const play = page.locator('.listen button[aria-label="播放"]').first()
  await play.click()
  await expect(page.locator('.listen [role=alert]')).toContainText('播放失败')
  await expect(page.locator('.listen button[aria-label="暂停"]')).toHaveCount(0)
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = async function () {
      Object.defineProperty(this, 'paused', { value: false })
    }
  })
  await play.click()
  await expect(page.locator('.listen button[aria-label="暂停"]')).toHaveCount(1)
  await expect(page.locator('.listen [role=alert]')).toHaveCount(0)
})

test('模拟交卷前隐藏答案，交卷后显示', async ({ page }) => {
  await page.goto('/quiz.html')
  const filters = page.locator('.quiz-bar select')
  await filters.nth(2).selectOption('choice')
  await filters.nth(1).selectOption('exam')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  for (const card of await page.locator('.quiz-card').all()) {
    await card.locator('input[type=radio]').first().check()
  }
  await expect(page.locator('.quiz-result')).toHaveCount(0)
  await page.locator('.quiz-footer button.primary').click()
  await page.locator('.quiz-footer button.primary').click()
  await expect(page.locator('.quiz-result')).toHaveCount(5)
})

test('模拟交卷纯主观题只展示参考答案，不显示错误的正确率', async ({ page }) => {
  await page.goto('/quiz.html')
  const filters = page.locator('.quiz-bar select')
  await filters.nth(2).selectOption('essay')
  await filters.nth(1).selectOption('exam')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  for (const box of await page.locator('.quiz-essay').all()) await box.fill('先分析题意，再列出解题步骤。')
  await expect(page.locator('.quiz-result')).toHaveCount(0)
  await page.locator('.quiz-footer button.primary').click()
  await page.locator('.quiz-footer button.primary').click()
  await expect(page.locator('.quiz-result.self')).toHaveCount(5)
  await expect(page.locator('.quiz-score')).toContainText('已交卷')
  await expect(page.locator('.quiz-score')).toContainText('对照参考答案自评')
  await expect(page.locator('.quiz-score')).not.toContainText('正确率')
  await expect(page.locator('.quiz-score')).not.toContainText('0 / 0')
})

test('收藏不依赖网络、章节检索和导览', async ({ page }) => {
  let apiCalls=0
  await page.route('**/api/favorites', route => { apiCalls++; return route.fulfill({status:503}) })
  await page.goto('/')
  await expect(page.locator('.study-home [role=status]')).toHaveCount(0)
  expect(apiCalls).toBe(0)
  await page.goto('/search.html')
  await page.locator('.VPLocalSearchBox .search-input').fill('股东代表诉讼')
  await expect(page.locator('.VPLocalSearchBox .result[href*="/notes/econlaw.html#"]').first()).toBeVisible()
  for (const term of ['NPV', '净现值']) {
    await page.locator('.VPLocalSearchBox .search-input').fill(term)
    await expect(page.locator('.VPLocalSearchBox .result[href*="/notes/finmgr.html#_5-1"]').first()).toBeVisible()
  }
  await page.goto('/notes/overview.html')
  await expect(page.locator('.guide .course')).toHaveCount(25)
  await expect(page.locator('.guide .course').nth(2)).toHaveAttribute('href', '/notes/tax.html')
})

test('全文索引首次网络失败后，关闭并重新打开搜索可重试', async ({page}) => {
  const requested = []
  const isIndex = url => /\/assets\/search\/[^/]+\.bin$/.test(url)
  page.on('request', request => { if (isIndex(request.url())) requested.push(request.url()) })
  await page.route('**/assets/search/*.bin', route => route.fulfill({status:503}), {times:1})
  await page.goto('/')
  expect(requested).toEqual([])
  const failure = page.waitForResponse(response => isIndex(response.url()) && response.status() === 503)
  await page.locator('.study-search').click()
  const input = page.locator('.VPLocalSearchBox .search-input')
  await input.fill('净现值')
  const response = await failure
  await response.finished()
  await page.locator('.VPLocalSearchBox').waitFor()
  await page.keyboard.press('Escape')
  await expect(page.locator('.VPLocalSearchBox')).toHaveCount(0)
  await page.locator('.study-search').click()
  await input.fill('净现值')
  await expect(page.locator('.result[href*="/notes/finmgr.html#_5-1"]').first()).toBeVisible()
  expect(requested.filter(url => url === response.url())).toHaveLength(2)
})

test('搜索索引失败显示提示，原搜索框可直接重试且保留查询', async ({page, isMobile}) => {
  let failedUrl, failedAttempts = 0, requested = 0
  // 同一分片连续失败两次，第三次恢复，验证重试不是一次性操作。
  await page.route('**/assets/search/*.bin', route => {
    const url = route.request().url()
    if (!failedUrl) failedUrl = url
    if (url === failedUrl) {
      requested++
      if (failedAttempts < 2) {
        failedAttempts++
        return route.fulfill({status:503})
      }
    }
    return route.continue()
  })
  await page.goto('/')
  expect(requested).toBe(0)
  await page.locator('.study-search').click()
  const modal = page.locator('.VPLocalSearchBox')
  const input = modal.locator('.search-input')
  await input.fill('净现值')
  // 标记本次打开的 DOM，确保没有通过关闭/重开来偷换重试。
  await modal.evaluate(el => { el.dataset.retryTest = 'same' })
  const alert = modal.getByRole('alert')
  const retry = modal.getByRole('button', {name:'重试搜索'})
  for (let i = 0; i < 2; i++) {
    await expect(alert).toContainText('搜索索引加载失败')
    await expect(modal.locator('.no-results')).toHaveCount(0)
    await expect(input).toHaveValue('净现值')
    await expect(retry).toBeVisible()
    if (isMobile) await retry.tap()
    else {
      await retry.focus()
      await retry.press('Enter')
    }
    await expect.poll(() => requested).toBe(i + 2)
  }
  await expect(modal.locator('.result[href*="/notes/finmgr.html#_5-1"]').first()).toBeVisible()
  await expect(modal).toHaveAttribute('data-retry-test','same')
  await expect(input).toHaveValue('净现值')
  await expect(input).toBeFocused()
  await expect(alert).toHaveCount(0)
  await expect(retry).toHaveCount(0)
  expect(requested).toBe(3)
  // 检索恢复后，键盘选择及手机点击仍走 VitePress 原导航。
  const selected = modal.locator('.result.selected')
  const href = await selected.getAttribute('href')
  if (isMobile) await selected.tap()
  else await input.press('Enter')
  await expect(modal).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(href.split('#')[0].replaceAll('.', '\\.')))
})

test('高数直达复用正文，全文搜索可打开章节', async ({ page }) => {
  const content = []
  page.on('request', req => {
    if (req.url().includes('/assets/content/')) content.push(req.url())
  })
  await page.goto('/notes/math.html')
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  expect(content).toEqual([])
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-search').click()
  await page.locator('.VPLocalSearchBox .search-input').fill('高等数学')
  const result = page.locator('.VPLocalSearchBox .result[href*="/notes/math.html"]').first()
  await expect(result).toBeVisible()
  await result.click()
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  await expect(page.locator('.vp-doc .katex').first()).toBeAttached()
  await expect(page).toHaveURL(/\/notes\/math\.html#/)
})

test('导览双层导航、分类定位与离页样式恢复', async ({ page }) => {
  await page.goto('/notes/overview.html#数学与经济金融')
  const nav = page.locator('.guide nav')
  const tabs = nav.locator('a')
  await expect(nav.locator('.marker')).toBeVisible()
  await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'location')
  for (const i of [2, 3, 0, 1]) {
    await tabs.nth(i).click()
    await expect(tabs.nth(i)).toHaveAttribute('aria-current', 'location')
    await expect.poll(() => nav.evaluate(el => {
      const rect = el.getBoundingClientRect()
      const link = el.querySelector('[aria-current]').getBoundingClientRect()
      const marker = el.querySelector('.marker').getBoundingClientRect()
      const list = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      return rect.top === 0 && rect.bottom === 88 &&
        document.documentElement.scrollWidth <= innerWidth &&
        Math.abs(marker.left - link.left) <= 1 && Math.abs(marker.width - link.width) <= 1 &&
        list.getBoundingClientRect().top >= rect.bottom
    })).toBe(true)
  }
  await expect(page.locator('.guide .pinned h2')).toHaveCSS('opacity', '0')
  await expect(page.locator('.kb-focus-btn')).toHaveCount(0)
  await expect(nav).toHaveCSS('height', '88px')
  await page.locator('.guide .pinned .practice').first().click()
  await expect(page.locator('.quiz-card').first()).toBeVisible()
  await expect(nav).toHaveCount(0)
  await expect(page.locator('.VPNavBar')).not.toHaveCSS('height', '52px')
})

test('平板导航与窄屏英语练习', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 800 })
  await page.goto('/reading.html')
  await expect(page.locator('.rd-tabs button')).toHaveCount(7)
  await expect(page.locator('.VPNavBarMenu')).toBeVisible()
  await expect(page.locator('.kb-dock')).toBeHidden()
  await expect(page.locator('.listening-link')).toBeHidden()
  await expect(page.locator('.VPSidebar')).toHaveCount(0)
  await page.setViewportSize({ width: 1366, height: 800 })
  await expect(page.locator('.kb-resizers')).toBeHidden()
  await page.setViewportSize({ width: 320, height: 800 })
  await expect(page.locator('.kb-dock')).toBeVisible()
  await expect(page.locator('.listening-link')).toBeVisible()
  const rows = await page.locator('.rd-tabs button').evaluateAll(buttons =>
    buttons.map(b => b.offsetTop))
  expect(rows.filter(y => y === rows[0])).toHaveLength(4)
  expect(rows.filter(y => y === rows[6])).toHaveLength(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('.listening-link').click()
  await expect(page.locator('.listen')).toBeVisible()
})

test('笔记单栏导航、对比表和专注阅读位置', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 960, height: 850 })
  await page.goto('/notes/audit.html')
  const article = page.locator('.VPDoc .vp-doc')
  await expect(article).toHaveCSS('font-size', isMobile ? '17px' : '18px')
  const comparison = article.locator('td[data-column="合理保证（审计）"]').first()
  await expect(comparison).toHaveCSS('display', isMobile ? 'block' : 'table-cell')
  if (!isMobile) {
    await expect(page.locator('.VPSidebar')).toBeHidden()
    await page.locator('.kb-outline-toggle').click()
    await expect(page.locator('.VPSidebar')).toBeVisible()
    await expect(page.locator('.aside')).toBeHidden()
    await page.locator('.kb-outline-toggle').click()
  }
  await page.locator('.kb-doc-actions .kb-focus-btn').click()
  await page.getByRole('button', { name: '章节目录', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '章节目录' })
  await dialog.locator('.tree-children a').nth(2).click()
  await expect(dialog).not.toBeVisible()
  const heading = article.locator('h3').nth(2)
  const offset = () => heading.evaluate(h => h.getBoundingClientRect().top)
  await expect.poll(offset).toBeLessThan(180)
  await expect.poll(offset).toBeGreaterThan(0)
  const scroll = distance => page.evaluate(top => new Promise(resolve => {
    window.addEventListener('scroll', () => requestAnimationFrame(() => resolve()), { once: true })
    window.scrollBy({ top, behavior: 'instant' })
  }), distance)
  await scroll(240)
  await expect(page.locator('.kb-reading-tools')).toHaveClass(/tucked/)
  await scroll(-240)
  await expect(page.locator('.kb-reading-tools')).not.toHaveClass(/tucked/)
  const before = await offset()
  await page.keyboard.press('Escape')
  await expect(page.locator('.VPNav')).toBeVisible()
  await expect.poll(async () => Math.abs(await offset() - before)).toBeLessThan(4)
  await page.emulateMedia({ media: 'print' })
  await expect(comparison).toHaveCSS('display', 'table-cell')
})

test('按需预取单篇笔记，长公式仅在自身区域滚动', async ({ page, isMobile }) => {
  const notes = []
  page.on('request', req => {
    const match = new URL(req.url()).pathname.match(/\/assets\/notes_(\w+)\.md\./)
    if (match) notes.push(match[1])
  })
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-tabs button').nth(1).click()
  const math = page.locator('.study-list a[href="/notes/math.html"]')
  expect(notes).toEqual([])
  if (!isMobile) {
    await math.hover()
    await expect.poll(() => notes).toEqual(['math'])
  }
  await math.click()
  await expect(page.locator('.vp-doc .kb-mark').first()).toBeAttached()
  // Playwright 路由拦截会禁用 HTTP 缓存。下载式预取可有一次提示请求和一次实际模块请求，
  // 但不能请求其他笔记；真实缓存复用在 navigation-perf.spec.js 中另行验证。
  expect(notes.every(id => id === 'math')).toBe(true)
  expect(notes.length).toBeGreaterThanOrEqual(1)
  expect(notes.length).toBeLessThanOrEqual(2)
  const short = page.locator('.vp-doc p > .kb-short').first()
  await expect(short).toHaveCSS('white-space', 'nowrap')
  const equation = page.locator('.kb-equation').first()
  await equation.scrollIntoViewIfNeeded()
  await expect(equation).toHaveCSS('overflow-x', 'auto')
  await expect(equation.locator('.katex-mathml')).toBeAttached()
  await expect(equation.locator('.katex-html')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('宽表独立滚动，含绝对值的公式保留在正确列', async ({page, isMobile}) => {
  await page.goto('/notes/datastructure.html#'+encodeURIComponent('_4-2-串的模式匹配-★★★'))
  const wide = page.locator('.kb-table:has(th:nth-child(10))').first()
  await wide.scrollIntoViewIfNeeded()
  await expect(wide).toHaveCSS('overflow-x', 'auto')
  if (isMobile) {
    await expect.poll(() => wide.evaluate(el => {
      el.scrollLeft = 40
      return el.scrollLeft
    })).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.goto('/notes/mltheory.html#a-11-推导索引')
  const row = page.locator('.vp-doc tr').filter({hasText:'Hoeffding + 有限'})
  await expect(row.locator('td')).toHaveCount(4)
  await expect(row.locator('td').last().locator('.katex')).toHaveCount(1)
})

test('易混概念在手机上合并标题，打印恢复各列', async ({page, isMobile}) => {
  await page.goto('/notes/micro.html#'+encodeURIComponent('易混概念对照'))
  const pair = page.locator('.vp-doc tr:has([data-column="概念 A"])').first()
  await pair.scrollIntoViewIfNeeded()
  const left = pair.locator('[data-column="概念 A"]')
  const right = pair.locator('[data-column="概念 B"]')
  await expect(left).toHaveText('需求量的变动')
  await expect(right).toHaveText('需求的变动')
  await expect(left).toHaveCSS('display', isMobile ? 'inline' : 'table-cell')
  await page.emulateMedia({ media:'print' })
  await expect(left).toHaveCSS('display', 'table-cell')
  await expect(right).toHaveCSS('display', 'table-cell')
})

test('笔记首屏、章节目录、续读与按章练习', async ({page}) => {
  await page.goto('/notes/math.html')
  await expect(page.locator('.kb-focus-btn')).toBeVisible()
  const first = page.locator('.vp-doc h2').nth(1)
  await expect(first).toBeInViewport()
  await expect(page.locator('.VPDocAsideOutline')).toHaveCount(0)
  await expect(first).not.toContainText('★')
  const index = page.locator('details.kb-index')
  await index.locator('summary').click()
  await expect(index.locator('table').first()).toBeVisible()
  await index.locator('tbody a').nth(1).click()
  await expect(page).toHaveURL(/math\.html#.+/)
  await expect(page.locator('.vp-doc h2').nth(2)).toBeInViewport()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kb-reading-history-v1'))?.[0]?.title)).toContain('导数与微分')
  await page.goto('/notes/math.html')
  await page.locator('.kb-resume').click()
  await expect(page.locator('.vp-doc h2').nth(2)).toBeInViewport()
  await page.locator('.kb-end').first().getByText('练习本章').click()
  await expect(page.locator('.quiz-tip')).toContainText('第 1 章')
  await expect(page.locator('.quiz-topic').first()).toHaveText(/^第\s*1\s*章.*/)
  await page.getByText('查看全科').click()
  await expect(page.locator('.quiz-tip')).not.toContainText('第 1 章')
  await page.goto('/notes/accounting.html')
  await page.locator('.kb-end').nth(1).getByText('练习本章').click()
  await expect(page.locator('#cpa-chapter')).toHaveValue('2')
})

test('深色模式打印例题编号仍为深字透明底', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'})
  await page.goto('/notes/interest.html')
  await page.waitForSelector('.kb-export-btn')
  await page.emulateMedia({media:'print'})
  const number = page.locator('.vp-doc .kb-q > p:first-child > strong:first-child').first()
  await expect(number).toHaveCSS('color', 'rgb(17, 17, 17)')
  await expect(number).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('深色笔记导出使用浅色纸面，关闭后恢复原折叠状态', async ({page}) => {
  await page.emulateMedia({colorScheme:'dark'})
  await page.goto('/notes/python.html')
  await page.waitForSelector('.kb-export-btn')
  const title = await page.title()
  const answers = page.locator('.kb-reveal')
  await answers.first().evaluate(el => {el.open = true})
  await page.evaluate(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')) })
  await page.locator('.kb-export-btn').click()
  await expect(page.locator('.kb-index[open]')).toHaveCount(1)
  await expect(page.locator('.kb-reveal:not([open])')).toHaveCount(0)
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.kb-doc-actions')).toBeHidden()
  await expect(page.locator('.vp-doc')).toHaveCSS('color','rgb(29, 29, 31)')
  await expect(page.locator('.vp-doc :not(pre) > code').first()).toHaveCSS('color','rgb(25, 79, 138)')
  const file = await page.pdf({preferCSSPageSize:true,printBackground:true})
  expect(file.subarray(0,5).toString()).toBe('%PDF-')
  await page.emulateMedia({media:'screen'})
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page).toHaveTitle(title)
  await expect(page.locator('.kb-index[open]')).toHaveCount(0)
  await expect(page.locator('.kb-reveal[open]')).toHaveCount(1)
  await expect(answers.first()).toHaveAttribute('open','')
  await expect(page.locator('.vp-doc [style*="--kb-print-size"]')).toHaveCount(0)
})

test('写作按题干显示真实时间与字数要求', async ({page}) => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/reading.json', import.meta.url), 'utf8')).writing
  const cases = ['wr4-41', 'wr6-35', 'wr4-58'].map(id => bank.find(item => item.id === id))
  await page.route('**/data/reading-writing.json', route => route.fulfill({ json: cases }))
  await page.goto('/reading.html')
  await page.getByText('写作练习', {exact:true}).click()
  const tip = page.locator('.rd-tip')
  const draft = page.locator('.rd-textarea')
  await expect(tip).toContainText('题目用时 30 分钟')
  await expect(draft).not.toHaveAttribute('placeholder', /\d/)
  await page.locator('.rd-nav button').last().click()
  await expect(tip).toContainText('字数要求 120–150 词')
  await expect(tip).not.toContainText('分钟')
  await expect(draft).toHaveAttribute('placeholder', /120–150 词/)
  await page.locator('.rd-nav button').last().click()
  await expect(tip).not.toContainText('分钟')
  await expect(tip).not.toContainText('字数要求')
  await expect(draft).not.toHaveAttribute('placeholder', /\d/)
})

test('写作草稿按题保存，切换和刷新可恢复', async ({page}) => {
  await page.goto('/reading.html')
  await page.getByText('写作练习', {exact:true}).click()
  const draft = page.locator('.rd-textarea')
  await draft.fill('My first draft')
  await page.locator('.rd-nav button').last().click()
  await expect(draft).toHaveValue('')
  await draft.fill('My second draft')
  await page.reload()
  await expect(draft).toHaveValue('My second draft')
  await page.locator('.rd-nav button').nth(1).click()
  await expect(draft).toHaveValue('My first draft')
})

test('直达长笔记末段时，延迟排版后标题仍位于视口内', async ({page}) => {
  const id = '_13-7-java-8-→-25-常用新特性速览-★★'
  await page.goto('/notes/java.html#' + encodeURIComponent(id))
  await page.locator('.kb-mark').first().waitFor({ state:'attached' })
  await page.evaluate(() => document.fonts.ready.then(() => true))
  const target = page.locator('h3:target')
  await expect(target).toHaveAttribute('id', id)
  await expect.poll(() => target.evaluate(el => Math.abs(el.getBoundingClientRect().top - (innerWidth >= 960 ? 90 : 68)))).toBeLessThan(4)
})

test('长笔记按小节延后排版，标题、公式和打印不丢失', async ({page}) => {
  await page.goto('/notes/math.html')
  await page.locator('.kb-mark').first().waitFor({state:'attached'})
  // 冷启动应只保留首章正文；直接打开后半部分的原锚点仍要还原该节实际内容。
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  const id = '_10-3-重积分换序的通用算法'
  await page.goto('/')
  await page.goto('/notes/math.html#' + encodeURIComponent(id))
  await expect(page.locator('h3:target')).toBeInViewport()
  const section = page.locator('h3:target + .kb-section-body')
  await expect(section).toBeAttached()
  await expect(section).toHaveCSS('content-visibility','auto')
  await expect(page.locator('.kb-section-body :is(h2,h3)')).toHaveCount(0)
  const formula = section.locator('.katex').first()
  await formula.scrollIntoViewIfNeeded()
  await expect(formula.locator('.katex-html')).toBeVisible()
  // 打印完整展开；包装盒不干扰原文分页。
  await page.emulateMedia({media:'print'})
  await expect(section).toHaveCSS('display','contents')
  await expect(section).not.toHaveCSS('content-visibility','auto')
  await expect(formula).toBeVisible()
  await page.emulateMedia({media:'screen'})
  await page.evaluate(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')) })
  // 邻章在后台载入时可能改变按钮序号，按目标章节的固定 ID 点击而非重复求 nth。
  const chapter = '第-10-章-重积分-★★★'
  const button = page.locator('[data-print-chapter=' + JSON.stringify(chapter) + ']')
  await button.evaluate(el => el.click())
  await page.waitForSelector('.kb-print-omit', {state:'attached'})
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.vp-doc h2:visible')).toHaveCount(1)
  await expect(page.locator('.vp-doc h2:visible')).toHaveAttribute('id',chapter)
  await expect(page.locator('.kb-section-body .katex:visible').first()).toBeVisible()
  await page.emulateMedia({media:'screen'})
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('.kb-print-omit')).toHaveCount(0)
})

test('练习公式与例题回查不覆盖同课续读位置', async ({page}) => {
  const key = 'quiz-v1:v3:' + JSON.stringify(['Interest',null,5,'all','practice'])
  const saved = { ids:['int038','int057','int140','int164','int047'], answers:{0:1,1:1}, confirmed:[0,1], submitted:false }
  const history = [{path:'notes/interest.md',id:'第7章-利率风险管理',title:'第 7 章',offset:105}]
  await page.addInitScript(({key,saved,history})=>{
    if (location.pathname !== '/quiz.html') return
    sessionStorage.setItem(key,JSON.stringify(saved))
    localStorage.setItem('kb-reading-history-v1',JSON.stringify(history))
  },{key,saved,history})
  await page.goto('/quiz.html?subject=Interest')
  const result = page.locator('.quiz-result').first()
  await expect(result).toHaveClass(/bad/)
  await expect(result.locator('.katex').first()).toBeVisible()
  await expect(page.locator('.quiz-result').nth(1)).toContainText('200000 ÷ 5000 = 40')
  expect(await result.evaluate(el => getComputedStyle(el).color !== getComputedStyle(el.querySelector('strong')).color)).toBe(true)
  const opened = page.waitForEvent('popup')
  await page.locator('.question-note').first().click()
  const note = await opened
  const example = note.locator('#ex-interest-9')
  await expect(example).toBeInViewport()
  await example.locator('summary').click()
  await expect(example.locator('.kb-sol')).toBeVisible()
  await note.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await note.close()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('kb-reading-history-v1')))).toEqual(history)
  await expect(result).toBeVisible()
})

test('答题后打开笔记定位到标题，原页保留答案', async ({page}) => {
  await page.goto('/quiz.html')
  await page.locator('.quiz-bar select').nth(2).selectOption('choice')
  const card = page.locator('.quiz-card').first()
  const answer = card.locator('input[type=radio]').first()
  await answer.check()
  const link = card.locator('.question-note').first()
  const target = new URL(await link.getAttribute('href'), page.url())
  const opened = page.waitForEvent('popup')
  await link.click()
  const note = await opened
  await expect(note).toHaveURL(target.href)
  await expect(note.locator('[id="' + decodeURIComponent(target.hash.slice(1)) + '"]')).toBeInViewport()
  await note.close()
  await expect(answer).toBeChecked()
  await expect(card.locator('.quiz-result')).toBeVisible()
})

test('同一标签页恢复两类练习的题目和答案', async ({page}) => {
  await page.goto('/quiz.html')
  const filters = page.locator('.quiz-bar select')
  await filters.nth(2).selectOption('choice')
  const answer = page.locator('.quiz-card input[type=radio]').first()
  await answer.check()
  await filters.first().selectOption('Math')
  await filters.first().selectOption('all')
  await expect(answer).toBeChecked()
  await page.reload()
  await expect(answer).toBeChecked()
  await expect(page.locator('.quiz-result').first()).toBeVisible()
  await page.goto('/cpa-practice.html')
  const subject = page.locator('#cpa-subject')
  await subject.selectOption('Accounting')
  const choice = page.locator('.options input').first()
  await choice.check()
  await page.getByRole('button',{name:'下一题', exact:true}).click()
  const stem = await page.locator('.stem').innerText()
  await subject.selectOption('Audit')
  await subject.selectOption('Accounting')
  await expect(page.locator('.stem')).toHaveText(stem)
  await page.reload()
  await expect(page.locator('.stem')).toHaveText(stem)
  await page.getByRole('button',{name:'上一题',exact:true}).click()
  await expect(choice).toBeChecked()
})

test('普通练习坏筛选、损坏题组及首页最近记录可自修复', async ({page}) => {
  const key = 'quiz-v1:v3:' + JSON.stringify(['Math',null,5,'all','practice'])
  const otherKey = 'quiz-v1:v3:' + JSON.stringify(['OS',null,5,'all','practice'])
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json',import.meta.url),'utf8'))
  const other = JSON.stringify({ids:bank.filter(q=>q.note==='OS').slice(0,5).map(q=>q.id),answers:{0:1},confirmed:[0],submitted:false})
  const favorite = JSON.stringify({favorites:['acc001']})
  await page.addInitScript(({key,otherKey,other,favorite}) => {
    if (sessionStorage.getItem('quiz-repair-seeded')) return
    sessionStorage.setItem('quiz-repair-seeded','1')
    sessionStorage.setItem('quiz-v1:filters?subject=Math',JSON.stringify(['Math',{},99,'invalid','bad']))
    sessionStorage.setItem(key,JSON.stringify({ids:null,answers:{}}))
    sessionStorage.setItem(otherKey,other)
    sessionStorage.setItem('quiz-v1:recent',JSON.stringify({name:{},title:'坏记录',time:1,search:''}))
    localStorage.setItem('kb_cpa_practice_v1',favorite)
  },{key,otherKey,other,favorite})
  await page.goto('/')
  await expect(page.locator('.study-head')).toBeVisible()
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('quiz-v1:recent'))).toBeNull()
  await page.goto('/quiz.html?subject=Math')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  const selects=page.locator('.quiz-bar select')
  await expect(selects.nth(0)).toHaveValue('Math')
  await expect(selects.nth(1)).toHaveValue('practice')
  await expect(selects.nth(2)).toHaveValue('all')
  await expect(selects.nth(3)).toHaveValue('5')
  await expect(page.getByText('本地存储不可用，刷新后进度会丢失。')).toHaveCount(0)
  const readGroup = () => page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key)
  await expect.poll(async()=>new Set((await readGroup()).ids).size).toBe(5)
  // 破损 JSON 与正常 JSON 的错误结构同样可自修复，且不误报成网络或存储故障。
  await page.evaluate(key=>sessionStorage.setItem(key,'{'),key)
  await page.reload()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  await expect(page.getByText('加载失败，请检查网络后')).toHaveCount(0)
  await expect(page.getByText('本地存储不可用，刷新后进度会丢失。')).toHaveCount(0)
  await expect.poll(async()=>new Set((await readGroup()).ids).size).toBe(5)
  expect(await page.evaluate(({otherKey})=>[sessionStorage.getItem(otherKey),localStorage.getItem('kb_cpa_practice_v1')],{otherKey})).toEqual([other,favorite])
})

test('普通练习仅恢复合法作答，坏的已确认和交卷状态可继续答题', async ({page}) => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json',import.meta.url),'utf8'))
  const rows = ['choice','multi','fill','essay','judge'].map(type=>bank.find(q=>q.note==='Math'&&q.type===type))
  const ids = rows.map(q=>q.id)
  const practiceKey='quiz-v1:v3:'+JSON.stringify(['Math',null,5,'all','practice'])
  const examKey='quiz-v1:v3:'+JSON.stringify(['Math',null,5,'all','exam'])
  const practice={ids,answers:{0:rows[0].answer,1:[0,99],2:42,3:'独立推导',4:'1'},confirmed:[0,1,2,4,'3',99],submitted:true}
  const exam={ids,answers:{0:rows[0].answer,1:rows[1].answer,2:42,3:'独立推导',4:rows[4].answer},confirmed:[0,1,2,3,4],submitted:true}
  await page.addInitScript(({practiceKey,examKey,practice,exam}) => {
    if(sessionStorage.getItem('quiz-partial-seeded'))return
    sessionStorage.setItem('quiz-partial-seeded','1')
    sessionStorage.setItem(practiceKey,JSON.stringify(practice))
    sessionStorage.setItem(examKey,JSON.stringify(exam))
  },{practiceKey,examKey,practice,exam})
  await page.goto('/quiz.html?subject=Math')
  const cards=page.locator('.quiz-card')
  await expect(cards).toHaveCount(5)
  await expect(cards.nth(0).locator('input').nth(rows[0].answer)).toBeChecked()
  await expect(cards.nth(0).locator('.quiz-result')).toBeVisible()
  await expect(cards.nth(1).locator('input:checked')).toHaveCount(0)
  await expect(cards.nth(2).locator('.quiz-fill')).toHaveValue('')
  await expect(cards.nth(3).locator('textarea')).toHaveValue('独立推导')
  await expect(cards.nth(3).locator('textarea')).toBeEnabled()
  await expect(cards.nth(4).locator('input:checked')).toHaveCount(0)
  await expect(page.locator('.quiz-result')).toHaveCount(1)
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),practiceKey)).toEqual({
    ids,answers:{0:rows[0].answer,3:'独立推导'},confirmed:[0],submitted:false
  })
  await page.locator('.quiz-bar select').nth(1).selectOption('exam')
  await expect(cards.nth(0).locator('input').nth(rows[0].answer)).toBeChecked()
  await expect(page.locator('.quiz-result')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'交卷',exact:true})).toBeDisabled()
  await page.reload()
  await expect(page.locator('.quiz-bar select').nth(1)).toHaveValue('exam')
  await expect(cards.nth(2).locator('.quiz-fill')).toHaveValue('')
  await expect(cards.nth(3).locator('textarea')).toHaveValue('独立推导')
  await expect(page.getByRole('button',{name:'交卷',exact:true})).toBeDisabled()
  const fill=Array.isArray(rows[2].answer)?rows[2].answer[0]:rows[2].answer
  await cards.nth(2).locator('.quiz-fill').fill(fill)
  await page.getByRole('button',{name:'交卷',exact:true}).click()
  await page.getByRole('button',{name:'确认交卷？',exact:true}).click()
  await expect(page.locator('.quiz-result')).toHaveCount(5)
  await expect(page.locator('.quiz-score strong')).toHaveText('4 / 4')
})

test('听力按段加载，恢复位置并保持暂停', async ({page}) => {
  const files = []
  page.on('request', req => {
    if (req.url().includes('/data/listening')) files.push(new URL(req.url()).pathname)
  })
  await page.goto('/listening.html')
  const track = page.locator('.listen .track').first()
  await expect(page.locator('.listen .time').first()).not.toContainText('/ 0:00')
  await track.press('ArrowRight')
  await expect(page.locator('.listen .time').first()).toContainText('0:05 /')
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('listen:time:') && localStorage[k] === '5'))).toBe(true)
  expect(files).toEqual(['/data/listening-index.json','/data/listening-0-0.json'])
  await page.getByLabel('选择听力分组').selectOption('1')
  await page.getByLabel('选择听力分组').selectOption('0')
  await expect(page.locator('.listen .time').first()).toContainText('0:05 /')
  await expect(page.locator('.listen button[aria-label="播放"]').first()).toBeVisible()
})

test('笔记行内文字、引用和表头与正文保持一致', async ({page}) => {
  await page.goto('/notes/python.html')
  await expect(page.locator('.kb-export-btn')).toBeVisible()
  const article = page.locator('.vp-doc')
  const text = await article.evaluate(el => getComputedStyle(el).color)
  for (const selector of ['blockquote p','th','.kb-lead','.custom-block']) {
    await expect(article.locator(selector).first()).toHaveCSS('color', text)
  }
  const mismatch = await article.locator(':not(pre) > code').evaluateAll(nodes => nodes.filter(node => {
    const code = getComputedStyle(node)
    const parent = getComputedStyle(node.parentElement)
    return code.fontSize !== parent.fontSize || code.fontFamily !== parent.fontFamily || code.color !== parent.color
  }).map(node => node.textContent))
  expect(mismatch).toEqual([])
  const block = article.locator('.language-python pre').first()
  await block.scrollIntoViewIfNeeded()
  await expect(block.locator('code')).toHaveCSS('white-space', 'pre-wrap')
  await expect.poll(() => block.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(2)
  const mono = await article.locator('pre code').first().evaluate(el => getComputedStyle(el).fontFamily)
  expect(mono).toMatch(/mono/i)
})

test('计量经济学正文行标题与同一行背景一致，保留列标题和打印样式', async ({page}) => {
  await page.goto('/notes/econometrics.html')
  const rowHeader = page.locator('.vp-doc tbody th[scope=row]').filter({hasText:/^面板数据$/}).first()
  const table = rowHeader.locator('xpath=ancestor::table')
  const bodyCell = rowHeader.locator('xpath=following-sibling::td[1]')
  const columnHeader = table.locator('thead th').first()
  for (const dark of [false, true]) {
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark)
    const bodyBackground = await bodyCell.evaluate(el => getComputedStyle(el).backgroundColor)
    await expect(rowHeader).toHaveCSS('background-color', bodyBackground)
    await expect(columnHeader).not.toHaveCSS('background-color', bodyBackground)
    await expect(rowHeader).toHaveAttribute('scope', 'row')
  }
  await page.emulateMedia({media:'print'})
  await expect(rowHeader).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(columnHeader).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('移动端底栏单一胶囊跟随路由滑动，支持返回和减少动态效果', async ({page, isMobile}) => {
  test.skip(!isMobile, '底栏仅在手机宽度显示')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  const dock = page.locator('.kb-dock')
  const marker = dock.locator('.kb-dock-marker')
  await expect(marker).toBeVisible()
  await expect(dock.locator('a')).toHaveCount(5)
  const aligned = () => dock.evaluate(el => {
    const indicator = el.querySelector('.kb-dock-marker').getBoundingClientRect()
    const active = el.querySelector('a[aria-current=page]')?.getBoundingClientRect()
    return !!active && Math.abs(indicator.left - active.left) < 1 && Math.abs(indicator.width - active.width) < 1
  })
  await expect.poll(aligned).toBe(true)
  await expect(marker).toHaveCSS('transition-property', 'transform')
  await page.evaluate(() => {
    window.dockMotionObserved = false
    document.querySelector('.kb-dock-marker').addEventListener('transitionrun', event => {
      if (event.propertyName === 'transform') window.dockMotionObserved = true
    })
  })
  await dock.getByRole('link',{name:'CPA',exact:true}).click()
  await expect(dock.locator('a[aria-current=page]')).toHaveText('CPA')
  await expect.poll(() => page.evaluate(() => window.dockMotionObserved)).toBe(true)
  await expect.poll(aligned).toBe(true)
  await dock.getByRole('link',{name:'笔记',exact:true}).click()
  await expect(dock.locator('a[aria-current=page]')).toHaveText('笔记')
  await expect.poll(aligned).toBe(true)
  await page.goBack()
  await expect(dock.locator('a[aria-current=page]')).toHaveText('CPA')
  await expect.poll(aligned).toBe(true)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect.poll(() => marker.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThanOrEqual(.001)
  await dock.getByRole('link',{name:'英语',exact:true}).click()
  await expect(dock.locator('a[aria-current=page]')).toHaveText('英语')
  await expect.poll(aligned).toBe(true)
  await expect.poll(() => dock.locator('.kb-dock-capsule').evaluate(el => el.getAnimations().length)).toBe(0)
  await page.goto('/listening.html')
  await expect(dock.locator('a[aria-current=page]')).toHaveText('英语')
  await expect.poll(aligned).toBe(true)
})

test('按章打印只包含所选章，退出后恢复全文', async ({page}) => {
  await page.goto('/notes/python.html')
  await page.waitForSelector('.kb-export-btn')
  await page.evaluate(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')) })
  const print = page.locator('[data-print-chapter]').nth(1)
  const id = await print.getAttribute('data-print-chapter')
  await print.evaluate(el => el.click())
  await page.waitForSelector('.kb-print-omit', {state:'attached'})
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.vp-doc h2:visible')).toHaveCount(1)
  await expect(page.locator('.vp-doc h2:visible')).toHaveAttribute('id',id)
  await expect(page.locator('.kb-end:visible')).toHaveCount(0)
  await page.emulateMedia({media:'screen'})
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('.kb-print-omit')).toHaveCount(0)
})

test('点击听力原文定位并切换单句循环', async ({page}) => {
  await page.goto('/listening.html')
  const first = page.locator('.listen-card').first()
  await first.getByText('显示听力原文').click()
  await first.locator('.en .sentence').nth(1).click()
  await expect(first.locator('.time')).not.toContainText('0:00 /')
  await first.getByText('单句循环').click()
  await expect(first.getByText('停止循环')).toBeVisible()
  await first.getByText('停止循环').click()
  await first.getByLabel('暂停').click()
  await expect(first.getByLabel('播放',{exact:true})).toBeVisible()
})

test('用初学者的提问搜索对应知识点', async ({page}) => {
  await page.goto('/search.html')
  for (const [term, target] of [
    ['怎么求导','math.html#_2-2-'],
    ['钱的时间价值','finmgr.html#_3-2-'],
    ['为什么要折旧','accounting.html#_3-2-'],
    ['Python 去重','python.html#_3-4-'],
    ['三次握手','network.html#_5-9-'],
    ['导数不存在','math.html#_2-1-'],
    ['导数为零为什么不一定有极值','math.html#_3-2-'],
    ['两个事务互相等待','os.html#_4-4-'],
    ['Python 删除空值','python.html#_6-2-']
  ]) {
    await page.locator('.VPLocalSearchBox .search-input').fill(term)
    await expect(page.locator('.VPLocalSearchBox .result[href*="' + target + '"]').first()).toBeVisible()
  }
})

test('长录音无分段响应时连续点句、暂停跳转和原文跟随', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    window.players = []
    window.Audio = class extends Audio {
      constructor() { super(); window.players.push(this) }
    }
  })
  const requests = []
  await page.route('**/listening/**/*.m4a', async route => {
    requests.push(route.request().url())
    const response = await route.fetch()
    await new Promise(resolve => setTimeout(resolve, 250))
    await route.fulfill({ response, status: 200, headers: { 'accept-ranges': 'none' } })
  })
  await page.goto('/listening.html')
  await page.getByRole('button', { name: '综合训练' }).click()
  await expect(page.locator('.listen-total')).toContainText('225 篇')
  await page.locator('.listen-head').filter({ hasText: '整套播放' }).first().click()
  await page.getByText('显示听力原文').click()
  const box = page.locator('.en.listen-scroll')
  await expect(box).toHaveCSS('max-height', isMobile ? '220px' : '260px')
  expect(requests).toHaveLength(0)
  const target = box.locator('button').filter({ hasText: 'For example, Bill Gates' })
  await box.locator('button').nth(1).evaluate(el => el.click())
  await target.evaluate(el => el.click())
  const at = () => page.evaluate(() => window.players.find(a => !a.paused)?.currentTime)
  await expect.poll(at).toBeGreaterThanOrEqual(1004.5)
  expect(await at()).toBeLessThan(1008)
  await expect(target).toHaveClass(/sentence-active/)
  await expect.poll(() => target.evaluate(el => {
    const box = el.parentElement.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return r.top >= box.top && r.top < box.bottom
  })).toBe(true)
  await page.getByLabel('暂停').click()
  await box.locator('button').first().evaluate(el => el.click())
  await expect.poll(at).toBeGreaterThanOrEqual(56)
  expect(await at()).toBeLessThan(60)
  expect(requests).toHaveLength(1)
})

test('旧整套进度对应到分篇，切换时停止播放', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('listen:time:c5-01', '1004'))
  await page.goto('/listening.html')
  await page.getByRole('button', { name: '综合训练' }).click()
  const selected = page.locator('.listen-card.expanded')
  await expect(selected.locator('.listen-title')).toContainText('讲座一')
  await expect(selected.locator('.time')).not.toContainText('0:00 /')
  await selected.getByText('显示题目').click()
  await expect(selected.locator('.q-body')).toHaveText(/^16\.[\s\S]+19\./)
  await selected.getByText('显示听力原文').click()
  await selected.locator('.en .sentence').nth(2).click()
  await expect(selected.getByLabel('暂停')).toBeVisible()
  await page.locator('.listen-head').first().click()
  await expect(selected.getByLabel('播放', { exact: true })).toBeVisible()
  await expect(page.locator('.listen-player')).toHaveCount(1)
})

test('原文随播放换句居中，手动翻看后点句恢复跟随', async ({ page }) => {
  await page.addInitScript(() => {
    window.Audio = class extends Audio {
      constructor() {
        super()
        this.addEventListener('play', () => { window.currentAudio = this })
      }
    }
  })
  await page.goto('/listening.html')
  await page.getByText('显示听力原文').click()
  const box = page.locator('.en.listen-scroll')
  const lines = box.locator('button')
  await lines.first().click()
  await expect(page.getByLabel('暂停')).toBeVisible()
  const data = await (await page.request.get('/data/listening-0-0.json')).json()
  const advance = n => page.evaluate(t => { window.currentAudio.currentTime = t }, data[0].segs[n].t0 + 0.1)
  await advance(6)
  await expect(lines.nth(6)).toHaveClass(/sentence-active/)
  await expect.poll(() => box.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  await box.evaluate(el => {
    el.dispatchEvent(new WheelEvent('wheel'))
    el.scrollTo({ top: 0, behavior: 'instant' })
  })
  await advance(8)
  await expect(lines.nth(8)).toHaveClass(/sentence-active/)
  expect(await box.evaluate(el => el.scrollTop)).toBe(0)
  await lines.nth(6).evaluate(el => el.click())
  await expect.poll(() => box.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
})

test('综合训练一次一套，译文对齐、倍速和原文状态可恢复', async ({page}) => {
  await page.goto('/listening.html')
  await page.getByRole('button',{name:'综合训练'}).click()
  await expect(page.locator('.listen-card')).toHaveCount(8)
  await page.getByText('显示听力原文').click()
  await page.getByText('显示中文翻译').click()
  await expect(page.locator('.en .sentence').first()).toContainText('Mr. Rogers?')
  await expect(page.locator('.zh .sentence-active')).toContainText('罗杰斯先生')
  await page.getByLabel('播放速度').selectOption('0.9')
  await page.getByText('下一句',{exact:true}).click()
  await expect(page.locator('.zh .sentence-active')).toContainText('管理是')
  await page.getByLabel('暂停').click()
  await page.reload()
  await expect(page.getByLabel('播放速度')).toHaveValue('0.9')
  await expect(page.locator('.en')).toBeVisible()
  await expect(page.locator('.zh .sentence-active')).toContainText('管理是')
})

test('听写按需加载，刷新后仍在听写', async ({page}) => {
  const files = []
  page.on('request',req=>files.push(new URL(req.url()).pathname))
  await page.goto('/reading.html')
  await page.getByText('听写训练',{exact:true}).click()
  await expect(page.locator('.dict-card')).toHaveCount(10)
  await page.reload()
  await expect(page.locator('.dict-card')).toHaveCount(10)
  expect(files.filter(f=>f.endsWith('.m4a') || f.endsWith('/reading.json'))).toEqual([])
})

test('普通课程可直接选章节，只展示有题的题型', async ({page})=>{
  await page.goto('/quiz.html?subject=Math')
  await expect(page.locator('.quiz-bar select').nth(2).locator('option[value="program"]')).toHaveCount(0)
  await page.locator('.quiz-bar select').last().selectOption('2')
  await expect(page.locator('.quiz-tip')).toContainText('第 2 章')
  await page.locator('.quiz-bar select').first().selectOption('Matlab')
  await page.locator('.quiz-bar select').last().selectOption('9')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
})

test('按章与完整阅读双向保留段落及已展开的解析', async ({page})=>{
  test.setTimeout(90000)
  await page.goto('/notes/interest.html#ex-interest-9')
  const example = page.locator('#ex-interest-9')
  await expect(example).toBeInViewport()
  const answer = example.locator('details')
  await answer.locator('summary').click()
  await answer.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-45,behavior:'instant'}))
  const pos = () => page.evaluate(()=>JSON.parse(localStorage.getItem('kb-reading-history-v1'))?.[0])
  await expect.poll(async()=> (await pos())?.expanded?.length).toBeGreaterThan(0)
  for (const name of ['完整阅读（全书查找）','返回按章模式']) {
    await page.getByRole('link',{name}).click()
    if (name === '返回按章模式') await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
    else await expect(page.locator('.kb-chapter-mode').getByText('完整阅读',{exact:true})).toBeVisible({timeout:45000})
    await expect(answer).toHaveAttribute('open','')
    await expect.poll(async()=>Math.abs(await answer.evaluate(el=>el.getBoundingClientRect().top)-45)).toBeLessThan(8)
  }
})

test('从首页恢复同一小节内的段落和展开的解析', async ({page})=>{
  await page.goto('/notes/math.html')
  await page.locator('.kb-mark').first().waitFor({state:'attached'})
  const answer = page.locator('.kb-reveal').first()
  await answer.evaluate(el=>{el.open=true;el.scrollIntoView({block:'center',behavior:'instant'})})
  await page.waitForTimeout(550)
  await answer.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-45,behavior:'instant'}))
  const last = () => page.evaluate(()=>JSON.parse(localStorage.getItem('kb-reading-history-v1'))?.[0])
  await expect.poll(async()=> (await last())?.expanded?.length).toBeGreaterThan(0)
  await page.waitForTimeout(450)
  const before = await last()
  await page.goto('/')
  await page.locator('.study-personal a[href="/notes/math.html"]').click()
  await expect(answer).toHaveAttribute('open','')
  await expect.poll(async()=>Math.abs(await answer.evaluate(el=>el.getBoundingClientRect().top)-45)).toBeLessThan(6)
  expect((await last()).id).toBe(before.id)
})

test('单句临时查看随播放位置清空，合译不提前展示', async ({ page }) => {
  await page.goto('/listening.html')
  const rows = await (await page.request.get('/data/listening-0-0.json')).json()
  const lines = rows[0].segs.filter(s => !s.heading)
  const peek = page.locator('.listen-peek')
  const show = page.getByText('查看当前句', { exact:true })
  const translate = page.getByText('查看译文', { exact:true })
  await show.click()
  await expect(peek).toHaveText(lines[0].text)
  await translate.click()
  await expect(peek).toContainText(lines[0].translation)
  await page.getByText('下一句', { exact:true }).click()
  await expect(peek).toHaveCount(0)
  await show.click()
  await expect(peek).toHaveText(lines[1].text)
  await page.getByText('显示听力原文').click()
  await expect(peek).toHaveCount(0)
  const pair = lines.findIndex((s,i) => s.translation && s.group === lines[i+1]?.group)
  await page.locator('.en.listen-scroll button').nth(pair).click()
  await expect(page.locator('.en.listen-scroll button').nth(pair)).toHaveClass(/sentence-active/)
  await page.getByText('隐藏听力原文').click()
  await show.click()
  await expect(peek).toContainText(lines[pair].text)
  await expect(translate).toHaveCount(0)
  await expect(peek).not.toContainText(lines[pair].translation)
  await page.getByText('下一句', { exact:true }).click()
  await expect(peek).toHaveCount(0)
  await show.click()
  await translate.click()
  await expect(peek).toContainText(lines[pair].translation)
  await page.reload()
  await expect(show).toBeVisible()
  await expect(peek).toHaveCount(0)
})

test('四幅难点图解深浅色与打印标签完整、线条不依赖颜色', async ({ page }) => {
  const fixtures = [['macro','is-lm'], ['macro','solow'], ['micro','indifference'], ['math','integration-order']]
  for (const [course,key] of fixtures) {
    await page.emulateMedia({media:'screen'})
    const anchor = course==='macro'
      ? (key==='is-lm'?'_4-3-一般均衡':'_7-4-索洛—斯旺模型-★-核心模型')
      : {math:'_10-3-重积分换序的通用算法', micro:'_3-2-序数效用论-无差异曲线与预算线'}[course]
    await page.goto('/notes/'+course+'.html'+(anchor?'#'+encodeURIComponent(anchor):''))
    const figure = page.locator('[data-study-diagram="'+key+'"]')
    await expect(figure.getByRole('img')).toBeVisible()
    await expect(figure.locator('figcaption')).not.toBeEmpty()
    await figure.scrollIntoViewIfNeeded()
    const inspect = () => figure.evaluate(f => {
      const svg=f.querySelector('svg'), view=svg.viewBox.baseVal, css=getComputedStyle(f)
      return {
        ink:css.color, breakInside:css.breakInside, width:f.getBoundingClientRect().width, available:f.parentElement.clientWidth,
        clipped:[...svg.querySelectorAll('text')].filter(t => {
          const b=t.getBBox()
          return b.x<-.1 || b.y<-.1 || b.x+b.width>view.width+.1 || b.y+b.height>view.height+.1
        }).map(t=>t.textContent),
        wrongInk:[...svg.querySelectorAll('text')].some(t=>getComputedStyle(t).fill!==css.color)
      }
    })
    for (const dark of [false,true]) {
      await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark),dark)
      const screen=await inspect()
      expect(screen.width,key).toBeLessThanOrEqual(screen.available+.1)
      expect(screen.clipped,key).toEqual([])
      expect(screen.wrongInk,key).toBe(false)
      const red=Number(screen.ink.match(/rgba?\((\d+)/)[1])
      if(dark) expect(red,key).toBeGreaterThan(130)
      else expect(red,key).toBeLessThan(130)
    }
    // 从深色模式直接打印。打印布局中父节点可为 display:contents，因此使用纸面图宽上限。
    await page.emulateMedia({media:'print'})
    const paper=await inspect()
    expect(paper.ink,key).toBe('rgb(17, 17, 17)')
    expect(paper.breakInside,key).toBe('avoid')
    expect(paper.width,key).toBeLessThanOrEqual(94*96/25.4+1)
    expect(paper.clipped,key).toEqual([])
    expect(paper.wrongInk,key).toBe(false)
  }
})

test('动态图按需加载，操作后打印仍保留原图', async ({ page }) => {
  const requests = []
  page.on('request', req => { if (req.url().includes('/demo.')) requests.push(req.url()) })
  await page.goto('/notes/math.html#_2-1-导数的定义与几何意义')
  const figure = page.locator('[data-demo="tangent"]')
  const toggle = figure.locator('.demo-toggle')
  await expect(figure.locator('.demo-paper svg')).toBeVisible()
  expect(requests).toHaveLength(0)
  await toggle.click()
  const slider = figure.getByRole('slider')
  await slider.press('Home')
  await expect(figure.locator('.demo-caption')).toContainText('2x = -6')
  expect(requests).toHaveLength(1)
  await page.emulateMedia({ media:'print' })
  await expect(figure.locator('.demo-paper svg')).toBeVisible()
  await expect(figure.locator('.demo-live')).toBeHidden()
  await expect(toggle).toBeHidden()
  await page.emulateMedia({ media:'screen' })
  await toggle.click()
  await expect(figure.locator('.demo-live')).toHaveCount(0)
})

test('CPA 来源与法规口径明确区分，核验详情在答题后展示', async ({ page }) => {
  await page.goto('/cpa-practice.html?subject=Tax')
  const question = page.locator('.cpa-practice .question')
  await expect(question.locator('.cpa-source-caption')).toContainText('题目来源未核实')
  await expect(question.locator('.cpa-source-caption')).toContainText('有定向核验记录')
  await expect(question.locator('.cpa-source-details')).toHaveCount(0)
  await question.locator('input[type=radio]').first().check()
  await question.getByRole('button', {name:'提交答案'}).click()
  await expect(question.locator('.cpa-source-details')).toContainText('2018年修正')
  await expect(question.locator('.cpa-source-details')).toContainText('核验日期：2026-12-31')
  await expect(question.getByRole('link',{name:'查看核验依据 ↗'})).toHaveAttribute('href','https://www.court.gov.cn/zixun/xiangqing/87342.html')
  await question.getByRole('button',{name:'下一题'}).click()
  await expect(question.locator('.cpa-source-caption')).toContainText('法规口径待核')
  await expect(question.locator('.cpa-source-details')).toHaveCount(0)
})

test('CPA 章节入口分批下载，失败可重试且切科不受旧请求干扰', async ({ page }) => {
  const paths = []
  page.on('request', r => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/data/questions-cpa')) paths.push(path)
  })
  await page.route('**/questions-cpa-index.json', route => route.abort(), { times: 1 })
  await page.route('**/questions-cpa-Accounting-b0.json', route => route.abort(), { times: 1 })
  await page.goto('/cpa-practice.html?subject=Accounting&chapter=2')
  await expect(page.locator('.cpa-practice [role=alert]')).toContainText('题库加载失败')
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.locator('.cpa-practice [role=alert]')).toContainText('当前科目题库加载失败')
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.locator('#cpa-subject')).toHaveValue('Accounting')
  await expect(page.locator('#cpa-chapter')).toHaveValue('2')
  await expect(page.locator('.stem')).toBeVisible()
  expect(paths).toEqual([
    '/data/questions-cpa-index.json',
    '/data/questions-cpa-index.json',
    '/data/questions-cpa-Accounting-b0.json',
    '/data/questions-cpa-Accounting-b0.json'
  ])

  // 切到 Audit 后先不返回网络响应，再切 Tax；旧请求不能覆盖当前题目。
  let release
  const gate = new Promise(resolve => { release = resolve })
  await page.route('**/questions-cpa-Audit-b0.json', async route => {
    await gate
    await route.continue()
  })
  const requested = page.waitForRequest('**/questions-cpa-Audit-b0.json')
  const subject = page.locator('#cpa-subject')
  await subject.selectOption('Audit')
  await requested
  await subject.selectOption('Tax')
  await expect(page.locator('.question .muted')).toContainText('税法')
  const taxStem = await page.locator('.stem').innerText()
  const auditResponse = page.waitForResponse('**/questions-cpa-Audit-b0.json')
  release()
  await auditResponse
  await expect(page.locator('.stem')).toHaveText(taxStem)
  await subject.selectOption('Audit')
  await expect(page.locator('.question .muted')).toContainText('审计')
  await subject.selectOption('Accounting')
  await expect(page.locator('.stem')).toBeVisible()
  expect(paths).toEqual([
    '/data/questions-cpa-index.json',
    '/data/questions-cpa-index.json',
    '/data/questions-cpa-Accounting-b0.json',
    '/data/questions-cpa-Accounting-b0.json',
    '/data/questions-cpa-Audit-b0.json',
    '/data/questions-cpa-Tax-b0.json'
  ])
})

test('CPA 省流模式下综合顺序、跨科收藏和随机只请求当前题所在批次', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}))
  const readBank = suffix => JSON.parse(readFileSync(new URL('../docs/public/data/questions-cpa' + suffix + '.json', import.meta.url), 'utf8'))
  const index = readBank('-index')
  const all = readBank('')
  expect(index.map(([id, note]) => [id, note])).toEqual(all.map(q => [q.id, q.note]))
  const partition = cpaBatches(index.map(([id,note,chapter]) => ({id,note,chapter})))
  for (const note of new Set(index.map(row => row[1]))) {
    expect(readBank('-' + note)).toEqual(all.filter(q => q.note === note))
    const expected = all.filter(q => q.note === note)
    const batches = Array.from({length:Math.ceil(expected.length / CPA_BATCH_SIZE)}, (_,i) => readBank('-' + note + '-b' + i))
    expect(batches.flat()).toEqual(expected)
    expect(batches.every(rows => rows.length <= CPA_BATCH_SIZE)).toBe(true)
  }
  const boundary = index.findIndex((row, i) => i > 0 && row[1] !== index[i - 1][1])
  const prev = index[boundary - 1]
  const next = index[boundary]
  await page.addInitScript(({ prev, next }) => {
    if (sessionStorage.getItem('cpa-test-seeded')) return
    sessionStorage.setItem('cpa-test-seeded', '1')
    sessionStorage.setItem('cpa-v1:order:all:all', JSON.stringify({id: prev[0], records: {}}))
    localStorage.setItem('kb_cpa_practice_v1', JSON.stringify({favorites: [prev[0], next[0]]}))
  }, { prev, next })
  const paths = []
  page.on('request', r => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/data/questions-cpa')) paths.push(path)
  })
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.question .meta')).toContainText('第 ' + boundary + ' / ' + index.length + ' 题')
  await expect(page.locator('.summary')).toContainText('当前 ' + index.length + ' 题')
  await expect(page.locator('.saved-filter')).toContainText('(2)')
  expect(paths).toEqual(['/data/questions-cpa-index.json', '/data/questions-cpa-' + partition.byId.get(prev[0]) + '.json'])
  await page.getByRole('button', { name: '下一题', exact: true }).click()
  await expect(page.locator('.question .meta')).toContainText('第 ' + (boundary + 1) + ' / ' + index.length + ' 题')
  expect(paths).toEqual(['/data/questions-cpa-index.json', '/data/questions-cpa-' + partition.byId.get(prev[0]) + '.json', '/data/questions-cpa-' + partition.byId.get(next[0]) + '.json'])
  const nextStem = await page.locator('.stem').innerText()
  await page.reload()
  await expect(page.locator('.stem')).toHaveText(nextStem)
  await page.locator('.saved-filter').click()
  await expect(page.locator('.question .meta')).toContainText('第 1 / 2 题')
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '下一题', exact: true }).click()
  await expect(page.locator('.stem')).toHaveText(nextStem)
  await page.getByText('随机一题', { exact: true }).click()
  await expect(page.locator('.question .meta')).toContainText('随机题')
  expect(paths).not.toContain('/data/questions-cpa.json')
})

test('CPA 本机旧收藏与取消标记刷新后保留，旧账号队列不动', async ({page}) => {
  const key='kb_cpa_favorite_ops_v2:'+ 'A'.repeat(43)+':tax001'
  await page.addInitScript(key=>{
    if (sessionStorage.getItem('local-fav-seeded')) return
    sessionStorage.setItem('local-fav-seeded','1')
    localStorage.setItem('kb_cpa_practice_v1',JSON.stringify({favorites:['acc001'],other:'keep'}))
    localStorage.setItem(key,JSON.stringify({action:'add',token:'old'}))
  },key)
  let apiCalls=0
  await page.route('**/api/cpa-favorites',route=>{apiCalls++;return route.fulfill({status:503})})
  await page.goto('/cpa-practice.html?subject=Accounting')
  await expect(page.locator('.saved-filter')).toContainText('(1)')
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','true')
  await page.locator('.favorite').click()
  await expect(page.locator('.saved-filter')).toContainText('(0)')
  await page.reload()
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','false')
  await page.locator('.favorite').click()
  await expect(page.locator('.saved-filter')).toContainText('(1)')
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)).toEqual({action:'add',token:'old'})
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('kb_cpa_practice_v1')))).toEqual({favorites:['acc001'],other:'keep'})
  expect(apiCalls).toBe(0)
})

test('CPA 本机收藏跨标签页共享，与站点账号事件无关', async ({page,context})=>{
  await page.goto('/cpa-practice.html?subject=Accounting')
  await page.locator('.favorite').click()
  await page.locator('.saved-filter').click()
  await expect(page.locator('.question .meta')).toContainText('第 1 / 1 题')
  await page.evaluate(()=>window.dispatchEvent(new Event('kb-auth-expired')))
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','true')
  const other=await context.newPage()
  await other.goto('/cpa-practice.html?subject=Tax')
  await expect(other.locator('.saved-filter')).toContainText('(1)')
  await other.locator('.favorite').click()
  await expect(page.locator('.saved-filter')).toContainText('(2)')
  await other.close()
  await page.reload()
  await expect(page.locator('.saved-filter')).toContainText('(2)')
})

test('CPA 旧答案索引迁移保留题目游标和未改题记录', async ({page}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('cpa-r2-seeded')) return
    sessionStorage.setItem('cpa-r2-seeded','1')
    sessionStorage.setItem('cpa-v1:order:all:all', JSON.stringify({
      id:'elq004',records:{elq004:{answer:1,submitted:true,correct:true},auq003:{answer:1,submitted:true,correct:true},tax001:{answer:0,submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.stem')).toContainText('完全民事行为能力人')
  await expect(page.getByRole('button',{name:'提交答案'})).toBeDisabled()
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved = await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:all:all')))
  expect(saved.id).toBe('elq004')
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['tax001'])
  await page.locator('.options label').filter({hasText:'以自己劳动收入为主要生活来源的正常辨认能力人'}).click()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})


test('CPA 财管改题后保留游标与未改题，重新提交净现值正确', async ({page}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('cpa-r3-seeded')) return
    sessionStorage.setItem('cpa-r3-seeded','1')
    sessionStorage.setItem('cpa-v1:order:FCM:5', JSON.stringify({
      revision:'20261231-r2', id:'fcm28',
      records:{fcm27:{answer:0,submitted:true,correct:true}, fcm28:{answer:3,submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=FCM&chapter=5')
  await expect(page.locator('.stem')).toContainText('两个互斥项目投资额不同')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved = await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:FCM:5')))
  expect(saved.id).toBe('fcm28')
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['fcm27'])
  await page.locator('.question input[type=radio]').nth(1).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 审计改题后仅清除旧判断并保留其他答案', async ({page}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('cpa-r4-seeded')) return
    sessionStorage.setItem('cpa-r4-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Audit:17', JSON.stringify({
      revision:'20270102-r3',id:'auq128',
      records:{auq128:{answer:1,submitted:true,correct:true},auq129:{answer:0,submitted:true,correct:true},fcm28:{answer:1,submitted:true,correct:true},auq003:{answer:0,submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Audit&chapter=17')
  await expect(page.locator('.stem')).toContainText('对不重要的组成部分仅实施集团层面分析程序')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved = await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:Audit:17')))
  expect(saved.id).toBe('auq128')
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['auq129','fcm28','auq003'])
  await page.locator('.question input[type=radio]').nth(0).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 来源与法规口径：战略汇率风险选项与判分一致', async ({page}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('cpa-strategy-seeded')) return
    sessionStorage.setItem('cpa-strategy-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Strategy:8', JSON.stringify({
      revision:'20270102-r4', id:'strq-mock-20261226-10', records:{}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Strategy&chapter=8')
  await expect(page.locator('.stem')).toContainText('某出口企业收取外币货款')
  await expect(page.locator('.options')).toContainText('汇率风险（市场风险）')
  await page.locator('.question input[type=radio]').nth(1).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.explanation')).toContainText('汇率变动属于市场风险')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 经济法改题后只清除本轮旧答案并保留其他记录', async ({page}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('cpa-r5-seeded')) return
    sessionStorage.setItem('cpa-r5-seeded','1')
    sessionStorage.setItem('cpa-v1:order:EconLaw:10', JSON.stringify({
      revision:'20270102-r4', id:'elq124',
      records:{elq124:{answer:2,submitted:true,correct:true},elq079:{answer:[0,1,2],submitted:true,correct:true},auq128:{answer:0,submitted:true,correct:true},elq123:{answer:[0,1,2],submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=EconLaw&chapter=10')
  await expect(page.locator('.stem')).toContainText('国家出资企业产权登记管理暂行办法')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved = await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:EconLaw:10')))
  expect(saved.id).toBe('elq124')
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['auq128','elq123'])
  await page.locator('.question input[type=radio]').nth(0).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.explanation')).toContainText('10个工作日')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 增值税新法改题后清除单选旧记录并重新多选判分', async ({page}) => {
  await page.addInitScript(() => {
    if(sessionStorage.getItem('cpa-r6-seeded')) return
    sessionStorage.setItem('cpa-r6-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Tax:2',JSON.stringify({
      revision:'20270102-r5',id:'tax039',
      records:{tax039:{answer:1,submitted:true,correct:true},tax038:{answer:0,submitted:true,correct:true},elq079:{answer:[0,1],submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Tax&chapter=2')
  await expect(page.locator('.stem')).toContainText('应分别核算不同税率')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:Tax:2')))
  expect(saved.id).toBe('tax039')
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['tax038','elq079'])
  await page.locator('.question input[type=checkbox]').nth(1).check()
  await page.locator('.question input[type=checkbox]').nth(3).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.explanation')).toContainText('第25号公告第9条')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 消费税2027新规题在章节内可答题并保留收藏', async ({page}) => {
  await page.addInitScript(() => {
    if(sessionStorage.getItem('cpa-consumption-seeded')) return
    sessionStorage.setItem('cpa-consumption-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Tax:3',JSON.stringify({
      revision:'20270102-r6',id:'tax-mock-20270102-02',records:{}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Tax&chapter=3')
  await expect(page.locator('.stem')).toContainText('2027年4月')
  await page.locator('.options label').filter({hasText:'13.8'}).click()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.explanation')).toContainText('92万元')
  await page.locator('.favorite').click()
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','true')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','true')
})

test('CPA 企业所得税修正答案后只迁移受影响记录', async ({page}) => {
  await page.addInitScript(() => {
    if(sessionStorage.getItem('cpa-cit-seeded')) return
    sessionStorage.setItem('cpa-cit-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Tax:4',JSON.stringify({
      revision:'20270102-r6',id:'tax257',
      records:{tax257:{answer:0,submitted:true,correct:true},tax240:{answer:2,submitted:true,correct:true},tax243:{answer:0,submitted:true,correct:true},tax039:{answer:[1,3],submitted:true,correct:true},tax256:{answer:2,submitted:true,correct:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Tax&chapter=4')
  await expect(page.locator('.stem')).toContainText('小型微利企业')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:Tax:4')))
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['tax039','tax256'])
  await page.locator('.options input').nth(1).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
})

test('CPA 个人所得税题型变更后只迁移受影响记录', async ({page}) => {
  await page.addInitScript(() => {
    if(sessionStorage.getItem('cpa-pit-seeded')) return
    sessionStorage.setItem('cpa-pit-seeded','1')
    sessionStorage.setItem('cpa-v1:order:Tax:5',JSON.stringify({
      revision:'20270102-r7',id:'tax288',
      records:{tax288:{answer:2,submitted:true},tax282:{answer:1,submitted:true},tax284:{answer:1,submitted:true},tax257:{answer:1,submitted:true},tax280:{answer:0,submitted:true}}
    }))
  })
  await page.goto('/cpa-practice.html?subject=Tax&chapter=5')
  await expect(page.locator('.stem')).toContainText('专项附加扣除标准')
  expect(await page.locator('.options input:checked').count()).toBe(0)
  const saved=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('cpa-v1:order:Tax:5')))
  expect(saved.revision).toBe('20270102-r8')
  expect(Object.keys(saved.records)).toEqual(['tax257','tax280'])
  for(const i of [0,2,3]) await page.locator('.options input[type=checkbox]').nth(i).check()
  await page.getByRole('button',{name:'提交答案'}).click()
  await expect(page.locator('.result')).toContainText('回答正确')
  await page.locator('.favorite').click()
  await page.reload()
  await expect(page.locator('.result')).toContainText('回答正确')
  await expect(page.locator('.favorite')).toHaveAttribute('aria-pressed','true')
})

test('笔记本机收藏跨页面和标签保留，不读取云端账号', async ({page,context})=>{
  let apiCalls=0
  await page.route('**/api/favorites',route=>{apiCalls++;return route.fulfill({json:{scope:'B'.repeat(43),favorites:['interest']}})})
  await page.goto('/notes/math.html')
  const btn=page.locator('.kb-fav-btn')
  await expect(btn).toHaveText('☆ 收藏')
  await btn.click()
  await expect(btn).toHaveText('★ 已收藏')
  await page.reload()
  await expect(btn).toHaveText('★ 已收藏')
  const other=await context.newPage()
  await other.goto('/notes/interest.html')
  await expect(other.locator('.kb-fav-btn')).toHaveText('☆ 收藏')
  await other.locator('.kb-fav-btn').click()
  await page.goto('/')
  await expect(page.getByText('我的收藏（2）')).toBeVisible()
  await other.locator('.kb-fav-btn').click()
  await expect(page.getByText('我的收藏（1）')).toBeVisible()
  await other.close()
  expect(apiCalls).toBe(0)
})

test('重开旧笔记刷新最近阅读顺序且保留上次章节', async ({page}) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('kb-reading-history-v1', JSON.stringify([
      {path:'notes/interest.md',id:'interest-test',title:'旧利息章节',time:2},
      {path:'notes/math.md',id:'_1-2-数列极限',title:'旧高数章节',time:1,offset:123,block:{index:1,fraction:.4},expanded:[0]}
    ]))
  })
  await page.goto('/notes/math.html')
  await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('kb-reading-history-v1'))[0].path)).toBe('notes/math.md')
  const row=await page.evaluate(()=>JSON.parse(localStorage.getItem('kb-reading-history-v1'))[0])
  expect(row.id).toBe('_1-2-数列极限')
  expect(row.offset).toBe(123)
  expect(row.block).toEqual({index:1,fraction:.4})
  expect(row.expanded).toEqual([0])
})


test('本机收藏不更改旧匿名凭证，新浏览器也不会继承', async ({page,browser})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem('kb_visitor_id'))localStorage.setItem('kb_visitor_id','v_old')})
  await page.goto('/notes/math.html')
  await page.locator('.kb-fav-btn').click()
  expect(await page.evaluate(()=>localStorage.getItem('kb_visitor_id'))).toBe('v_old')
  const context=await browser.newContext()
  try {
    const other=await context.newPage()
    await other.goto(new URL('/notes/math.html',page.url()).href)
    await expect(other.locator('.kb-fav-btn')).toHaveText('☆ 收藏')
  } finally { await context.close() }
})

test('两类收藏不请求失败的云服务，写入失败不假装收藏', async ({page})=>{
  let apiCalls=0
  for(const endpoint of ['favorites','cpa-favorites'])
    await page.route('**/api/'+endpoint, route=>{apiCalls++;return route.fulfill({status:503,json:{code:'SYNC_NOT_CONFIGURED'}})})
  await page.addInitScript(()=>{
    const original=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(window.__failLocalFavorite && key.startsWith('kb_local_')) throw new DOMException('blocked','QuotaExceededError')
      return original.call(this,key,value)
    }
  })
  await page.goto('/notes/math.html')
  const note=page.locator('.kb-fav-btn')
  await expect(note).toHaveText('☆ 收藏')
  await page.evaluate(()=>window.__failLocalFavorite=true)
  await note.click()
  await expect(note).toHaveText('☆ 收藏')
  await expect(page.locator('.kb-doc-actions [role=alert]')).toContainText('保存异常')
  await page.evaluate(()=>window.__failLocalFavorite=false)
  await note.click()
  await expect(note).toHaveText('★ 已收藏')
  await page.goto('/cpa-practice.html?subject=Accounting')
  await expect(page.locator('.stem')).toBeVisible()
  await page.locator('.options label').first().click()
  await page.locator('.submit-answer').click()
  await expect(page.locator('.result')).toBeVisible()
  await page.evaluate(()=>window.__failLocalFavorite=true)
  await page.locator('.favorite').click()
  await expect(page.locator('.saved-filter')).toContainText('(0)')
  await expect(page.locator('.warning')).toContainText('保存异常')
  await page.evaluate(()=>window.__failLocalFavorite=false)
  await page.locator('.favorite').click()
  await expect(page.locator('.saved-filter')).toContainText('(1)')
  await expect(page.locator('.result')).toBeVisible()
  expect(apiCalls).toBe(0)
})

test('重笔记首屏分章、原锚点弱网重试、完整模式恢复全部公式', async ({page}) => {
  const requests = []
  page.on('request', req => {
    if (req.url().includes('/assets/note-chapters/')) requests.push(req.url())
  })
  await page.goto('/notes/math.html')
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  const initial = await page.locator('.vp-doc .katex').count()
  const headings = await page.locator('.vp-doc :is(h2,h3)[id]').count()
  expect(initial).toBeLessThan(300)
  expect(headings).toBeGreaterThan(100)
  expect(requests).toHaveLength(0)
  const id = '_10-3-重积分换序的通用算法'
  const target = page.locator('h3[id="'+id+'"]')
  const url = await target.evaluate(el => el.nextElementSibling.dataset.kbFragment)
  await page.route('**'+url,route=>route.abort(),{times:1})
  // 原始片段链接仍可定位；一次失败不应误显示为空章节。
  await page.goto('/notes/math.html#'+encodeURIComponent(id))
  await expect(page.locator('h3:target')).toBeInViewport()
  const gap = page.locator('h3:target + .kb-chapter-gap')
  await expect(gap.getByRole('button')).toHaveText('本章加载失败，点击重试')
  await gap.getByRole('button').click()
  await expect(page.locator('h3:target + .kb-section-body .katex').first()).toBeAttached()
  expect(new Set(requests).size).toBeLessThan(6)
  await page.locator('h3:target .kb-mark').click()
  await expect(page.locator('h3:target .kb-mark')).toHaveAttribute('aria-pressed','true')
  const full = page.getByRole('link',{name:'完整阅读（全书查找）'})
  await expect(full).toHaveAttribute('href',/\?full=1#/)
  await full.click()
  await expect(page).toHaveURL(/math\.html\?full=1#/)
  // 等新文档的加载状态，不把真实导航中短暂的空 DOM 当作全部内容完成。
  await expect(page.locator('.kb-chapter-mode').getByText('完整阅读',{exact:true})).toBeVisible({timeout:45_000})
  await expect(page.locator('.kb-chapter-gap')).toHaveCount(0)
  await expect(page.locator('.vp-doc :is(h2,h3)[id]')).toHaveCount(headings)
  // 浏览器中的完整模式和源稿逐项校验过的构建全文完全一致。
  const complete = readBuiltNote('math.html')
  expect(await page.locator('.vp-doc .katex').count()).toBe((complete.match(/class="katex(?: [^"]*)?"/g)||[]).length)
  await expect(page.locator('[data-study-diagram="integration-order"]')).toBeAttached()
  await expect(page.locator('h3:target .kb-mark')).toHaveAttribute('aria-pressed','true')
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.kb-chapter-gap')).toHaveCount(0)
  await expect(page.locator('[data-study-diagram="integration-order"] svg')).toBeVisible()
})

for (const [name,id,body] of [
  ['micro','易混概念对照','h2:target + p + .kb-table tr:has([data-column="概念 A"])'],
  ['datamining','_4-3-主成分分析-pca-★★★','h3:target + .kb-section-body .katex'],
  ['network','_5-9-tcp-的运输连接管理-★★★','h3:target + .kb-section-body p:has-text("三次握手为什么不能只用两次")'],
  ['coa','_3-2-定点数加减运算-★★★','h3:target + .kb-section-body .katex'],
  ['matlab','_6-4-曲线拟合','h3:target + p + .language-matlab'],
  ['accounting','_3-2-折旧','h3:target + p:has-text("为什么要折旧")'],
  ['finmgr','_3-2-货币时间价值-★★★','h3:target + .kb-section-body .katex'],
  ['securities','_9-3-久期与凸度-★★★-计算-名词解释','h3:target + .kb-section-body .katex'],
  ['datastructure','_4-2-串的模式匹配-★★★','h3:target + .kb-section-body .kb-table:has(th:nth-child(10))'],
  ['os','_3-3-工作例题-·-四种算法的完整手算-★★★','h3:target + .kb-section-body .katex'],
  ['macro','_4-3-一般均衡','h3:target + .kb-section-body [data-study-diagram="is-lm"]'],
  ['database','_9-1-事务与-acid-★★★','h3:target + p + .language-sql'],
  ['tax','_2-3-税率与征收率','h3:target + .kb-table td[data-column="适用范围"]'],
  ['audit','_24-2-项目质量复核','h3:target + .kb-table td[data-column="结论"]'],
  ['java','_4-2-类的定义与对象-★★★','h3:target + .language-java'],
  ['welcome','_5-6-二维数组','h3:target + .language-c'],
  ['finance','_4-6-票据市场-贴现、转贴现与再贴现','h3:target + .kb-table td[data-column="交易双方"]'],
  ['ml','_3-2-预处理与缩放-★','h3:target + .language-python'],
  ['strategy','_3-2-发展战略之二-密集型战略-安索夫矩阵','h3:target + .kb-table td[data-column="产品 × 市场"]'],
  ['econlaw','_3-5-担保物权-★★★','h3:target + .kb-table th:has-text("抵押权")']
]) {
  test('重笔记推广 '+name+'：轻首屏、深链接与完整阅读', async ({page}) => {
    const complete = readBuiltNote(name+'.html')
    const formulas = (complete.match(/class="katex(?: [^"]*)?"/g)||[]).length
    const headings = (complete.match(/<h[23] id="/g)||[]).length
    const tables = (complete.match(/<table(?:\s|>)/g)||[]).length
    await page.goto('/notes/'+name+'.html')
    await expect(page.locator('.kb-mark').first()).toBeAttached()
    await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
    if (formulas) expect(await page.locator('.vp-doc .katex').count()).toBeLessThan(formulas*.4)
    else {
      // 经济法没有公式；用真实正文表格检查首屏轻量化，不跳过完整性校验。
      expect(tables).toBeGreaterThan(0)
      expect(await page.locator('.vp-doc table').count()).toBeLessThan(tables*.4)
    }
    await expect(page.locator('.vp-doc :is(h2,h3)[id]')).toHaveCount(headings)
    await page.goto('/notes/'+name+'.html#'+encodeURIComponent(id))
    await expect(page.locator(':is(h2,h3):target')).toBeInViewport()
    await expect(page.locator(body).first()).toBeAttached()
    await page.getByRole('link',{name:'完整阅读（全书查找）'}).click()
    await expect(page.locator('.kb-chapter-mode').getByText('完整阅读',{exact:true})).toBeVisible({timeout:45000})
    await expect(page.locator('.kb-chapter-gap')).toHaveCount(0)
    await expect(page.locator('.vp-doc :is(h2,h3)[id]')).toHaveCount(headings)
    expect(await page.locator('.vp-doc .katex').count()).toBe(formulas)
    expect(await page.locator('.vp-doc table').count()).toBe(tables)
    await expect(page.locator(body).first()).toBeAttached()
  })
}

test('C 语言完整练习卡片的嵌套标题在首屏目录中保留', async ({page}) => {
  await page.goto('/notes/welcome.html')
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  const id='_14-井字棋'
  const heading=page.locator('.kb-exercise > h3[id="'+id+'"]')
  await expect(heading).toBeAttached()
  await expect(page.locator('.vp-doc .kb-exercise > h3[id]')).toHaveCount(14)
  await page.goto('/notes/welcome.html#'+encodeURIComponent(id))
  await expect(heading).toBeInViewport()
  await expect(heading.locator('..').locator('pre code').first()).toBeAttached()
})

test('Java 远章代码可复制，完整版恢复全部代码块', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard,'writeText',{value:async text => {window.__copiedCode = text}})
  })
  const id='_4-2-类的定义与对象-★★★'
  await page.goto('/notes/java.html')
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  await expect(page.locator('.vp-doc .language-java')).toHaveCount(0)
  await page.goto('/notes/java.html#'+encodeURIComponent(id))
  const block=page.locator('h3[id="'+id+'"] + .language-java')
  await expect(block.locator('code')).toContainText('class ')
  const expected=await block.locator('code').textContent()
  const copy=block.locator('button.copy')
  await copy.focus()
  await copy.click()
  await expect.poll(()=>page.evaluate(()=>window.__copiedCode)).toBe(expected)
  const complete=readBuiltNote('java.html')
  await page.getByRole('link',{name:'完整阅读（全书查找）'}).click()
  await expect(page.locator('.kb-chapter-mode').getByText('完整阅读',{exact:true})).toBeVisible({timeout:45000})
  await expect(page.locator('.kb-chapter-gap')).toHaveCount(0)
  await expect(page.locator('.vp-doc button.copy')).toHaveCount((complete.match(/<button title="Copy Code" class="copy"/g)||[]).length)
})

test('MATLAB 远章四级锚点与代码复制保持原行为', async ({page}) => {
  await page.addInitScript(() => {
    // 仅捕获本测试的写入，不访问系统剪贴板。
    Object.defineProperty(navigator.clipboard,'writeText',{value:async text => {window.__copiedCode = text}})
  })
  await page.goto('/notes/matlab.html')
  const id='_3-2-1-对角阵与三角阵'
  await expect(page.locator('.kb-mark').first()).toBeAttached()
  const heading = 'h4[id="'+id+'"]'
  await expect(page.locator(heading)).toHaveCount(0)
  await page.goto('/notes/matlab.html#'+encodeURIComponent(id))
  expect(decodeURIComponent(new URL(page.url()).hash.slice(1))).toBe(id)
  // 远锚点插入后 Chromium 不一定重新计算 :target；验证真实元素和滚动位置。
  await expect(page.locator(heading)).toBeInViewport()
  await expect.poll(()=>page.locator(heading).evaluate(el=>Math.abs(el.getBoundingClientRect().top-(innerWidth>=960?90:68)))).toBeLessThan(8)
  const block=page.locator(heading+' + .language-matlab')
  await expect(block.locator('code')).toContainText('diag(A)')
  const expected=await block.locator('code').textContent()
  const copy=block.locator('button.copy')
  await copy.focus()
  await copy.click()
  await expect.poll(()=>page.evaluate(()=>window.__copiedCode)).toBe(expected)
})

test('按章页面整本导出等待全部正文后才打开打印', async ({page}) => {
  await page.goto('/notes/interest.html')
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  await page.evaluate(() => {
    window.__printed = null
    window.print = () => {
      window.__printed = {missing:document.querySelectorAll('.kb-chapter-gap').length,
        formulas:document.querySelectorAll('.vp-doc .katex').length}
      window.dispatchEvent(new Event('beforeprint'))
    }
  })
  await page.locator('.kb-export-btn').click()
  await expect.poll(() => page.evaluate(()=>window.__printed),{timeout:45000}).not.toBeNull()
  expect(await page.evaluate(()=>window.__printed.missing)).toBe(0)
  expect(await page.evaluate(()=>window.__printed.formulas)).toBe((readBuiltNote('interest.html').match(/class="katex(?: [^"]*)?"/g)||[]).length)
  await expect(page.locator('.vp-doc .kb-reveal:not([open])')).toHaveCount(0)
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
})

test('利息理论未载入的 h4 锚点、同页历史与回退保持定位', async ({page}) => {
  await page.goto('/notes/interest.html')
  const id = '补充例题-·-期限结构、久期与完全免疫-单位-万元'
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  const target = page.locator('h4[id="'+id+'"]')
  await expect(target).toHaveCount(0)
  await page.route('**/assets/note-chapters/*.bin', async route => {
    // 模拟邻章与目标同时发起，在网络抖动时仍应按当前 hash 定位。
    await new Promise(resolve=>setTimeout(resolve,150))
    await route.continue()
  })
  await page.evaluate(id=>{location.hash=encodeURIComponent(id)},id)
  await expect(target).toBeVisible()
  await expect.poll(()=>target.evaluate(el=>Math.abs(el.getBoundingClientRect().top-(innerWidth>=960?90:68)))).toBeLessThan(8)
  await page.goBack()
  await expect(page).not.toHaveURL(/#/)
  await page.goForward()
  await expect(page).toHaveURL(/#/)
  await expect(target).toBeInViewport()
  // 通过同站实际路由离页，再回退到已加载内部锚点。
  await page.locator('.kb-end').last().getByText('练习本章').click()
  await expect(page).toHaveURL(/quiz\.html/)
  await page.goBack()
  await expect(page).toHaveURL(/interest\.html#/)
  await expect(target).toBeVisible()
})

test('搜索未载入远章的独有词，保留全文索引和原始回链', async ({page}) => {
  await page.goto('/notes/math.html')
  await expect(page.locator('.kb-mark').first()).toBeAttached() // 等客户端已挂载搜索交互
  await expect(page.locator('.kb-chapter-gap').first()).toBeAttached()
  await expect(page.locator('[data-study-diagram="integration-order"]')).toHaveCount(0)
  await page.locator('.DocSearch-Button').first().click()
  const input = page.locator('.VPLocalSearchBox .search-input')
  await input.fill('重积分换序的通用算法')
  const result=page.locator('.VPLocalSearchBox .result[href*="/notes/math.html#_10-3-"]').first()
  await expect(result).toBeVisible({timeout:15000})
  await result.click()
  await expect(page).toHaveURL(/math\.html#_10-3-/)
  await expect(page.locator('[data-study-diagram="integration-order"]')).toBeVisible()
  // VitePress 同页搜索通过 history.pushState 更新，浏览器 :target 不一定随之变化。
  const id = decodeURIComponent(new URL(page.url()).hash.slice(1))
  await expect(page.locator('h3[id="'+id+'"]')).toBeInViewport()
})

test('全科练习索引与题库逐条一致、仅下载选中批次并恢复作答', async ({page}) => {
  // 此处精确核对前台分片请求；省流模式关闭随机预取，预取另有专项覆盖。
  await page.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}))
  const read = name => JSON.parse(readFileSync(new URL('../docs/public/data/'+name+'.json',import.meta.url),'utf8'))
  const all = read('questions-general')
  const index=read('questions-general-index')
  expect(index).toEqual(generalIndex(all))
  const partitions=generalBatches(index.map(([id,note,type,topic,stemKey])=>({id,note,type,topic,stemKey})))
  const allById=new Map(all.map(q=>[q.id,q]))
  for (const [key,rows] of partitions.batches) {
    expect(read('questions-general-'+key)).toEqual(rows.map(q=>allById.get(q.id)))
    expect(rows.length).toBeLessThanOrEqual(GENERAL_BATCH_SIZE)
  }
  const keys = [...new Set(all.map(q=>q.note))].slice(0,5)
  const picked = keys.map(note=>all.find(q=>q.note===note && q.type==='choice'))
  const group = 'quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    if (!sessionStorage.getItem('quiz-index-seeded')) {
      sessionStorage.setItem('quiz-index-seeded','1')
      sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
    }
  },{key:group,ids:picked.map(q=>q.id)})
  const paths=[]
  page.on('request',r=>{
    const path=new URL(r.url()).pathname
    if(path.startsWith('/data/questions-general')) paths.push(path)
  })
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  expect(paths.sort()).toEqual(['/data/questions-general-index.json',...new Set(picked.map(q=>'/data/questions-general-'+partitions.byId.get(q.id)+'.json'))].sort())
  await expect(page.locator('.quiz-tip')).toContainText(String(all.length)+' 题')
  await page.reload()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
})

test('CPA 题目跨同科分批边界仍按全库顺序并复用已下载批次', async ({page}) => {
  const read=name=>JSON.parse(readFileSync(new URL('../docs/public/data/'+name+'.json',import.meta.url),'utf8'))
  const tax=read('questions-cpa-Tax')
  const prev=tax[CPA_BATCH_SIZE-1], next=tax[CPA_BATCH_SIZE]
  await page.addInitScript(({id})=>{
    sessionStorage.setItem('cpa-v1:order:Tax:all',JSON.stringify({id,records:{}}))
  },{id:prev.id})
  const paths=[]
  page.on('request',r=>{
    const path=new URL(r.url()).pathname
    if (path.startsWith('/data/questions-cpa')) paths.push(path)
  })
  const warmed = page.waitForResponse('**/questions-cpa-Tax-b1.json')
  await page.goto('/cpa-practice.html?subject=Tax')
  await expect(page.locator('.question .meta')).toContainText('第 '+CPA_BATCH_SIZE+' / '+tax.length+' 题')
  const prevText=await page.locator('.stem').innerText()
  await (await warmed).finished()
  const option = page.locator('.question .options input').first()
  await option.check()
  await page.evaluate(() => {
    window.sawBatchLoading = false
    new MutationObserver(() => {
      if (document.querySelector('.cpa-practice .kb-loading-indicator')) window.sawBatchLoading = true
    }).observe(document.querySelector('.cpa-practice'), {subtree:true, childList:true})
  })
  await page.getByRole('button',{name:'下一题',exact:true}).click()
  await expect(page.locator('.question .meta')).toContainText('第 '+(CPA_BATCH_SIZE+1)+' / '+tax.length+' 题')
  const nextText=await page.locator('.stem').innerText()
  expect(nextText).not.toBe(prevText)
  await expect(option).not.toBeChecked()
  await page.getByRole('button',{name:'上一题',exact:true}).click()
  await expect(page.locator('.stem')).toHaveText(prevText)
  await expect(option).toBeChecked()
  expect(await page.evaluate(() => window.sawBatchLoading)).toBe(false)
  expect(paths).toEqual(['/data/questions-cpa-index.json','/data/questions-cpa-Tax-b0.json','/data/questions-cpa-Tax-b1.json'])
})

test('全科练习批次正文异常时重试不覆盖保存好的题组或答案', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const picked=all.filter(q=>q.note==='Math'&&q.type==='choice').slice(0,5)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:picked.map(q=>q.id)})
  const {byId}=generalBatches(all)
  await page.route('**/questions-general-'+byId.get(picked[0].id)+'.json',r=>r.fulfill({json:[]}),{times:1})
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz [role=alert]')).toContainText('加载失败')
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).ids,key)).toEqual(picked.map(q=>q.id))
  await page.getByRole('button',{name:'重试',exact:true}).click()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
})

test('新索引文件尚未部署时普通刷题回退到完整旧题库并保留作答', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const picked=all.filter(q=>q.note==='Math'&&q.type==='choice').slice(0,5)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:picked.map(q=>q.id)})
  await page.route('**/questions-general-index.json',r=>r.fulfill({status:404,body:'not found'}))
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  await expect(page.locator('.quiz-tip')).toContainText(String(all.length)+' 题')
})

test('CPA 分批文件尚未部署时按原科目题库兼容加载并保留题目顺序', async ({page}) => {
  const tax=JSON.parse(readFileSync(new URL('../docs/public/data/questions-cpa-Tax.json',import.meta.url),'utf8'))
  await page.route(/\/data\/questions-cpa-Tax-b\d+\.json$/,r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>old SPA</body></html>'}))
  await page.addInitScript(({id})=>sessionStorage.setItem('cpa-v1:order:Tax:all',JSON.stringify({id,records:{}})),{id:tax[CPA_BATCH_SIZE-1].id})
  await page.goto('/cpa-practice.html?subject=Tax')
  await expect(page.locator('.question .meta')).toContainText('第 '+CPA_BATCH_SIZE+' / '+tax.length+' 题')
  await expect(page.locator('.stem')).toBeVisible()
  await page.getByRole('button',{name:'下一题',exact:true}).click()
  await expect(page.locator('.question .meta')).toContainText('第 '+(CPA_BATCH_SIZE+1)+' / '+tax.length+' 题')
  await expect(page.locator('.stem')).toBeVisible()
})

test('按章练习空数组和错误科目正文拒绝缓存，连续重试恢复旧作答', async ({page}) => {
  const bank=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general-Math.json',import.meta.url),'utf8'))
  const picked=bank.filter(q=>q.type==='choice' && chapterOf(q)==='1').slice(0,5)
  expect(picked).toHaveLength(5)
  const key='quiz-v1:v3:'+JSON.stringify(['Math','1',5,'all','practice'])
  const saved={ids:picked.map(q=>q.id),answers:{0:0},confirmed:[0],submitted:false}
  await page.addInitScript(({key,saved})=>sessionStorage.setItem(key,JSON.stringify(saved)),{key,saved})
  let requests=0
  await page.route('**/questions-general-Math.json',async route=>{
    requests++
    if(requests===1) return route.fulfill({json:[]})
    if(requests===2) return route.fulfill({json:[{...bank[0],note:'Finance'}]})
    await route.continue()
  })
  await page.goto('/quiz.html?subject=Math&chapter=1')
  const alert=page.locator('.quiz [role=alert]')
  for(const count of [1,2]){
    await expect(alert).toContainText('加载失败')
    expect(requests).toBe(count)
    expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),key)).toEqual(saved)
    await expect(page.locator('.quiz-card')).toHaveCount(0)
    await alert.getByRole('button',{name:'重试',exact:true}).click()
  }
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(requests).toBe(3)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  await expect(page.locator('.quiz-tip')).toContainText('第 1 章')
})

test('笔记章片段类型正确但缺少正文时淘汰坏缓存并原页重试', async ({page}) => {
  await page.goto('/notes/math.html')
  const id='_10-3-重积分换序的通用算法'
  const target=page.locator('h3[id="'+id+'"]')
  const url=await target.evaluate(el=>el.nextElementSibling.dataset.kbFragment)
  let requests=0
  page.on('request',r=>{if(new URL(r.url()).pathname===url)requests++})
  await page.route('**'+url,r=>r.fulfill({status:200,contentType:'application/octet-stream',body:deflateRawSync(JSON.stringify([]))}),{times:1})
  await page.goto('/notes/math.html#'+encodeURIComponent(id))
  const button=page.locator('h3:target + .kb-chapter-gap button')
  await expect(button).toHaveText('本章加载失败，点击重试')
  expect(requests).toBe(1)
  await button.click()
  await expect(page.locator('h3:target + .kb-section-body .katex').first()).toBeAttached()
  expect(requests).toBe(2)
  await expect(page.locator('h3:target + .kb-chapter-gap')).toHaveCount(0)
})

test('全科随机换组预取后直接呈现，不重发请求或清空当前作答', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const initial=all.filter(q=>q.note==='Math'&&q.type==='choice').slice(0,5)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    Math.random=()=>0.5
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:initial.map(q=>q.id)})
  const requests=[]
  let pending=0
  await page.route(/\/data\/questions-general-(?!index)[^/]+\.json$/,async route=>{
    requests.push(new URL(route.request().url()).pathname)
    pending++
    await new Promise(r=>setTimeout(r,350))
    try { await route.continue() } finally { pending-- }
  })
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  await expect.poll(()=>requests.length).toBeGreaterThan(1)
  await expect.poll(()=>pending).toBe(0)
  // 等响应正文与校验完成；等待期间旧组和答案仍在。
  await page.waitForTimeout(150)
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).ids,key)).toEqual(initial.map(q=>q.id))
  const before=requests.length
  await page.evaluate(()=>{window.quizSawLoading=false;new MutationObserver(()=>{if(document.querySelector('.quiz .kb-loading-indicator'))window.quizSawLoading=true}).observe(document.querySelector('.quiz'),{subtree:true,childList:true})})
  await page.getByRole('button',{name:'换一组题',exact:true}).click()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).ids,key)).not.toEqual(initial.map(q=>q.id))
  expect(await page.evaluate(()=>window.quizSawLoading)).toBe(false)
  expect(requests).toHaveLength(before)
  await expect(page.locator('.quiz-card input:checked')).toHaveCount(0)
})

test('CPA 随机连续预取完整随机范围且换题不等待网络', async ({page}) => {
  const requests=[]
  let pending=0
  await page.route(/\/data\/questions-cpa-[^/]+-b\d+\.json$/,async route=>{
    requests.push(new URL(route.request().url()).pathname)
    pending++
    await new Promise(r=>setTimeout(r,350))
    try { await route.continue() } finally { pending-- }
  })
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.stem')).toBeVisible()
  await page.evaluate(()=>{let i=0;const nums=[.2,.8,.4,.95,.1,.6];Math.random=()=>nums[i++%nums.length]})
  await page.getByRole('button',{name:'随机一题',exact:true}).click()
  await expect(page.locator('.question .meta')).toContainText('随机题')
  const stem=await page.locator('.stem').innerText()
  await expect.poll(()=>requests.length).toBeGreaterThan(2)
  await expect.poll(()=>pending).toBe(0)
  await page.waitForTimeout(150)
  const before=requests.length
  await page.evaluate(()=>{window.cpaSawLoading=false;new MutationObserver(()=>{if(document.querySelector('.cpa-practice .kb-loading-indicator'))window.cpaSawLoading=true}).observe(document.querySelector('.cpa-practice'),{subtree:true,childList:true})})
  await page.getByRole('button',{name:'随机一题',exact:true}).click()
  await expect(page.locator('.stem')).not.toHaveText(stem)
  await expect(page.locator('.question .meta')).toContainText('随机题')
  expect(requests).toHaveLength(before)
  expect(await page.evaluate(()=>window.cpaSawLoading)).toBe(false)
  await page.locator('#cpa-subject').selectOption('Accounting')
  await expect(page.locator('.question .muted').first()).toContainText('会计')
})

test('普通随机预取失败不打断当前组，换题时重新加载同一选择', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const initial=all.filter(q=>q.note==='Math'&&q.type==='choice').slice(0,5)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    Math.random=()=>0.5
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:initial.map(q=>q.id)})
  let failedPath=null
  const requests=[]
  const {byId}=generalBatches(all)
  const initialPaths=new Set(initial.map(q=>'/data/questions-general-'+byId.get(q.id)+'.json'))
  await page.route(/\/data\/questions-general-(?!index)[^/]+\.json$/,async route=>{
    const path=new URL(route.request().url()).pathname
    requests.push(path)
    if (!initialPaths.has(path) && !failedPath) {
      failedPath=path
      return route.fulfill({json:[]})
    }
    await route.continue()
  })
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  await expect.poll(()=>!!failedPath).toBe(true)
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  await expect(page.locator('.quiz [role=alert]')).toHaveCount(0)
  await page.getByRole('button',{name:'换一组题',exact:true}).click()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(requests.filter(path=>path===failedPath)).toHaveLength(2)
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).ids,key)).not.toEqual(initial.map(q=>q.id))
  await expect(page.locator('.quiz [role=alert]')).toHaveCount(0)
})

test('浏览器节省流量模式不请求随机预取分片', async ({page}) => {
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})
  })
  let requests=0
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/data/questions-'))requests++})
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card').first()).toBeVisible()
  let before=requests
  await page.waitForTimeout(600)
  expect(requests).toBe(before)
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.stem')).toBeVisible()
  await page.getByRole('button',{name:'随机一题',exact:true}).click()
  await expect(page.locator('.question .meta')).toContainText('随机题')
  before=requests
  await page.waitForTimeout(600)
  expect(requests).toBe(before)
})

test('CPA 后台预取失败不隐藏当前题，真正换到该题时重新请求', async ({page})=>{
  const rows=JSON.parse(readFileSync(new URL('../docs/public/data/questions-cpa-index.json',import.meta.url),'utf8')).map(([id,note,chapter])=>({id,note,chapter}))
  const first=drawQuestionId(rows,rows[0].id,()=>.2)
  const second=drawQuestionId(rows,first,()=>.8)
  const failedPath='/data/questions-cpa-'+cpaBatches(rows).byId.get(second)+'.json'
  let failed=false
  const paths=[]
  await page.route(/\/data\/questions-cpa-[^/]+-b\d+\.json$/,async route=>{
    const path=new URL(route.request().url()).pathname
    paths.push(path)
    if(path===failedPath&&!failed) {
      failed=true
      return route.fulfill({status:503,body:'temporary failure'})
    }
    await route.continue()
  })
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.stem')).toBeVisible()
  await page.evaluate(()=>{let i=0;const nums=[.2,.8,.4,.95,.1,.6];Math.random=()=>nums[i++%nums.length]})
  await page.getByRole('button',{name:'随机一题',exact:true}).click()
  await expect(page.locator('.question .meta')).toContainText('随机题')
  const old=await page.locator('.stem').innerText()
  await expect.poll(()=>failed).toBe(true)
  await expect(page.locator('.stem')).toHaveText(old)
  await expect(page.locator('.cpa-practice [role=alert]')).toHaveCount(0)
  await page.waitForTimeout(150)
  await page.getByRole('button',{name:'随机一题',exact:true}).click()
  await expect(page.locator('.stem')).not.toHaveText(old)
  await expect(page.locator('.question .meta')).toContainText('随机题')
  expect(paths.filter(path=>path===failedPath)).toHaveLength(2)
})

test('CPA 文字题不下载公式引擎，交卷后按需渲染公式并转义外部 HTML', async ({page}) => {
  const rows=JSON.parse(readFileSync(new URL('../docs/public/data/questions-cpa-Tax-b0.json',import.meta.url),'utf8'))
  rows[0]={...rows[0],explanation:'验证公式 $x^2$，<img src=x onerror=alert(1)>。'}
  await page.route('**/data/questions-cpa-Tax-b0.json',r=>r.fulfill({json:rows}))
  const requests=[]
  page.on('request',req=>{
    if(/\/assets\/chunks\/(?:katex|cpa-math)\.[\w-]+\.js$/.test(new URL(req.url()).pathname))requests.push(req.url())
  })
  await page.goto('/cpa-practice.html')
  await expect(page.locator('.stem')).toBeVisible()
  expect(requests).toEqual([])
  await expect(page.locator('.question')).not.toContainText('验证公式')
  await page.locator('.options input').first().check()
  await page.locator('.submit-answer').click()
  await expect(page.locator('.explanation .katex')).toBeVisible()
  await expect(page.locator('.explanation')).toContainText('<img src=x onerror=alert(1)>')
  await expect(page.locator('.explanation img')).toHaveCount(0)
  expect(requests.some(url=>url.includes('/katex.'))).toBe(true)
})

test('全科10题同科跨批次只取唯一批次，保留原作答及全范围', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const {byId}=generalBatches(all)
  const math=all.filter(q=>q.note==='Math'&&q.type==='choice')
  const picked=[...math.filter(q=>byId.get(q.id)==='Math-b0').slice(0,5),...math.filter(q=>byId.get(q.id)==='Math-b1').slice(0,5)]
  expect(picked).toHaveLength(10)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,10,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})
    sessionStorage.setItem('quiz-v1:filters',JSON.stringify(['all',null,10,'all','practice']))
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:picked.map(q=>q.id)})
  const paths=[]
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/data/questions-general'))paths.push(new URL(r.url()).pathname)})
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz-card')).toHaveCount(10)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
  expect(new Set(paths)).toEqual(new Set(['/data/questions-general-index.json','/data/questions-general-Math-b0.json','/data/questions-general-Math-b1.json']))
  expect(paths).toHaveLength(3)
  await expect(page.locator('.quiz-tip')).toContainText(String(all.length)+' 题')
})

test('旧部署缺少两个普通批次时同科只回退一次，503不回退且可重试', async ({page}) => {
  const all=JSON.parse(readFileSync(new URL('../docs/public/data/questions-general.json',import.meta.url),'utf8'))
  const {byId}=generalBatches(all)
  const math=all.filter(q=>q.note==='Math'&&q.type==='choice')
  const picked=[...math.filter(q=>byId.get(q.id)==='Math-b0').slice(0,3),...math.filter(q=>byId.get(q.id)==='Math-b1').slice(0,2)]
  expect(picked).toHaveLength(5)
  const key='quiz-v1:v3:'+JSON.stringify(['all',null,5,'all','practice'])
  await page.addInitScript(({key,ids})=>{
    Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true})
    sessionStorage.setItem(key,JSON.stringify({ids,answers:{0:0},confirmed:[0],submitted:false}))
  },{key,ids:picked.map(q=>q.id)})
  let missing=false,fullRequests=0
  page.on('request',r=>{if(new URL(r.url()).pathname==='/data/questions-general-Math.json')fullRequests++})
  await page.route(/\/data\/questions-general-Math-b[01]\.json$/,r=>missing
    ? r.fulfill({status:404,body:'not found'})
    : r.fulfill({status:503,body:'temporary failure'}))
  await page.goto('/quiz.html')
  await expect(page.locator('.quiz [role=alert]')).toContainText('加载失败')
  expect(fullRequests).toBe(0)
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).ids,key)).toEqual(picked.map(q=>q.id))
  missing=true
  await page.getByRole('button',{name:'重试',exact:true}).click()
  await expect(page.locator('.quiz-card')).toHaveCount(5)
  expect(fullRequests).toBe(1)
  expect(await page.locator('.quiz-text').allTextContents()).toEqual(picked.map(q=>q.question))
  await expect(page.locator('.quiz-card').first().locator('input[type=radio]').first()).toBeChecked()
})

test('CPA 跨科收藏预取下一题，失败后仍可前台重试且不串题', async ({page}) => {
  const ids = ['tax001','acc001']
  await page.addInitScript(ids => {
    localStorage.setItem('kb_cpa_practice_v1', JSON.stringify({favorites:ids}))
  }, ids)
  let requests = 0
  await page.route('**/questions-cpa-Accounting-b0.json', route => ++requests === 1
    ? route.fulfill({status:503,body:'unavailable'}) : route.continue())
  await page.goto('/cpa-practice.html?subject=Tax')
  await expect(page.locator('.stem')).toBeVisible()
  await page.locator('.saved-filter').click()
  await expect(page.locator('.question .meta')).toContainText('第 1 / 2 题')
  await expect.poll(() => requests).toBe(1)
  await expect(page.locator('.question .muted').first()).toContainText('税法')
  await expect(page.locator('.cpa-practice [role=alert]')).toHaveCount(0)
  await page.getByRole('button',{name:'下一题',exact:true}).click()
  await expect(page.locator('.question .muted').first()).toContainText('会计')
  expect(requests).toBe(2)
})
