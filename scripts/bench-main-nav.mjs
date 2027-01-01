// 本地正式构建模拟手机，禁用 SW，保留同文档真实 HTTP 缓存。
// 用法：node scripts/bench-main-nav.mjs http://127.0.0.1:5192 [重复实验次数]
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5192'
const trials = Number(process.argv[3] || 2)
const browser = await chromium.launch({headless:true})
const routes = [
  ['notes','/notes/overview.html','.guide .course'],
  ['quiz','/quiz.html','.quiz-card'],
  ['cpa','/cpa-practice.html','.stem'],
  ['reading','/reading.html','.rd-card'],
  ['listening','/listening.html','.listen .track'],
  ['home','/','.study-list a']
]
const pause = ms => new Promise(r=>setTimeout(r,ms))
function round(x){return Math.round(x||0)}
async function measure(page, label, start, requests, end) {
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const result=await page.evaluate(({start,end})=>{
    const resources = performance.getEntriesByType('resource').filter(r=>r.startTime>=start)
    const local=resources.filter(r=>new URL(r.name).origin===location.origin)
    return {ms:Math.round((end ?? performance.now())-start),data: local.filter(r=>new URL(r.name).pathname.startsWith('/data/')).map(r=>({name:new URL(r.name).pathname.split('/').pop(),wireKB:Math.round(r.transferSize/1024),rawKB:Math.round(r.decodedBodySize/1024)})),
      assets:local.filter(r=>/\.(js|mjs|css)$/.test(new URL(r.name).pathname)).map(r=>({name:new URL(r.name).pathname.split('/').pop(),wireKB:Math.round(r.transferSize/1024)})),
      wireKB:Math.round(local.reduce((n,r)=>n+r.transferSize,0)/1024),
      rawKB:Math.round(local.reduce((n,r)=>n+r.decodedBodySize,0)/1024),
      long:window.__kbNavLong.filter(t=>t[0]>=start).map(t=>t.map(Math.round))}
  },{start,end})
  // 来自 request 事件而非缓存大小的第二条证据，可区分复用与缓存命中仍解析正文。
  result.requestData=requests.filter(u=>new URL(u).pathname.startsWith('/data/')).map(u=>new URL(u).pathname.split('/').pop())
  console.log(label,JSON.stringify(result))
}
try {
  for(let trial=1;trial<=trials;trial++){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
    try {
      const page=await context.newPage()
      let requests=[]
      page.on('request',r=>requests.push(r.url()))
      await page.addInitScript(()=>{
        window.__kbNavLong=[]
        // 固定抽题随机序列，让前后两次选择相同题库和题型。
        let seed=123456789
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
        new PerformanceObserver(list=>window.__kbNavLong.push(...list.getEntries().map(t=>[t.startTime,t.duration]))).observe({type:'longtask',buffered:true})
      })
      const cdp=await context.newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1250000,uploadThroughput:625000})
      await page.goto(base,{waitUntil:'load'})
      await page.locator('.kb-dock').waitFor()
      await page.locator('.study-list a').first().waitFor()
      await measure(page,trial+'/cold/home',0,requests)
      for(let cycle=1;cycle<=2;cycle++){
        for(const [name,href,selector] of routes){
          await pause(350)
          requests=[]
          // 在文档内逐帧观察真实可见内容，不依赖 Playwright 的退避轮询，
          // 以免把最多数百毫秒的测试轮询间隔误算成网站耗时。
          const {start,end}=await page.evaluate(({href,selector})=>new Promise((resolve,reject)=>{
            const link=document.querySelector('.kb-dock a[href="'+href+'"]')||document.querySelector('a[href="'+href+'"]')
            if(!link) return reject(new Error('导航入口不存在: '+href))
            const start=performance.now()
            link.click()
            const limit=setTimeout(()=>reject(new Error('导航未就绪: '+href)),30000)
            function frame(){
              const el=document.querySelector(selector)
              if(location.pathname===href && el?.getClientRects().length && getComputedStyle(el).visibility!=='hidden'){
                clearTimeout(limit)
                requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({start,end:performance.now()})))
              }else requestAnimationFrame(frame)
            }
            requestAnimationFrame(frame)
          }),{href,selector})
          await measure(page,trial+'/'+cycle+'/'+name,start,requests,end)
        }
      }
    } finally {await context.close()}
  }
} finally {await browser.close()}
