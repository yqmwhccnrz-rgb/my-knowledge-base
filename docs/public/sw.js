// 延用 v6：升级此 worker 时就地清理外壳缓存，不先删掉旧标签页仍可能使用的资源。
const CACHE = 'kb-cache-v6'
const OFFLINE = '/offline.html'
const PRECACHE = ['/offline.html', '/manifest.webmanifest', '/icon.svg']
const MEDIA_RE = /\.(m4a|mp3|wav|ogg|aac|flac|mp4|webm)$/i
const JS_TYPE = /^(?:application|text)\/(?:javascript|ecmascript)(?:\s*;|$)/i
const FRESH_TYPES = new Map([
  [OFFLINE, /^text\/html(?:\s*;|$)/i],
  ['/manifest.webmanifest', /^application\/(?:manifest\+json|json)(?:\s*;|$)/i],
  ['/icon.svg', /^image\/svg\+xml(?:\s*;|$)/i],
  ['/icon-192.png', /^image\/png(?:\s*;|$)/i],
  ['/icon-512.png', /^image\/png(?:\s*;|$)/i],
  ['/register-sw.js', JS_TYPE],
  ['/sw.js', JS_TYPE]
])
// 仅接纳真实构建外壳的四类内容哈希资源，不按文件后缀笼统匹配。
function shellPolicy(url) {
  if (url.origin !== self.location.origin || url.search) return
  const fresh = FRESH_TYPES.get(url.pathname)
  if (fresh) return { mime: fresh, offline: url.pathname === OFFLINE }
  const js = url.pathname.match(/^\/assets\/(?:chunks\/(framework|theme)|(app))\.[\w-]+\.js$/)
  if (js) return { family: js[1] || js[2], mime: JS_TYPE }
  if (/^\/assets\/style\.[\w-]+\.css$/.test(url.pathname))
    return { family: 'style', mime: /^text\/css(?:\s*;|$)/i }
}

async function cacheable(policy, response) {
  if (!response || response.status !== 200 || response.type !== 'basic' || response.redirected ||
      !policy.mime.test(response.headers.get('content-type') || '') ||
      /(?:^|,)\s*no-store\s*(?:,|$)/i.test(response.headers.get('cache-control') || '')) return false
  // 部署缺文件时服务器可能返回 200 的首页 HTML。离线页必须是真正的静态离线壳。
  return !policy.offline || (await response.clone().text()).includes('<title>离线 - 我的知识库</title>')
}

// 每类保留最近六次请求写入的独立哈希，额外保留最多两个已知仍在使用的旧版本。
// 四类硬上限 32 个文件；图标、manifest 与离线壳单独保留，不参与淘汰。
// SW 被浏览器回收后内存客户端映射会丢失，此时仍保留最近六个哈希供新旧页面交叠。
const RECENT_VERSIONS = 6
const ACTIVE_RESERVE = 2
const clientAssets = new Map()
let useOrder = 0
function rememberClient(id, family, url) {
  if (!id || !family) return
  const assets = clientAssets.get(id) || new Map()
  assets.set(family, { url, order: ++useOrder })
  clientAssets.delete(id)
  clientAssets.set(id, assets)
  // 客户端映射只涉及外壳 URL，不保存页面 URL、账号或学习数据。
  if (clientAssets.size > 64) clientAssets.delete(clientAssets.keys().next().value)
}
async function pruneShellCache(cache, verify = false) {
  try {
    const live = new Set((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).map(c => c.id))
    for (const id of clientAssets.keys()) if (!live.has(id)) clientAssets.delete(id)
  } catch { /* 无法枚举时只保护已有映射，仍有固定容量上限 */ }
  const groups = new Map()
  const stale = []
  // Cache.keys() 按写入顺序返回，哈希文件命中时不重复写入。
  for (const request of await cache.keys()) {
    const policy = shellPolicy(new URL(request.url))
    if (!policy) {
      stale.push(request)
      continue
    }
    if (verify) {
      try {
        if (!await cacheable(policy, await cache.match(request))) {
          stale.push(request)
          continue
        }
      } catch { /* 暂时读不到时不据此删除有效资源 */ }
    }
    if (!policy.family) continue
    const group = groups.get(policy.family) || []
    group.push(request)
    groups.set(policy.family, group)
  }
  for (const [family, requests] of groups) {
    const keep = new Set(requests.slice(-RECENT_VERSIONS).map(r => r.url))
    const active = new Map()
    for (const assets of clientAssets.values()) {
      const asset = assets.get(family)
      if (asset) active.set(asset.url, Math.max(asset.order, active.get(asset.url) || 0))
    }
    const reserved = requests.filter(r => !keep.has(r.url) && active.has(r.url))
      .sort((a, b) => active.get(b.url) - active.get(a.url)).slice(0, ACTIVE_RESERVE)
    for (const request of reserved) keep.add(request.url)
    stale.push(...requests.filter(r => !keep.has(r.url)))
  }
  // 删除失败留待下一次写入时继续清理，不使请求或 worker 升级失败。
  await Promise.allSettled(stale.map(r => cache.delete(r)))
}

