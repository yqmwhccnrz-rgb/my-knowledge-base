// 比较相同条件的手机冷启动全文搜索。先构建并启动 preview，
// node scripts/bench-search.mjs http://127.0.0.1:5190 [另一构建 URL] ...
import { chromium } from 'playwright'
const urls = process.argv.slice(2)
if (!urls.length) urls.push('http://127.0.0.1:5190')
const rounds = 3
const results = new Map(urls.map(url => [url, []]))
const browser = await chromium.launch({headless:true})
try {
  for (let i = 0; i < rounds; i++) for (const base of urls) {
    const context = await browser.newContext({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'
    })
    try {
      const page = await context.newPage()
      await page.route('**/api/favorites',route=>route.fulfill({json:[]}))
      const cdp = await context.newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
      await cdp.send('Network.emulateNetworkConditions',{
        offline:false,latency:100,downloadThroughput:625000,uploadThroughput:187500
      })
      await page.goto(base,{waitUntil:'domcontentloaded'})
      await page.locator('.study-search').waitFor()
      const start = performance.now()
      await page.locator('.study-search').click()
      const input = page.locator('.VPLocalSearchBox .search-input')
      await input.fill('净现值')
      await page.locator('.result[href*="/notes/finmgr.html#_5-1"]').first().waitFor({timeout:45000})
      const cold = Math.round(performance.now()-start)
      const resources = await page.evaluate(()=>performance.getEntriesByType('resource')
        .filter(r=>r.name.includes('/assets/content/')||r.name.includes('/assets/search/'))
        .map(r=>r.transferSize))
      const warmStart=performance.now()
      await input.fill('三次握手')
      await page.locator('.result[href*="/notes/network.html#_5-9-"]').first().waitFor()
      const warm = Math.round(performance.now()-warmStart)
      const row={cold,warm,transferBytes:resources.reduce((a,b)=>a+b,0)}
      results.get(base).push(row)
      console.log(base,row)
    } finally { await context.close() }
  }
  for (const [base,rows] of results) console.log(base,'median',
    Object.fromEntries(Object.keys(rows[0]).map(key=>[key,rows.map(r=>r[key]).sort((a,b)=>a-b)[1]])))
} finally { await browser.close() }
