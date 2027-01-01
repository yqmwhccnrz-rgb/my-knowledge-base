import assert from 'node:assert/strict'
import { createDataLoad, DATA_IDLE_TIMEOUT_MS, readData } from '../docs/.vitepress/theme/useDataLoad.js'

const originalFetch = globalThis.fetch
const originalError = console.error
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const deferred = () => {
  let resolve
  const promise = new Promise(r => { resolve = r })
  return { promise, resolve }
}
const json = data => new Response(JSON.stringify(data), {headers:{'content-type':'application/json'}})
const opts = { idleMs:30, totalMs:250 }
assert.ok(DATA_IDLE_TIMEOUT_MS < 12_000)

try {
  // HTTP 请求一直不返回，且代理忽略取消时也不能让 loading 永远挂住。
  let firstSignal
  const first = deferred()
  globalThis.fetch = (_url, {signal}) => {
    firstSignal = signal
    return first.promise
  }
  await assert.rejects(readData('slow',opts), {name:'TimeoutError'})
  assert.ok(firstSignal.aborted)
  first.resolve(json(['旧数据']))

  // 响应头已返回、正文未完成同样受超时保护。
  let streamController, bodySignal
  globalThis.fetch = (_url, {signal}) => {
    bodySignal = signal
    return Promise.resolve(new Response(new ReadableStream({start(c){streamController=c}})))
  }
  await assert.rejects(readData('slow-body',opts), {name:'TimeoutError'})
  assert.ok(bodySignal.aborted)
  streamController.enqueue(new TextEncoder().encode('[]'))
  streamController.close()

  // 持续有字节到达的弱网：总下载时间超过空闲阈值也不会被误判；中文跨分块不损坏。
  const encoder = new TextEncoder()
  const bytes = encoder.encode('["你好，弱网"]')
  globalThis.fetch = async () => new Response(new ReadableStream({
    async start(c) {
      for (let i=0;i<bytes.length;i+=3) {
        c.enqueue(bytes.slice(i,i+3))
        await sleep(8)
      }
      c.close()
    }
  }))
  assert.deepEqual(await readData('steady', {idleMs:25,totalMs:300}), ['你好，弱网'])

  // 极慢滴答响应也有绝对上限，不允许无限续命。
  let dripController
  const stopDrip = setInterval(()=>dripController?.enqueue(encoder.encode(' ')),5)
  try {
    globalThis.fetch = async () => new Response(new ReadableStream({start(c){dripController=c}}))
    await assert.rejects(readData('drip',{idleMs:30,totalMs:45}), {name:'TimeoutError'})
  } finally {
    clearInterval(stopDrip)
    dripController.close()
  }

  // 旧版环境没有 ReadableStream 时，json() 的悬挂仍然超时。
  let canceledJson
  globalThis.fetch = async (_url, {signal}) => {
    canceledJson = signal
    return {ok:true,json:()=>new Promise(()=>{})}
  }
  await assert.rejects(readData('legacy',opts), {name:'TimeoutError'})
  assert.ok(canceledJson.aborted)
  const alreadyCanceled = new AbortController()
  alreadyCanceled.abort()
  globalThis.fetch = () => assert.fail('取消后不应发送网络请求')
  await assert.rejects(readData('canceled',{signal:alreadyCanceled.signal}), {name:'AbortError'})

  // 重试/离开页面时取消上次执行；故意让已取消的 fetch 最后返回，不能覆盖新结果/状态。
  const old = deferred(), received = []
  let calls = 0, oldSignal
  globalThis.fetch = (_url,{signal}) => {
    if (calls++ === 0) {oldSignal=signal;return old.promise}
    return Promise.resolve(json(['新数据']))
  }
  const loader = createDataLoad(async (request,signal) => {
    const rows = await request('bank',opts)
    if (!signal.aborted) received.push(rows[0])
  })
  const attempt = loader.retry()
  const retry = loader.retry()
  await retry
  await attempt
  assert.ok(oldSignal.aborted)
  assert.equal(loader.ready.value,true)
  old.resolve(json(['过时数据']))
  await sleep(0)
  assert.deepEqual(received,['新数据'])

  // 一次加载中多个请求并行，任一失败应取消其他请求，然后允许手动重试。
  let siblingSignal
  let fail = true
  globalThis.fetch = (url,{signal}) => {
    if (!fail) return Promise.resolve(json([url]))
    if (url.includes('index')) return Promise.resolve(new Response('',{status:503}))
    siblingSignal=signal
    return new Promise(()=>{})
  }
  console.error = () => {}
  const parallel = createDataLoad(async request => {
    await Promise.all([request('index',opts),request('subjects',opts)])
  })
  await parallel.retry()
  assert.ok(siblingSignal.aborted)
  assert.equal(parallel.failed.value,true)
  assert.equal(parallel.ready.value,false)
  fail=false
  await parallel.retry()
  assert.equal(parallel.failed.value,false)
  assert.equal(parallel.ready.value,true)

  let disposedSignal
  const late = deferred()
  globalThis.fetch = (_url,{signal}) => { disposedSignal=signal;return late.promise }
  const disposed = createDataLoad(async request => { await request('unmount',opts); assert.fail('取消后不可续写') })
  const pending = disposed.retry()
  disposed.cancel()
  assert.ok(disposedSignal.aborted)
  await pending
  late.resolve(json([]))
  assert.equal(disposed.ready.value,false)
  assert.equal(disposed.failed.value,false)
} finally {
  globalThis.fetch = originalFetch
  console.error = originalError
}
console.log('弱网无响应/正文停滞、持续传输、绝对超时、取消旧请求、并发失败与重试通过')

