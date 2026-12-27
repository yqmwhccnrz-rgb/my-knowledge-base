import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/favorites', route => route.fulfill({ json: [] }))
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
  await page.route('**/questions-general.json', route => route.abort(), { times: 1 })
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

test('收藏失败重试、章节检索和导览', async ({ page }) => {
  await page.route('**/api/favorites', route => route.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/')
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.locator('.study-home [role=status]')).toHaveCount(0)
  await page.goto('/search.html')
  await page.locator('.ks-input').fill('高等数学')
  await expect(page.locator('.ks-link').first()).toHaveAttribute('href', '/notes/math.html')
  await page.goto('/notes/overview.html')
  await expect(page.locator('.guide .course')).toHaveCount(25)
  await expect(page.locator('.guide .course').nth(2)).toHaveAttribute('href', '/notes/tax.html')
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
  expect(notes).toEqual(['math'])
  const equation = page.locator('.kb-equation').first()
  await equation.scrollIntoViewIfNeeded()
  await expect(equation).toHaveCSS('overflow-x', 'auto')
  await expect(equation.locator('.katex-mathml')).toBeAttached()
  await expect(equation.locator('.katex-html')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
