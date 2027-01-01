import { onBeforeUnmount, onMounted, ref } from 'vue'

// 弱网持续有数据时允许下载，10 秒没有响应/新字节才提示重试；避免慢速流无限悬挂。
export const DATA_IDLE_TIMEOUT_MS = 10_000
export const DATA_TOTAL_TIMEOUT_MS = 60_000

// 只缓存公开静态题库；不保存用户数据，不预取，不跨页面刷新持久化。
const studyCache = new Map()
const payloadBytes = new WeakMap()
const MAX_CACHE_BYTES = 4 * 1024 * 1024
const MAX_CACHE_ENTRIES = 12
// 独立给普通练习小批次留出名额，避免10题组挤掉CPA/英语/注册表等缓存。
const MAX_GENERAL_BATCH_ENTRIES = 24
const isGeneralBatch = name => /^questions-general-[\w-]+-b\d+$/.test(name)
let cacheBytes = 0
const cacheable = name => /^(?:subjects|questions-general(?:-[\w-]+)?|questions-cpa-[\w-]+|reading-(?:phrase|reading|writing|translation|phrasebook|longsentence)|listening-(?:index|\d+-\d+)|dictation)$/.test(name)
function forget(name, expected) {
  const entry = studyCache.get(name)
  if (entry && (!expected || entry.data === expected)) {
    cacheBytes -= entry.bytes
    studyCache.delete(name)
  }
}
// 调用方跨索引校验发现错误时，同时淘汰已缓存的旧正文。
export function discardStudyData(name, expected) { forget(name, expected) }

function remember(name, data) {
  const bytes = payloadBytes.get(data)
  if (!bytes || bytes > MAX_CACHE_BYTES) return
  forget(name)
  studyCache.set(name, {data, bytes})
  cacheBytes += bytes
  const batch = isGeneralBatch(name)
  const matching = [...studyCache.keys()].filter(key => isGeneralBatch(key) === batch)
  const limit = batch ? MAX_GENERAL_BATCH_ENTRIES : MAX_CACHE_ENTRIES
  while (matching.length > limit) forget(matching.shift())
  while (cacheBytes > MAX_CACHE_BYTES) forget(studyCache.keys().next().value)
}

// 路由真实开始时先取确定需要的数据，与入口/组件脚本并行。
// 尚未被目标页面接管的请求最多存活 12 秒，不进入已验证缓存。
let navigation = null
export function cancelNavigationData() {
  const previous = navigation
  navigation = null
  if (!previous) return
  clearTimeout(previous.timer)
  for (const entry of previous.entries.values()) entry.controller.abort()
}
export function startNavigationData(key, names) {
  if (navigation?.key === key) return
  cancelNavigationData()
  if (!names.length) return
  const entries = new Map()
  for (const name of new Set(names)) {
    if (!cacheable(name) || studyCache.has(name)) continue
    const controller = new AbortController()
    // 包装失败为结果，避免组件尚未挂载时出现未处理拒绝。
    const promise = readData(name, {signal:controller.signal}).then(data=>({data}), error=>({error}))
    entries.set(name, {controller,promise})
  }
  if (!entries.size) return
  const current = {key,entries,timer:setTimeout(()=>{
    if (navigation === current) cancelNavigationData()
  },12_000)}
  navigation = current
}
function navigationRead(key, name, signal) {
  if (!key || navigation?.key !== key) return null
  const entry = navigation.entries.get(name)
  if (!entry) return null
  navigation.entries.delete(name)
  if (!navigation.entries.size) cancelNavigationData() // 已接管的请求不再归导航所有。
  const abort = () => entry.controller.abort()
  if (signal?.aborted) abort()
  else signal?.addEventListener('abort',abort,{once:true})
  return entry.promise.then(result=>{
    if (signal?.aborted) throw canceledError(name)
    if ('error' in result) throw result.error
    return result.data
  }).finally(()=>signal?.removeEventListener('abort',abort))
}

// 已验证的预取结果只在实际被选中时进入跨页面缓存。
export function publishStudyData(name, data) {
  if (cacheable(name)) remember(name, data)
}

// 等组件完成自己的结构/一致性校验才发布；取消或失败的数据不能污染下次加载。
export async function withStudyData(signal, load, navigationKey = null) {
  const staged = new Map(), hits = new Map()
  try {
    const result = await load(async (name, options) => {
      if (signal?.aborted) throw canceledError(name)
      if (!cacheable(name)) return readData(name, {...options, signal})
      const entry = studyCache.get(name)
      if (entry) {
        studyCache.delete(name)
        studyCache.set(name, entry)
        hits.set(name, entry.data)
        return entry.data
      }
      const data = await (navigationRead(navigationKey, name, signal) ?? readData(name, {...options, signal}))
      if (!signal?.aborted) staged.set(name, data)
      return data
    })
    if (!signal?.aborted) for (const [name, data] of staged) remember(name, data)
    return result
  } catch (error) {
    if (!signal?.aborted) for (const [name, data] of hits) forget(name, data)
    throw error
  }
}

