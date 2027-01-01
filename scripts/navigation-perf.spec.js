import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/favorites', route => route.fulfill({json:{scope:'N'.repeat(43), favorites:[]}}))
})

test('慢导航立即可继续交互，后续导航不会被先前的迟到请求清除', async ({page, isMobile}) => {
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  const math = /\/assets\/notes_math\.md\.[\w-]+\.js$/
  let release
  const hold = new Promise(resolve => { release = resolve })
  let requested
  const requestStarted = new Promise(resolve => { requested = resolve })
  await page.route(math, async route => { requested(); await hold; await route.continue().catch(() => {}) })
  try {
    await page.locator('.study-tabs button').nth(1).click()
    // 使用 DOM 点击，不依赖 hover 或真实网络缓存。
    await page.locator('.study-list a[href="/notes/math.html"]').evaluate(a => a.click())
    await requestStarted
    const progress = page.getByRole('status', {name:'正在切换页面'})
    await expect(progress).toBeVisible()
    // 仍留在原页，不能用遮罩阻止用户改变主意。
    await expect(page.locator('.study-library')).toBeVisible()
    if (isMobile) await page.locator('.kb-dock a[href="/reading.html"]').click()
    else await page.evaluate(() => {
      const a = document.createElement('a'); a.href = '/reading.html'; document.body.append(a); a.click(); a.remove()
    })
    await expect(page.locator('.rd-badge')).toBeVisible()
    await expect(progress).toHaveCount(0)
    const finished = page.waitForResponse(r => math.test(new URL(r.url()).pathname))
    release()
    await finished
    // 等实际模块下载/执行后再验证，避免只检查 release 前的页面。
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => /\/assets\/notes_math\.md\.[\w-]+\.js$/.test(new URL(r.name).pathname)))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(page.locator('.rd-badge')).toBeVisible()
    await expect(page).toHaveURL(/reading\.html/)
    await expect(progress).toHaveCount(0)
  } finally { release() }
})

test('笔记预取只请求入口而不执行模块，触屏不额外预取', async ({page,isMobile}) => {
  const requests = []
  await page.route(/\/assets\/notes_math\.md\.[\w-]+\.js$/, async route => {
    requests.push(route.request().url())
    const response = await route.fetch()
    await route.fulfill({response,body:'globalThis.__kbNoteExecuted = true;\n'+await response.text()})
  })
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-tabs button').nth(1).click()
  const link = page.locator('.study-list a[href="/notes/math.html"]')
  if (isMobile) {
    await link.dispatchEvent('pointerover', {pointerType:'touch'})
    await page.waitForTimeout(220)
    expect(requests).toHaveLength(0)
  } else {
    await link.hover()
    await expect.poll(() => requests.length).toBe(1)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => !!globalThis.__kbNoteExecuted)).toBe(false)
  }
  if (isMobile) await link.tap()
  else await link.click()
  await expect(page.locator('.vp-doc h1')).toContainText('高等数学')
  expect(await page.evaluate(() => !!globalThis.__kbNoteExecuted)).toBe(true)
  if (isMobile) expect(requests).toHaveLength(1)
})


test('真实 HTTP 缓存复用预取资源，不二次传输同一个笔记入口', async ({browser, isMobile}) => {
  test.skip(isMobile, '触屏没有悬停预取')
  // 不使用 page.route：Playwright 请求拦截会禁用缓存，而此处要验证实际缓存行为。
  const context = await browser.newContext({baseURL:'http://127.0.0.1:5191', serviceWorkers:'block'})
  try {
    const page = await context.newPage()
    await page.goto('/')
    await expect(page.locator('.kb-dock')).toBeAttached()
    await page.locator('.study-tabs button').nth(1).click()
    const link = page.locator('.study-list a[href="/notes/math.html"]')
    const entries = () => page.evaluate(() => performance.getEntriesByType('resource')
      .filter(r => /\/assets\/notes_math\.md\.[\w-]+\.js$/.test(r.name))
      .map(r => ({type:r.initiatorType, bytes:r.transferSize})))
    await link.hover()
    await expect.poll(async () => (await entries()).filter(r=>r.type==='link').length).toBe(1)
    await link.click()
    await expect(page.locator('.vp-doc h1')).toContainText('高等数学')
    const resources = await entries()
    expect(resources.filter(r=>r.bytes>0)).toHaveLength(1)
    expect(resources.filter(r=>r.type==='link')).toHaveLength(1)
  } finally { await context.close() }
})


test('预取失败不污染模块缓存，点击仍正常进入笔记', async ({page, isMobile}) => {
  test.skip(isMobile, '纯触屏不运行悬停预取')
  const math = /\/assets\/notes_math\.md\.[\w-]+\.js$/
  let rejected = false
  await page.route(math, async route => { rejected = true; await route.abort() }, {times:1})
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-tabs button').nth(1).click()
  const link = page.locator('.study-list a[href="/notes/math.html"]')
  await link.hover()
  await expect.poll(() => rejected).toBe(true)
  await link.click()
  await expect(page.locator('.vp-doc h1')).toContainText('高等数学')
  await expect(page.getByRole('status',{name:'正在切换页面'})).toHaveCount(0)
})

