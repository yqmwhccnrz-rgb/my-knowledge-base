import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = file => readFileSync(new URL('../docs/public/' + file, import.meta.url), 'utf8')
const listeners = {}
const origin = 'https://example.pages.dev'
const absolute = path => new URL(typeof path === 'string' ? path : path.url, origin).href
const js = 'application/javascript'
const body = '<title>离线 - 我的知识库</title><p>离线</p>'
const privateHtml = '<title>我的知识库</title><p>私人内容</p>'
function basic(text, type = js, { status = 200, redirected = false, headers = {} } = {}) {
  const make = () => {
    const response = new Response(text, {status, headers:{'content-type':type, ...headers}})
    Object.defineProperties(response, {
      type: {value:'basic'},
      redirected: {value:redirected},
      clone: {value:make}
    })
    return response
  }
  return make()
}
const entries = new Map()
let failOpen = false, failMatch = false, failPut = false, failDelete = false, putGate
const cache = {
  async keys() { return [...entries.keys()].map(url => new Request(url)) },
  async match(request) {
    if (failMatch) { failMatch = false; throw Error('模拟缓存读取失败') }
    return entries.get(absolute(request))?.clone()
  },
  async put(request, response) {
    if (putGate) await putGate
    if (failPut) { failPut = false; throw Error('模拟配额不足') }
    const url = absolute(request)
    entries.delete(url)
    entries.set(url, response.clone())
  },
  async delete(request) {
    if (failDelete) { failDelete = false; throw Error('模拟缓存删除失败') }
    return entries.delete(absolute(request))
  }
}
const cached = path => entries.has(absolute(path))
const cachedText = async path => (await cache.match(path))?.text()
const paths = () => [...entries.keys()].map(url => new URL(url).pathname)
const deleted = []
const liveClients = new Set()
let claimed = 0, skipped = 0, offline = false
const self = {
  location: new URL(origin),
  addEventListener(name, handler) { listeners[name] = handler },
  clients: {
    async claim() { claimed++ },
    async matchAll() { return [...liveClients].map(id => ({id})) }
  },
  async skipWaiting() { skipped++ }
}
const responses = new Map()
const network = []
const fetch = async request => {
  const url = absolute(request)
  network.push(url)
  if (offline) throw Error('模拟断网')
  if (responses.has(url)) return responses.get(url)()
  const path = new URL(url).pathname
  if (path === '/offline.html') return basic(body, 'text/html')
  if (path === '/manifest.webmanifest') return basic('{}', 'application/manifest+json')
  if (path.endsWith('.svg')) return basic('<svg/>', 'image/svg+xml')
  if (path.endsWith('.css')) return basic('body{}', 'text/css')
  return basic('network:' + path)
}
runInNewContext(source('sw.js'), {
  self, URL, Response, fetch,
  caches: {
    keys: async () => ['kb-cache-v5', 'kb-cache-v6', 'unrelated'],
    delete: async key => deleted.push(key),
    open: async key => {
      assert.equal(key,'kb-cache-v6')
      if (failOpen) { failOpen = false; throw Error('模拟缓存不可用') }
      return cache
    }
  }
})
async function lifecycle(name) {
  let work
  listeners[name]({ waitUntil(promise) { work = promise } })
  await work
}
function dispatch(path, { clientId = '', mode = 'same-origin', headers = {}, method = 'GET' } = {}) {
  const request = { url: absolute(path), method, mode, headers: new Headers(headers) }
  let response
  const pending = []
  listeners.fetch({
    request, clientId,
    respondWith(promise) { response = promise },
    waitUntil(promise) { pending.push(promise) }
  })
  return { response, done: async () => { await Promise.all(pending) } }
}
async function read(path, options) {
  const {response, done} = dispatch(path, options)
  assert.ok(response, path)
  try { return await response }
  finally { await done() }
}

// 安装时若部署缺文件而返回首页 200，不能覆盖已有离线壳。
await cache.put('/offline.html', basic(body, 'text/html'))
responses.set(absolute('/offline.html'), () => basic(privateHtml,'text/html'))
await assert.rejects(lifecycle('install'), /无效的离线壳资源/)
assert.equal(await cachedText('/offline.html'),body)
assert.equal(skipped,0)
responses.delete(absolute('/offline.html'))
await lifecycle('install')
assert.equal(skipped,1)
assert.ok(cached('/manifest.webmanifest') && cached('/icon.svg'))