// 只复用成功通过调用方校验的公开静态数据；失败、取消及超过上限的数据不得进入缓存。
{
  const { withStudyData } = await import('../docs/.vitepress/theme/useDataLoad.js')
  const run = (name, fn = rows => rows, signal = new AbortController().signal) =>
    withStudyData(signal, async request => fn(await request(name)))
  let count = 0
  try {
    globalThis.fetch = async () => { count++; return json(['有效数据']) }
    await assert.rejects(run('questions-cpa-Test', () => { throw Error('invalid index') }))
    await run('questions-cpa-Test')
    assert.equal(count, 2)
    await run('questions-cpa-Test')
    assert.equal(count, 2)
    await assert.rejects(run('questions-cpa-Test', () => { throw Error('invalid cached data') }))
    await run('questions-cpa-Test')
    assert.equal(count, 3)
    const controller = new AbortController()
    await run('questions-general-Cancel', () => controller.abort(), controller.signal)
    await run('questions-general-Cancel')
    assert.equal(count, 5)
    // 非公开题库不缓存。
    await run('private-user')
    await run('private-user')
    assert.equal(count, 7)
    // 个数限制：旧数据淘汰，最近使用的仍可复用。
    for (let i=0; i<12; i++) await run('questions-general-Test'+i)
    await run('questions-general-Test11')
    assert.equal(count, 19)
    await run('questions-cpa-Test')
    assert.equal(count, 20)
    // 字节限制：单个超大文件永不缓存；多个大文件触发 LRU 淘汰。
    globalThis.fetch = async () => { count++; return json(['x'.repeat(5*1024*1024)]) }
    await run('questions-general-Huge')
    await run('questions-general-Huge')
    assert.equal(count, 22)
    globalThis.fetch = async () => { count++; return json(['x'.repeat(2*1024*1024)]) }
    await run('questions-general-Big1')
    await run('questions-general-Big2')
    await run('questions-general-Big1')
    assert.equal(count, 25)
  } finally { globalThis.fetch = originalFetch }
}
console.log('学习数据缓存复用、校验失败、取消、公开数据限制、数量与字节上限通过')

// 普通小批次享有独立的数量配额，10题组不会挤掉已访问的其他学习页。
{
  const { withStudyData } = await import('../docs/.vitepress/theme/useDataLoad.js')
  const run = name => withStudyData(new AbortController().signal, request => request(name))
  const urls = []
  try {
    globalThis.fetch = async url => { urls.push(url); return json(['分片数据']) }
    await run('questions-cpa-Quota')
    await run('reading-phrase')
    for (let i=0;i<25;i++) await run('questions-general-Quota-b'+i)
    const before=urls.length
    await run('questions-cpa-Quota')
    await run('reading-phrase')
    await run('questions-general-Quota-b24')
    assert.equal(urls.length,before)
    await run('questions-general-Quota-b0')
    assert.equal(urls.length,before+1)
  } finally { globalThis.fetch=originalFetch }
}
console.log('普通小批次独立24项配额、跨学习页复用与批次LRU通过')

