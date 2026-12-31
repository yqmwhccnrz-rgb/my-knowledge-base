import { chromium } from 'playwright'
const base=process.argv[2], b=await chromium.launch()
try{
 for(let trial=1;trial<=2;trial++)for(const [route,selector] of [['/quiz.html','.quiz-card'],['/cpa-practice.html','.stem']]){
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
 try{
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1250000,uploadThroughput:625000})
 await p.goto(base,{waitUntil:'load'})
 await p.locator('.study-list a').first().waitFor()
 const start=await p.evaluate(route=>{const start=performance.now();document.querySelector('.kb-dock a[href="'+route+'"]').click();return start},route)
 await p.locator(selector).first().waitFor()
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const data=await p.evaluate(start=>({ms:Math.round(performance.now()-start),resources:performance.getEntriesByType('resource').filter(r=>r.startTime>=start).map(r=>({name:new URL(r.name).pathname.split('/').pop(),start:Math.round(r.startTime-start),end:Math.round(r.responseEnd-start),receive:Math.round(r.responseEnd-r.responseStart),raw:Math.round(r.decodedBodySize/1024),wire:Math.round(r.transferSize/1024)}))}),start)
 console.log(trial,route,JSON.stringify(data))
 }finally{await ctx.close()}
 }
}finally{await b.close()}