function canceledError(name, kind = 'AbortError') {
  const error = new Error(name + (kind === 'TimeoutError' ? ': 加载超时' : ': 请求已取消'))
  error.name = kind
  return error
}

export class MissingStudyAsset extends Error {
  constructor(name) { super(name + ': 静态文件尚不可用'); this.name = 'MissingStudyAsset' }
}

export async function readData(name, {
  signal, idleMs = DATA_IDLE_TIMEOUT_MS, totalMs = DATA_TOTAL_TIMEOUT_MS, priority
} = {}) {
  if (signal?.aborted) throw canceledError(name)
  const controller = new AbortController()
  let idleTimer, totalTimer, cancelReason
  let rejectCanceled
  const canceled = new Promise((_, reject) => { rejectCanceled = reject })
  function cancel(kind) {
    if (controller.signal.aborted) return
    cancelReason = canceledError(name, kind)
    rejectCanceled(cancelReason)
    controller.abort()
  }
  const onAbort = () => cancel('AbortError')
  signal?.addEventListener('abort', onAbort, { once:true })
  function checkCanceled() {
    if (controller.signal.aborted) throw cancelReason
  }
  function progress() {
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => cancel('TimeoutError'), idleMs)
  }
  async function load() {
    const response = await fetch('/data/' + name + '.json', { signal:controller.signal, ...(priority ? {priority} : {}) })
    checkCanceled()
    // 部署切换时旧版本可能尚无新分片；SPA 回退 HTML 也不是题库。
    // 登录跳转绝不是缺失文件，不能用兼容分支掩盖访问控制或其他 HTTP 错误。
    if (!response.redirected && ([404, 410].includes(response.status) || (response.ok &&
        response.headers?.get('content-type')?.includes('text/html')))) throw new MissingStudyAsset(name)
    if (!response.ok) throw new Error(name + ': HTTP ' + response.status)
    progress() // 已收到响应头，继续监督正文下载，而非只监督 fetch 返回。
    let data, bytes = 0
    if (response.body?.getReader) {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let text = ''
      try {
        for (;;) {
          const { value, done } = await reader.read()
          checkCanceled()
          if (done) break
          if (!value?.length) continue
          progress()
          bytes += value.length
          text += decoder.decode(value, { stream:true })
        }
        data = JSON.parse(text + decoder.decode())
      } finally { reader.releaseLock() }
    } else {
      data = await response.json()
      checkCanceled()
    }
    if (name !== 'reading' && !Array.isArray(data)) throw new TypeError(name)
    if (bytes && data && typeof data === 'object') payloadBytes.set(data, bytes)
    return data
  }
  progress()
  totalTimer = setTimeout(() => cancel('TimeoutError'), totalMs)
  try {
    // 即使网络代理/测试替身忽略 AbortSignal，也让失败/取消即时退出；
    // 原迟到响应不可能再作为本次成功值返回。
    return await Promise.race([load(), canceled])
  } finally {
    clearTimeout(idleTimer)
    clearTimeout(totalTimer)
    signal?.removeEventListener('abort', onAbort)
  }
}

// 独立执行代次只允许最后一次请求更新 ready/failed，并取消上一轮及同轮失败的并发请求。
// 回调使用传入的 scoped readData；若在 await 后更新组件状态，同时核对 signal.aborted。
export function createDataLoad(load, {reuseStudyData = false, navigationPage = null} = {}) {
  const ready = ref(false)
  const failed = ref(false)
  let active = null
  function cancel() {
    const old = active
    active = null
    old?.abort()
  }
  async function retry() {
    cancel()
    const attempt = new AbortController()
    active = attempt
    ready.value = false
    failed.value = false
    try {
      if (reuseStudyData) {
        const key = navigationPage && typeof location !== 'undefined' && location.pathname.endsWith('/' + navigationPage)
          ? location.pathname + location.search : null
        await withStudyData(attempt.signal, request => load(request, attempt.signal), key)
      } else {
        await load((name, options) => readData(name, { ...options, signal:attempt.signal }), attempt.signal)
      }
      if (active === attempt && !attempt.signal.aborted) ready.value = true
    } catch (error) {
      if (active !== attempt || attempt.signal.aborted) return
      attempt.abort() // Promise.all 一项失败时停止其余同批下载。
      ready.value = false
      console.error(error)
      failed.value = true
    } finally {
      if (active === attempt) active = null
    }
  }
  return { ready, failed, retry, cancel }
}

export function useDataLoad(load, options) {
  const state = createDataLoad(load, options)
  onMounted(state.retry)
  onBeforeUnmount(state.cancel)
  return state
}