// Only an actual missing asset or same-origin SPA HTML can opt into old-bank compatibility.
// Sign-in redirects and general network errors must remain failures.
{
  const { MissingStudyAsset } = await import('../docs/.vitepress/theme/useDataLoad.js')
  try {
    globalThis.fetch = async () => new Response('not found',{status:404})
    await assert.rejects(readData('missing'), MissingStudyAsset)
    globalThis.fetch = async () => new Response('<html></html>',{headers:{'Content-Type':'text/html'}})
    await assert.rejects(readData('missing'), MissingStudyAsset)
    globalThis.fetch = async () => ({ok:true,status:200,redirected:true,headers:new Headers({'Content-Type':'text/html'}),json:async()=>{throw new SyntaxError('sign in')}})
    await assert.rejects(readData('login'), error => !(error instanceof MissingStudyAsset))
    globalThis.fetch = async () => new Response('unavailable',{status:503})
    await assert.rejects(readData('unavailable'), error => !(error instanceof MissingStudyAsset) && error.message.includes('503'))
  } finally { globalThis.fetch = originalFetch }
  console.log('新分片缺失兼容与登录跳转、503 区分通过')
}

// 真实导航并行请求由目标页接管：无重复、未校验不入缓存、取消/失败不污染。
{
  const { startNavigationData, cancelNavigationData, withStudyData } = await import('../docs/.vitepress/theme/useDataLoad.js')
  const paths = [], signals = []
  const key = '/quiz.html'
  const request = (name, route, controller = new AbortController()) =>
    withStudyData(controller.signal, read=>read(name), route)
  try {
    globalThis.fetch = async (url,{signal}) => {paths.push(url);signals.push(signal);return json(['early'])}
    startNavigationData(key,['questions-general-Nav1','private-user'])
    startNavigationData(key,['questions-general-Nav1'])
    assert.equal(paths.length,1)
    assert.deepEqual(await request('questions-general-Nav1',key),['early'])
    assert.equal(paths.length,1)
    startNavigationData(key,['questions-general-Nav1'])
    assert.equal(paths.length,1)
    // 目的地不匹配时不认领；切走取消尚未接管的请求，不发布旧响应。
    startNavigationData(key,['questions-general-Nav2'])
    startNavigationData('/reading.html',['questions-general-Nav3'])
    assert.ok(signals[1].aborted)
    cancelNavigationData()
    assert.ok(signals[2].aborted)
    await request('questions-general-Nav2',key)
    assert.equal(paths.length,4)
    // 预先完成的错误交给组件自己的失败处理，再次重试实际发请求。
    globalThis.fetch=async()=>{paths.push('failure');return new Response('',{status:503})}
    startNavigationData(key,['questions-general-NavFail'])
    await assert.rejects(request('questions-general-NavFail',key),/503/)
    assert.equal(paths.length,5)
    globalThis.fetch=async()=>{paths.push('retry');return json(['retry'])}
    assert.deepEqual(await request('questions-general-NavFail',key),['retry'])
    assert.equal(paths.length,6)
    // 接管后，导航取消不能中断目标组件；组件自己的取消仍可立即停止请求。
    const pending=deferred()
    globalThis.fetch=(_url,{signal})=>{signals.push(signal);return pending.promise}
    startNavigationData(key,['questions-general-NavClaim'])
    const controller=new AbortController()
    const claimed=request('questions-general-NavClaim',key,controller)
    cancelNavigationData()
    assert.equal(signals.at(-1).aborted,false)
    controller.abort()
    await assert.rejects(claimed,{name:'AbortError'})
    assert.equal(signals.at(-1).aborted,true)
    pending.resolve(json(['late']))
  } finally {
    cancelNavigationData()
    globalThis.fetch=originalFetch
  }
}
console.log('导航数据提前并行、单次接管、取消、失败及重试通过')
