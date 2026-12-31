import { test, expect } from '@playwright/test'
import { DATA_IDLE_TIMEOUT_MS } from '../docs/.vitepress/theme/useDataLoad.js'

test.beforeEach(async ({page}) => {
  await page.route('**/api/favorites', route => route.fulfill({json:[]}))
})

// 浏览器内故意模拟忽略 AbortSignal 的网络代理。首次请求悬挂在响应头或正文，
// 超时后再发正常请求；旧响应最后才释放，不能清空当前已恢复题目。
async function stallOnce(page, path, body) {
  await page.addInitScript(({path,body}) => {
    const original = window.fetch.bind(window)
    const state = window.kbStallTest = { requests:0, aborted:0, released:false }
    window.fetch = (input,options) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.href)
      if (url.pathname !== path) return original(input,options)
      state.requests++
      if (state.requests !== 1) return original(input, options)
      options?.signal?.addEventListener('abort',()=>state.aborted++,{once:true})
      if (!body) {
        return new Promise(resolve => {
          state.release = () => {
            state.released = true
            resolve(new Response('[]',{headers:{'Content-Type':'application/json'}}))
          }
        })
      }
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          state.release = () => {
            state.released = true
            controller.enqueue(new TextEncoder().encode('[]'))
            controller.close()
          }
        }
      }),{headers:{'Content-Type':'application/json'}}))
    }
  },{path,body})
  await page.clock.install()
}

for (const item of [
  {title:'普通刷题按章',url:'/quiz.html?subject=Math&chapter=1',path:'/data/questions-general-Math.json',root:'.quiz',result:'.quiz-card'},
  {title:'CPA 索引',url:'/cpa-practice.html?subject=Accounting',path:'/data/questions-cpa-index.json',root:'.cpa-practice',result:'.stem'},
  {title:'CPA 分批正文',url:'/cpa-practice.html?subject=Accounting',path:'/data/questions-cpa-Accounting-b0.json',root:'.cpa-practice',result:'.stem',body:true},
  {title:'英语阅读',url:'/reading.html',path:'/data/reading-phrase.json',root:'.rd',result:'.rd-badge'},
  {title:'英语听力正文',url:'/listening.html',path:'/data/listening-0-0.json',root:'.listen',result:'.listen-card',body:true},
  {title:'英语听写',url:'/reading.html',path:'/data/dictation.json',root:'.dict-wrap',result:'.dict-card',dictation:true}
]) {
  test(item.title+'弱网超时原页重试且不受迟到响应影响',async({page})=>{
    await stallOnce(page,item.path,Boolean(item.body))
    await page.goto(item.url)
    if (item.dictation) await page.getByText('听写训练',{exact:true}).click()
    await expect.poll(()=>page.evaluate(()=>window.kbStallTest?.requests)).toBe(1)
    // 加速浏览器计时器，但使用实际页面的 10 秒无进度阈值。
    await page.clock.fastForward(DATA_IDLE_TIMEOUT_MS + 100)
    const root = page.locator(item.root)
    const retry = root.getByRole('button',{name:'重试',exact:true})
    await expect(root.getByRole('alert')).toContainText('加载失败')
    expect(await page.evaluate(()=>window.kbStallTest.aborted)).toBe(1)
    await retry.click()
    const result = root.locator(item.result).first()
    await expect(result).toBeVisible()
    const before = await result.innerText()
    expect(await page.evaluate(()=>window.kbStallTest.requests)).toBe(2)
    await page.evaluate(()=>window.kbStallTest.release())
    await page.clock.runFor(100)
    expect(await result.innerText()).toBe(before)
    await expect(retry).toHaveCount(0)
    expect((await page.pageErrors()).map(e=>e.message)).toEqual([])
  })
}