// 模拟过去20次部署，每类都留下了旧外壳。激活就地保留最后六个版本。
const shellPaths = (i) => [
  '/assets/app.v'+i+'.js',
  '/assets/style.v'+i+'.css',
  '/assets/chunks/framework.v'+i+'.js',
  '/assets/chunks/theme.v'+i+'.js'
]
for (let i=0; i<20; i++) for (const path of shellPaths(i))
  await cache.put(path, await fetch(path))
// 曾经宽松路径/类型匹配留下的异常条目及查询变体须清除。
await cache.put('/assets/app.bad.js', basic(privateHtml, 'text/html'))
await cache.put('/assets/app.query.js?v=1', basic('query'))
await cache.put('/notes/offline.html', basic(privateHtml,'text/html'))
await cache.put('/data/questions-cpa.json', basic('private','application/json'))
await lifecycle('activate')
assert.deepEqual(deleted, ['kb-cache-v5'])
assert.equal(claimed,1)
assert.equal(paths().filter(p => p.startsWith('/assets/')).length,24)
for (let i=0; i<20; i++) for (const path of shellPaths(i)) assert.equal(cached(path),i>=14,path)
for (const path of ['/assets/app.bad.js','/assets/app.query.js?v=1','/notes/offline.html','/data/questions-cpa.json'])
  assert.ok(!cached(path),path)
assert.ok(cached('/offline.html') && cached('/manifest.webmanifest') && cached('/icon.svg'))

// 活跃旧标签页仍在使用的哈希获得有上限的额外保留。
liveClients.add('old-tab')
liveClients.add('new-tab')
await read('/assets/app.v14.js',{clientId:'old-tab'})
await Promise.all(Array.from({length:20}, (_, i) => read('/assets/app.new'+i+'.js',{clientId:'new-tab'})))
const apps = () => paths().filter(p => p.startsWith('/assets/app.'))
assert.equal(apps().length,7) // 最近六个 + 旧标签页正在使用的一个
assert.ok(cached('/assets/app.v14.js'))
for(let i=0;i<20;i++) assert.equal(cached('/assets/app.new'+i+'.js'),i>=14)
liveClients.delete('old-tab')
await read('/assets/app.new20.js',{clientId:'new-tab'})
assert.equal(apps().length,6)
assert.ok(!cached('/assets/app.v14.js'))
assert.ok(cached('/assets/app.new20.js'))

// 即使十二个标签页同时使用不同旧哈希，也只保留最近6个+最多2个活跃旧版。
for(let i=0;i<12;i++) {
  liveClients.add('active'+i)
  await read('/assets/app.active'+i+'.js',{clientId:'active'+i})
}
assert.equal(apps().length,8)
for(let i=0;i<12;i++) assert.equal(cached('/assets/app.active'+i+'.js'),i>=4)
for(let i=0;i<12;i++) liveClients.delete('active'+i)
await read('/assets/app.last.js',{clientId:'new-tab'})
assert.equal(apps().length,6)
assert.ok(cached('/assets/app.last.js'))


// 私人数据、HTML、音频、其他 origin、带 Range、查询变体不写缓存。
for (const path of ['/api/favorites', '/data/questions-cpa.json', '/data/questions-cpa-index.json', '/data/questions-cpa-Accounting.json',
  '/assets/notes_math.md.hash.js', '/assets/chunks/@localSearchIndexroot.hash.js', '/assets/search/hash.bin',
  '/listening/c1-01.m4a', '/dictation/001.m4a', '/notes/offline.html', '/notes/icon.svg',
  '/assets/app.fake.html', '/assets/app.hash.js?v=23', 'https://other.example/assets/app.hash.js']) {
  assert.equal(dispatch(path).response,undefined,path)
}
assert.equal(dispatch('/assets/app.partial.js',{headers:{Range:'bytes=0-10'}}).response,undefined)
assert.equal(dispatch('/assets/app.post.js',{method:'POST'}).response,undefined)
responses.set(absolute('/notes/math.html'),()=>basic(privateHtml,'text/html'))
assert.equal(await (await read('/notes/math.html',{mode:'navigate'})).text(),privateHtml)
assert.ok(!cached('/notes/math.html'))
offline=true
assert.equal(await (await read('/notes/math.html',{mode:'navigate'})).text(),body)
assert.equal(await (await read('/assets/app.last.js',{clientId:'new-tab'})).text(),'network:/assets/app.last.js')
offline=false

