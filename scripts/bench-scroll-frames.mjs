// Simulated Chromium phone; compare repeated scrolls and heavy chapter activation, no live user data.
// node scripts/bench-scroll-frames.mjs http://127.0.0.1:5192 [trials]
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
const base = process.argv[2] || 'http://127.0.0.1:5192'
const trials = Number(process.argv[3] || 3)
const browser = await chromium.launch({headless:true})
const wait = ms => new Promise(r=>setTimeout(r,ms))
const root = new URL('../docs/.vitepress/dist/',import.meta.url)
const notes = ['math','mltheory','interest']
const metricKeys = ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount','Nodes']
const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(m=>metricKeys.includes(m.name)).map(m=>[m.name,m.value]))
async function start(page,cdp) {
  const counters=await metrics(cdp)
  await page.evaluate(()=>{window.__bench.reset()})
  return counters
}
async function finish(page,cdp,before) {
  const after=await metrics(cdp)
  const stats=await page.evaluate(()=>window.__bench.finish())
  const delta=Object.fromEntries(Object.entries(after).map(([k,v])=>[k,Math.round((v-(before[k]??0))*(k.endsWith('Duration')?1000:1))]))
  return {...stats,...delta}
}
try {
  for(let trial=1;trial<=trials;trial++){
    for(const note of notes){
      const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',isMobile:true,hasTouch:true,serviceWorkers:'block'})
      try {
        const page=await context.newPage()
        await page.addInitScript(()=>{
          let active=false,start=0,last=0,frames=[],long=[],parser=[]
          new PerformanceObserver(list=>long.push(...list.getEntries().map(t=>[t.startTime,t.duration]))).observe({type:'longtask',buffered:true})
          const original=Element.prototype.insertAdjacentHTML
          Element.prototype.insertAdjacentHTML=function(position,html){
            const t=performance.now()
            try{return original.call(this,position,html)}
            finally{if(active&&this.matches('.kb-chapter-gap'))parser.push([html.length,Math.round(performance.now()-t)])}
          }
          function frame(t){
            if(active&&last)frames.push(t-last)
            last=t
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
          window.__bench={
            reset(){active=true;start=performance.now();last=0;frames=[];long=[];parser=[]},
            finish(){active=false;const sorted=[...frames].sort((a,b)=>a-b)
              const lt=long.filter(t=>t[0]>=start)
              return {duration:Math.round(performance.now()-start),frames:frames.length,p95:Math.round(sorted[Math.floor(sorted.length*.95)]??0),
                maxFrame:Math.round(sorted.at(-1)??0),over50:frames.filter(t=>t>50).length,long:lt.map(t=>Math.round(t[1])),
                parser,y:Math.round(scrollY),gaps:document.querySelectorAll('.kb-chapter-gap').length}
            }
          }
        })
        const cdp=await context.newCDPSession(page)
        await cdp.send('Performance.enable')
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1250000,uploadThroughput:625000})
        await page.goto(base+'/notes/'+note+'.html')
        await page.locator('.kb-dock').waitFor()
        if(process.env.KB_BENCH_CSS) await page.addStyleTag({content:process.env.KB_BENCH_CSS})
        await page.evaluate(()=>document.fonts.ready)
        // Measure actual wheel input and browser scrolling over the first several screens.
        await page.mouse.move(195,520)
        await wait(350)
        let before=await start(page,cdp)
        for(let n=0;n<18;n++){await page.mouse.wheel(0,520);await wait(110)}
        await wait(350)
        console.log(trial+'/'+note+'/scroll',JSON.stringify(await finish(page,cdp,before)))
        // Pick the biggest still-unloaded chapter by decompressed bytes. Same immutable static assets before/after.
        const available=await page.locator('.kb-chapter-gap').evaluateAll(els=>[...new Set(els.map(el=>el.dataset.kbFragment))])
        if(!available.length)continue
        const heavy=available.map(url=>({url,bytes:inflateRawSync(readFileSync(new URL(url.slice(1),root))).length})).sort((a,b)=>b.bytes-a.bytes)[0]
        const gap=page.locator('.kb-chapter-gap[data-kb-fragment="'+heavy.url+'"]').first()
        before=await start(page,cdp)
        await page.evaluate(url=>{
          const el=document.querySelector('.kb-chapter-gap[data-kb-fragment="'+url+'"]')
          el.scrollIntoView({block:'start',behavior:'instant'})
          el.querySelector('button').click()
        },heavy.url)
        await gap.waitFor({state:'detached',timeout:30000})
        await wait(300)
        console.log(trial+'/'+note+'/chapter',JSON.stringify({...heavy,...await finish(page,cdp,before)}))
      } finally { await context.close() }
    }
  }
} finally { await browser.close() }
