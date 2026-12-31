// 对已构建站点的冷启动做相同条件的移动端 Chromium 测量。
// npm run build; npm run preview; node scripts/bench-notes.mjs http://127.0.0.1:5190
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5190'
const rounds = Number(process.argv[3] || 3)
if (!Number.isInteger(rounds) || rounds < 1) throw new Error('测试轮数必须为正整数')
const browser = await chromium.launch({headless:true})
const median = values => [...values].sort((a,b) => a-b)[Math.floor(values.length/2)]
try {
  for (const note of ['math','mltheory']) {
    const samples = []
    for (let i = 0; i < rounds; i++) {
      const context = await browser.newContext({
        viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'
      })
      try {
        const page = await context.newPage()
        await page.route('**/api/favorites', route => route.fulfill({json:[]}))
        const cdp = await context.newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
        await cdp.send('Performance.enable')
        await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
        const start = performance.now()
        await page.goto(new URL('/notes/' + note + '.html',base).href,{waitUntil:'domcontentloaded'})
        await page.locator('.kb-mark').first().waitFor({state:'attached'})
        await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)))))
        const readyMs = Math.round(performance.now() - start)
        const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]))
        const {elements, fcpMs} = await page.evaluate(() => ({
          elements:document.querySelectorAll('*').length,
          fcpMs:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0)
        }))
        samples.push({readyMs,fcpMs,elements, styleMs:Math.round(metrics.RecalcStyleDuration*1000),
          layoutMs:Math.round(metrics.LayoutDuration*1000), taskMs:Math.round(metrics.TaskDuration*1000)})
      } finally { await context.close() }
    }
    console.log(note, JSON.stringify({
      median:Object.fromEntries(Object.keys(samples[0]).map(key => [key,median(samples.map(x=>x[key]))])),
      samples
    }))
  }
} finally { await browser.close() }