test('同一文档切换学习页复用公开题库，刷新重新请求', async ({ page }) => {
  // 隔离随机预取，单独验证前台跨页共享缓存与刷新行为。
  await page.addInitScript(() => Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}))
  const requests = []
  page.on('request', r => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/data/')) requests.push(path)
  })
  await page.goto('/')
  const routes = [
    ['/quiz.html', '.quiz-card'],
    ['/cpa-practice.html', '.stem'],
    ['/reading.html', '.rd-card'],
    ['/listening.html', '.listen .track']
  ]
  const go = async (href, selector) => {
    await page.locator('.kb-dock a[href="'+href+'"], a[href="'+href+'"]').first().evaluate(a => a.click())
    await page.waitForURL(url => url.pathname === href)
    await expect(page.locator(selector).first()).toBeVisible()
  }
  const firstText = new Map()
  for (const [href, selector] of routes) {
    await go(href, selector)
    firstText.set(href, await page.locator(selector).first().innerText())
  }
  await go('/', '.study-list a')
  expect(requests.filter(path => path === '/data/subjects.json')).toHaveLength(1)
  const count = requests.length
  for (const [href, selector] of routes) {
    await go(href, selector)
    expect(await page.locator(selector).first().innerText()).toBe(firstText.get(href))
  }
  expect(requests).toHaveLength(count)
  await page.reload()
  await expect(page.locator('.listen .track').first()).toBeVisible()
  expect(requests.length).toBeGreaterThan(count)
})

test('慢路由胶囊位于底栏上方、不拦截点击并尊重减少动效', async ({page,isMobile}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await expect(page.locator('.kb-dock')).toBeAttached()
  await page.locator('.study-tabs button').nth(1).click()
  let release
  const hold = new Promise(resolve=>{release=resolve})
  await page.route(/\/assets\/notes_math\.md\.[\w-]+\.js$/,async route=>{await hold;await route.continue().catch(()=>{})})
  try {
    await page.locator('.study-list a[href="/notes/math.html"]').evaluate(a=>a.click())
    const capsule=page.locator('.kb-route-loading')
    await expect(capsule).toBeVisible()
    await expect(capsule).toHaveText('正在加载')
    await expect(capsule).toHaveCSS('pointer-events','none')
    await expect(capsule.locator('.kb-liquid-dots i')).toHaveCount(3)
    await expect(capsule.locator('.kb-liquid-dots i').first()).toHaveCSS('animation-name','none')
    if(isMobile) {
      const dock=await page.locator('.kb-dock').boundingBox()
      const rect=await capsule.boundingBox()
      expect(rect.y+rect.height).toBeLessThan(dock.y)
    }
    release()
    await expect(page.locator('.vp-doc h1')).toContainText('高等数学')
    await expect(capsule).toHaveCount(0)
  } finally {release()}
})

test('路由已完成但题库仍加载时显示相同液态动画，完成立即消失', async ({page}) => {
  let release
  const hold = new Promise(resolve=>{release=resolve})
  await page.route('**/questions-general-index.json',async route=>{await hold;await route.continue().catch(()=>{})})
  try {
    await page.goto('/quiz.html')
    const waiting=page.locator('.quiz-tip .kb-loading-indicator')
    await expect(waiting).toBeVisible()
    await expect(waiting.locator('.kb-liquid-dots i')).toHaveCount(3)
    await expect(waiting).toContainText('题库加载中')
    await expect(page.locator('.kb-route-loading')).toHaveCount(0)
    release()
    await expect(page.locator('.quiz-card')).toHaveCount(5)
    await expect(waiting).toHaveCount(0)
  } finally {release()}
})

test('真实学习页导航并行下载目标组件，不预载未选择页面', async ({page}) => {
  const chunks=[]
  page.on('request', req => {
    const path = new URL(req.url()).pathname
    if (/\/assets\/chunks\/(Quiz|CpaPractice|Reading|Listening)\.[\w-]+\.js$/.test(path)) chunks.push(path)
  })
  let release
  const hold = new Promise(r => { release = r })
  await page.route(/\/assets\/quiz\.md\.[\w-]+\.js$/, async route => {
    await hold
    await route.continue().catch(()=>{})
  })
  await page.goto('/')
  await expect(page.locator('.study-list a').first()).toBeVisible()
  await expect(page.locator('.kb-dock')).toBeAttached()
  expect(chunks).toEqual([])
  try {
    // 保持入口脚本在途，只有目标组件并行开始才能满足断言。
    await page.evaluate(()=>document.querySelector('.kb-dock a[href="/quiz.html"]').click())
    await expect.poll(()=>chunks.some(path=>path.includes('/Quiz.'))).toBe(true)
    expect(chunks.every(path=>path.includes('/Quiz.'))).toBe(true)
  } finally { release() }
  await expect(page.locator('.quiz-card')).toHaveCount(5)
})

test('全科课程注册表与轻量索引并行，加载慢的注册表不阻塞索引请求', async ({page}) => {
  let release, indexRequested=false
  const hold=new Promise(r=>{release=r})
  await page.route('**/data/subjects.json',async route=>{
    await hold
    await route.continue().catch(()=>{})
  })
  page.on('request',r=>{if(new URL(r.url()).pathname==='/data/questions-general-index.json')indexRequested=true})
  try {
    await page.goto('/quiz.html',{waitUntil:'domcontentloaded'})
    await expect.poll(()=>indexRequested).toBe(true)
  } finally {release()}
  await expect(page.locator('.quiz-card')).toHaveCount(5)
})
