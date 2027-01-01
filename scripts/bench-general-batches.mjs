// 模拟手机从原首页入口进入普通全科刷题，固定随机序列，比较5/10题在两个网络条件下的真实首组呈现时间。
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5192'
const trials = Number(process.argv[3] || 3)
const browser = await chromium.launch()
try {
  for (const [network, latency, downloadThroughput] of [['normal',60,1250000], ['slow',180,250000]]) {
    for (const size of [5,10]) for (let trial=1;trial<=trials;trial++) {
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
      try {
        const page=await context.newPage()
        await page.addInitScript(size=>{
          let seed=123456789
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
          sessionStorage.setItem('quiz-v1:filters',JSON.stringify(['all',null,size,'all','practice']))
        }, size)
        const cdp=await context.newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput,uploadThroughput:125000})
        await page.goto(base,{waitUntil:'load'})
        await page.locator('.kb-dock').waitFor()
        const {start,end}=await page.evaluate(size=>new Promise((resolve,reject)=>{
          const start=performance.now()
          document.querySelector('.kb-dock a[href="/quiz.html"]').click()
          const timeout=setTimeout(()=>reject(Error('quiz not ready')),30000)
          function frame(){
            const cards=document.querySelectorAll('.quiz-card')
            if(location.pathname==='/quiz.html'&&cards.length===size&&cards[0].getClientRects().length){
              clearTimeout(timeout)
              requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({start,end:performance.now()})))
            }else requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        }),size)
        const value=await page.evaluate(({start,end})=>{
          const net=performance.getEntriesByType('resource').filter(r=>r.startTime>=start&&r.responseEnd<=end&&new URL(r.name).origin===location.origin)
          const data=net.filter(r=>new URL(r.name).pathname.startsWith('/data/questions-general-')&&!r.name.includes('questions-general-index'))
          return {ms:Math.round(end-start),wireKB:Math.round(net.reduce((s,r)=>s+r.transferSize,0)/1024),bodyKB:Math.round(data.reduce((s,r)=>s+r.transferSize,0)/1024),rawBodyKB:Math.round(data.reduce((s,r)=>s+r.decodedBodySize,0)/1024),requests:data.map(r=>new URL(r.name).pathname.split('/').pop()),ids:JSON.parse(sessionStorage.getItem('quiz-v1:v3:'+JSON.stringify(['all',null,document.querySelectorAll('.quiz-card').length,'all','practice']))).ids}
        },{start,end})
        console.log(network,size,trial,JSON.stringify(value))
      } finally { await context.close() }
    }
  }
} finally { await browser.close() }
