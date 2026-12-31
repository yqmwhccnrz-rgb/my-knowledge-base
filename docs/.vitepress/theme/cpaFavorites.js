import { ref, computed, onBeforeUnmount } from 'vue'
import { fetchJson, LoginExpiredError, notifyAuthExpired } from './favoritesApi.js'

const LEGACY_KEY = 'kb_cpa_practice_v1'
const QUEUE_PREFIX = 'kb_cpa_favorite_ops_v1:'
const BATCH_LIMIT = 20
const SCOPE_RE = /^[A-Za-z0-9_-]{43}$/

async function requestFavorites(init = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    return await fetchJson('/api/cpa-favorites', {
      cache: 'no-store', credentials: 'same-origin', ...init, signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

// 不缓存云端列表；新页面必须先得到经认证的账号标识，才读取该账号自己的未发送操作。
// 旧浏览器收藏没有账号归属，不自动上传，用户明确点击导入后再合并。
export function createCpaFavorites({ request = requestFavorites, storage = () => localStorage, onExpired = notifyAuthExpired } = {}) {
  const favorites = ref([])
  const status = ref('checking')
  const storageWarning = ref(false)
  const legacyCount = ref(0)
  const pendingCount = ref(0)
  const canImport = computed(() => Boolean(scope.value) && legacyCount.value > 0 && status.value !== 'checking')
  const scope = ref(null)
  let known = new Set(), legacy = [], remote = new Set(), pending = new Map()
  let busy = null, disposed = false, initialized = false, epoch = 0

  function readStorage(key) {
    try { return JSON.parse(storage().getItem(key) || 'null') }
    catch { storageWarning.value = true; return null }
  }
  function writeStorage(key, value) {
    try { storage().setItem(key, JSON.stringify(value)); return true }
    catch { storageWarning.value = true; return false }
  }
  function validIds(ids) {
    return Array.isArray(ids) ? [...new Set(ids.filter(id => known.has(id)))] : []
  }
  function readLegacy() {
    legacy = validIds(readStorage(LEGACY_KEY)?.favorites)
  }
  function saveLegacy(next) {
    const previous = readStorage(LEGACY_KEY)
    return writeStorage(LEGACY_KEY, { ...(previous && typeof previous === 'object' ? previous : {}), favorites: next })
  }
  function readQueue(account) {
    const rows = readStorage(QUEUE_PREFIX + account)
    return new Map(Array.isArray(rows) ? rows.filter(op => op && known.has(op.id) && ['add', 'remove'].includes(op.action)).map(op => [op.id, op.action]) : [])
  }
  function saveQueue() {
    return writeStorage(QUEUE_PREFIX + scope.value, [...pending].map(([id, action]) => ({ id, action })))
  }
  function apply(list, id, action) {
    action === 'add' ? list.add(id) : list.delete(id)
  }
  function publish() {
    legacyCount.value = legacy.length
    pendingCount.value = scope.value ? pending.size : 0
    if (!scope.value) {
      favorites.value = status.value === 'local' ? [...legacy] : []
      return
    }
    const result = new Set(remote)
    for (const [id, action] of pending) apply(result, id, action)
    favorites.value = [...result]
  }
  function clearAccount() {
    // 保留旧账号的未发送操作在其自己的队列中，但不显示/上传给另一个账号。
    scope.value = null
    remote = new Set()
    pending = new Map()
    publish()
  }
  function expire() {
    epoch++
    status.value = 'expired'
    clearAccount()
  }
  function failure(error) {
    if (disposed) return
    if (error instanceof LoginExpiredError) {
      expire()
      onExpired()
    } else if (error?.message === 'HTTP 409') {
      status.value = 'changed'
      clearAccount()
    } else {
      status.value = scope.value ? 'error' : 'local'
      publish()
    }
  }
  function validateSnapshot(data) {
    if (!data || !SCOPE_RE.test(data.scope || '') || !Array.isArray(data.favorites) ||
        data.favorites.some(id => typeof id !== 'string')) throw new TypeError('Invalid favorite data')
  }
  async function drain() {
    while (!disposed && scope.value && pending.size) {
      const account = scope.value
      const operations = [...pending].slice(0, BATCH_LIMIT).map(([id, action]) => ({ id, action }))
      const result = await request({
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scope: account, operations })
      })
      if (disposed || account !== scope.value) return
      if (result?.scope !== account || JSON.stringify(result.applied) !== JSON.stringify(operations)) throw new TypeError('Invalid favorite response')
      for (const { id, action } of operations) {
        apply(remote, id, action)
        // 等待网络时可能再次反向点击，绝不清除后续操作。
        if (pending.get(id) === action) pending.delete(id)
      }
      saveQueue()
      publish()
    }
    if (!disposed && scope.value) status.value = 'synced'
  }
  function run(fn) {
    if (busy) return busy
    busy = Promise.resolve().then(fn).catch(failure).finally(() => { busy = null })
    return busy
  }
  function retry() {
    if (!initialized || disposed) return Promise.resolve()
    return run(async () => {
      if (!scope.value) status.value = 'checking'
      const generation = epoch
      const data = await request()
      if (disposed || generation !== epoch) return
      validateSnapshot(data)
      if (scope.value !== data.scope) {
        scope.value = data.scope
        pending = readQueue(data.scope)
      }
      remote = new Set(validIds(data.favorites))
      status.value = 'synced'
      publish()
      await drain()
    })
  }
  function beginFavorites(knownIds) {
    if (initialized) return Promise.resolve()
    initialized = true
    known = new Set(knownIds)
    readLegacy()
    publish()
    return retry()
  }
  function toggleFavorite(id) {
    if (disposed || !known.has(id) || ['checking', 'changed', 'expired'].includes(status.value)) return
    const action = favorites.value.includes(id) ? 'remove' : 'add'
    if (!scope.value) {
      const next = new Set(legacy)
      apply(next, id, action)
      legacy = [...next]
      saveLegacy(legacy)
      publish()
      return
    }
    pending.set(id, action)
    saveQueue()
    publish()
    // 失败时明确保留队列，点重试或重新联网可继续；不循环请求离线服务器。
    return run(drain)
  }
  function importLegacy() {
    if (!canImport.value || disposed) return
    // 仅在已确认登录账号时由用户主动合并旧收藏，不覆盖其他设备数据。
    for (const id of legacy) if (!favorites.value.includes(id)) pending.set(id, 'add')
    if (saveQueue() && saveLegacy([])) legacy = []
    publish()
    return run(drain)
  }
  return { favorites, status, storageWarning, legacyCount, pendingCount, canImport,
    beginFavorites, toggleFavorite, retryFavorites: retry, importLegacy, expire,
    dispose() { disposed = true } }
}

export function useCpaFavorites() {
  const model = createCpaFavorites()
  // 保持 SSR 可用；浏览器实际请求在题库索引加载后启动。
  if (typeof window !== 'undefined') {
    const online = () => model.retryFavorites()
    const expired = () => model.expire()
    window.addEventListener('online', online)
    window.addEventListener('kb-auth-expired', expired)
    onBeforeUnmount(() => {
      model.dispose()
      window.removeEventListener('online', online)
      window.removeEventListener('kb-auth-expired', expired)
    })
  }
  return model
}
