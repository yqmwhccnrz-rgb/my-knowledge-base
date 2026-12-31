// 生产预览：node scripts/bench-chapter-load.mjs http://127.0.0.1:5192
// 同一设备、静态预览及 CPU/网络条件对比；不要把这里的模拟结果直接当真机测速。
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5192'
const names = process.argv.slice(3).length ? process.argv.slice(3) : ['math','mltheory','econometrics','interest','micro','datamining','network','coa','matlab','accounting']
const browser = await chromium.launch({headless:true})
const round = n => Math.round(n || 0)
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms))
async function measure(kind,name) {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      window.__kbLongTasks = []
      new PerformanceObserver(list => window.__kbLongTasks.push(...list.getEntries().map(t => [t.startTime,t.duration])))
        .observe({type:'longtask',buffered:true})
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1250000,uploadThroughput:625000})
    let elapsed
    if (kind==='cold') {
      await page.goto(new URL('/notes/'+name+'.html',base).href,{waitUntil:'load'})
      await pause(900)
    } else {
      await page.goto(new URL('/notes/overview.html',base).href,{waitUntil:'load'})
      await pause(750)
      const started = await page.evaluate(name => {
        const link = [...document.querySelectorAll('a')].find(a=>a.getAttribute('href')==='/notes/'+name+'.html')
        if (!link) throw Error('course route missing')
        const started = performance.now()
        link.click()
        return started
      },name)
      await page.waitForURL('**/notes/'+name+'.html')
      // 首章可以没有公式（如数据挖掘第 0 章），使用新笔记的首个正文标题作为统一就绪点。
      await page.locator('.vp-doc._notes_'+name+' h2[id]').first().waitFor({state:'attached'})
      elapsed = await page.evaluate(started => Math.round(performance.now()-started),started)
      await pause(900)
    }
    const details = await page.evaluate(() => {
      const nav=performance.getEntriesByType('navigation')[0]
      return {
        fcp:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
        dom:Math.round(nav.domContentLoadedEventEnd),
        load:Math.round(nav.loadEventEnd),
        htmlRawKB:Math.round(nav.decodedBodySize/1024),htmlWireKB:Math.round(nav.transferSize/1024),
        nodes:document.querySelectorAll('*').length,formulaNodes:document.querySelectorAll('.katex *').length,
        formulaCount:document.querySelectorAll('.katex').length,
        gaps:document.querySelectorAll('.kb-chapter-gap').length,
        long:window.__kbLongTasks.map(([start,duration]) => [Math.round(start),Math.round(duration)])
      }
    })
    console.log(kind,name,JSON.stringify(kind==='cold'?details:{elapsedMs:round(elapsed),nodes:details.nodes,gaps:details.gaps,long:details.long}))
  } finally { await context.close() }
}
try { for(const kind of ['cold','spa']) for(const name of names) await measure(kind,name) }
finally { await browser.close() }