// 缓存写入、验证后删除与清理串行执行，防止多个并行响应各自修剪同一份缓存。
// event.waitUntil 保证后台任务有执行时间，respondWith 不等待这些磁盘写入/清理。
let cacheQueue = Promise.resolve()
function enqueueCache(task) {
  cacheQueue = cacheQueue.then(task).catch(() => {})
  return cacheQueue
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // 缺失/被登录页代替的预缓存资源不覆盖已有离线壳；保留先前 worker。
    const resources = await Promise.all(PRECACHE.map(async path => {
      const response = await fetch(path, { cache: 'reload', credentials: 'same-origin' })
      if (!await cacheable(shellPolicy(new URL(path, self.location.origin)), response))
        throw new Error('无效的离线壳资源: ' + path)
      return [path, response]
    }))
    await Promise.all(resources.map(([path, response]) => cache.put(path, response)))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 旧命名空间仍清理；v6 已积累的旧哈希在本次激活就地缩减。
    try {
      const names = await caches.keys()
      await Promise.allSettled(names.filter(k => k.startsWith('kb-cache-') && k !== CACHE).map(k => caches.delete(k)))
    } catch { /* 缓存不可用时仍允许接管和联网阅读 */ }
    await enqueueCache(async () => pruneShellCache(await caches.open(CACHE), true))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function shellResponse(req, policy, clientId) {
  let cache, cached, maintenance
  try {
    cache = await caches.open(CACHE)
    const stored = await cache.match(req)
    if (await cacheable(policy, stored)) cached = stored
    else if (stored) {
      // 曾缓存错误 MIME 的旧条目不能被命中；串行复核避免删掉并发写入的有效响应。
      maintenance = enqueueCache(async () => {
        const existing = await cache.match(req)
        if (existing && !await cacheable(policy, existing)) await cache.delete(req)
      })
    }
  } catch { /* CacheStorage 出错时直接联网读取 */ }
  if (cached && policy.family) {
    rememberClient(clientId, policy.family, req.url)
    return { response: cached, maintenance }
  }
  let response
  try {
    response = await fetch(req)
  } catch {
    return { response: cached || Response.error(), maintenance }
  }
  try {
    if (cache && await cacheable(policy, response)) {
      const copy = response.clone()
      rememberClient(clientId, policy.family, req.url)
      maintenance = enqueueCache(async () => {
        try { await cache.put(req, copy) }
        finally {
          if (policy.family) await pruneShellCache(cache)
        }
      })
    }
  } catch { /* 验证或克隆失败也不影响原网络响应 */ }
  return { response, maintenance }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('Range')) return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // 后端 API 不缓存（也不接管请求）。
  if (url.pathname.startsWith('/api/') || MEDIA_RE.test(url.pathname)) return

  // 导航 HTML：网络优先但从不写缓存，离线只回落到已验证的静态离线壳。
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => {
      try {
        const fallback = await (await caches.open(CACHE)).match(OFFLINE)
        if (await cacheable(shellPolicy(new URL(OFFLINE, self.location.origin)), fallback)) return fallback
      } catch { /* 不返回私人页面或其他缓存 */ }
      return Response.error()
    }))
    return
  }

  // 笔记、全文索引、题库、附件、音视频和其余资源一律不进入离线缓存。
  const policy = shellPolicy(url)
  if (!policy) return
  const work = shellResponse(req, policy, event.clientId)
  event.respondWith(work.then(result => result.response))
  event.waitUntil(work.then(result => result.maintenance).catch(() => {}))
})