// 404、200 HTML 回退、重定向或 no-store 响应不得进入外壳缓存。
const invalid = [
  ['missing',()=>basic('404',js,{status:404})],
  ['fallback',()=>basic(privateHtml,'text/html')],
  ['redirected',()=>basic('redirected',js,{redirected:true})],
  ['private',()=>basic('private',js,{headers:{'cache-control':'private, no-store'}})]
]
for (const [name,response] of invalid) {
  const path = '/assets/app.'+name+'.js'
  responses.set(absolute(path),response)
  await read(path)
  assert.ok(!cached(path),path)
}
// 即便旧 worker 在更新交叠时又写入错误 HTML，新 worker 也不能命中它。
await cache.put('/assets/app.invalidcached.js', basic(privateHtml,'text/html'))
responses.set(absolute('/assets/app.invalidcached.js'),()=>basic('missing',js,{status:404}))
assert.equal((await read('/assets/app.invalidcached.js')).status,404)
assert.ok(!cached('/assets/app.invalidcached.js'))

// 磁盘写入、清理慢或失败也不阻塞网络响应；后续写入还能继续修剪。
let unblockPut
putGate = new Promise(resolve => {unblockPut=resolve})
const slow = dispatch('/assets/app.slow.js')
try {
  const response = await Promise.race([slow.response,new Promise((_,reject)=>setTimeout(()=>reject(Error('缓存维护阻塞网络')),500))])
  assert.equal(await response.text(),'network:/assets/app.slow.js')
  assert.ok(!cached('/assets/app.slow.js'))
} finally {
  unblockPut()
  putGate=null
}
await slow.done()
assert.ok(cached('/assets/app.slow.js'))
failPut=true
assert.equal(await (await read('/assets/app.failput.js')).text(),'network:/assets/app.failput.js')
assert.ok(!cached('/assets/app.failput.js'))
failDelete=true
assert.equal(await (await read('/assets/app.faildelete.js')).text(),'network:/assets/app.faildelete.js')
await read('/assets/app.recover.js')
assert.equal(apps().length,6)
assert.ok(cached('/assets/app.recover.js'))
failOpen=true
assert.equal(await (await read('/assets/app.failopen.js')).text(),'network:/assets/app.failopen.js')
failMatch=true
assert.equal(await (await read('/assets/app.failmatch.js')).text(),'network:/assets/app.failmatch.js')

// 不带哈希的离线壳资源网络优先，断网可使用上一份合法响应。
responses.set(absolute('/icon.svg'),()=>basic('<svg>new</svg>','image/svg+xml'))
assert.equal(await (await read('/icon.svg')).text(),'<svg>new</svg>')
offline=true
assert.equal(await (await read('/icon.svg')).text(),'<svg>new</svg>')
offline=false
assert.ok(cached('/offline.html') && cached('/manifest.webmanifest') && cached('/icon.svg'))
let page = 'quiz'
let reloads = 0
const serviceWorker = {
  controller: {},
  register: async () => ({ addEventListener() {} }),
  addEventListener: self.addEventListener
}
runInNewContext(source('register-sw.js'), {
  navigator: { serviceWorker }, window: { addEventListener: self.addEventListener, location: { reload() { reloads++ } } },
  location: { hostname: self.location.hostname },
  document: { querySelector: selector => selector.split(', ').includes('.' + page) }
})
listeners.load()
await new Promise(resolve => setImmediate(resolve))
for (page of ['quiz', 'cpa-practice', 'rd', 'dict-wrap', 'listen']) {
  listeners.controllerchange()
  assert.equal(reloads, 0, page)
}
page = 'study-home'
listeners.controllerchange()
listeners.controllerchange()
assert.equal(reloads, 1)
console.log('SW 缓存 20 次部署淘汰、活跃旧版容量上限、并发/失败、离线壳与练习页更新保护通过')
