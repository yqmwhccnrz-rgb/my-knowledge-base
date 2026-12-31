import { ref, computed, onBeforeUnmount } from 'vue'
import { fetchJson, LoginExpiredError, notifyAuthExpired, favoriteFailureKind, favoriteFailureText } from './favoritesApi.js'

const LEGACY_KEY = 'kb_cpa_practice_v1'
const OLD_QUEUE_PREFIX = 'kb_cpa_favorite_ops_v1:'
const QUEUE_PREFIX = 'kb_cpa_favorite_ops_v2:'
const token = () => globalThis.crypto?.randomUUID?.() || Date.now() + ':' + Math.random()
const validAction = value => value === 'add' || value === 'remove'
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
  const issue = ref('')
  const issueText = computed(() => favoriteFailureText(issue.value))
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
  const queueKey = (account, id) => QUEUE_PREFIX + account + ':' + id
  function removeStorage(key) {
    try { storage().removeItem(key); return true }
    catch { storageWarning.value = true; return false }
  }
  function readQueue(account) {
    const out = new Map()
    try {
      const store = storage()
      // 旧版本的账号队列按题迁移，已有更新版本的条目优先。
      const oldKey = OLD_QUEUE_PREFIX + account
      const old = readStorage(oldKey)
      if (Array.isArray(old)) {
        let migrated = true
        for (const op of old) {
          if (!op || !known.has(op.id) || !validAction(op.action)) continue
          const key = queueKey(account, op.id)
          if (!readStorage(key)) {
            if (!writeStorage(key, { action: op.action, token: token() })) migrated = false
          }
        }
        if (migrated) removeStorage(oldKey)
      }
      const prefix = QUEUE_PREFIX + account + ':'
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i)
        if (!key?.startsWith(prefix)) continue
        const id = key.slice(prefix.length), op = readStorage(key)
        if (known.has(id) && validAction(op?.action) && typeof op.token === 'string') out.set(id, {...op, stored: true})
      }
    } catch { storageWarning.value = true }
    return out
  }
  function enqueue(id, action) {
    const op = { action, token: token() }
    op.stored = writeStorage(queueKey(scope.value, id), op)
    pending.set(id, op)
    return op.stored
  }
  function acknowledge(account, id, op) {
    const key = queueKey(account, id)
    // 另一个标签页可能已写入新操作；只删除本次已确认的操作。
    if (readStorage(key)?.token === op.token) removeStorage(key)
    if (pending.get(id)?.token === op.token) pending.delete(id)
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
    for (const [id, op] of pending) apply(result, id, op.action)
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
    issue.value = ''
    clearAccount()
  }
  function failure(error) {
    if (disposed) return
    if (error instanceof LoginExpiredError) {
      expire()
      onExpired()
    } else if (favoriteFailureKind(error) === 'account-changed') {
      status.value = 'changed'
      issue.value = ''
      clearAccount()
    } else {
      issue.value = favoriteFailureKind(error)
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
      // 其他标签页可能已经确认/替换这笔待发送操作，不能重复提交旧意图。
      for (const [id, op] of pending) {
        if (!op.stored) continue
        try {
          const persisted = JSON.parse(storage().getItem(queueKey(account, id)) || 'null')
          if (persisted?.token !== op.token) pending.delete(id)
        } catch { storageWarning.value = true }
      }
      publish()
      if (!pending.size) break
      const sent = [...pending].slice(0, BATCH_LIMIT)
      const operations = sent.map(([id, op]) => ({ id, action: op.action }))
      const result = await request({
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scope: account, operations })
      })
      if (disposed || account !== scope.value) return
      if (result?.scope !== account || JSON.stringify(result.applied) !== JSON.stringify(operations)) throw new TypeError('Invalid favorite response')
      for (const [id, op] of sent) {
        apply(remote, id, op.action)
        acknowledge(account, id, op)
      }
      publish()
    }
    if (!disposed && scope.value) { status.value = 'synced'; issue.value = '' }
  }
  function run(fn) {
    if (busy) return busy
    const generation = epoch
    busy = Promise.resolve().then(fn).catch(error => { if (generation === epoch) failure(error) }).finally(() => { busy = null })
    return busy
  }
  function retry() {
    if (!initialized || disposed) return Promise.resolve()
    return run(async () => {
      if (!scope.value) { status.value = 'checking'; publish() }
      const generation = epoch
      const data = await request()
      if (disposed || generation !== epoch) return
      validateSnapshot(data)
      const unsaved = scope.value === data.scope ? [...pending].filter(([,op]) => !op.stored) : []
      scope.value = data.scope
      pending = readQueue(data.scope)
      for (const [id, op] of unsaved) pending.set(id, op)
      remote = new Set(validIds(data.favorites))
      status.value = 'synced'
      issue.value = ''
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
    enqueue(id, action)
    publish()
    // 失败时明确保留队列，点重试或重新联网可继续；不循环请求离线服务器。
    return run(drain)
  }
  function importLegacy() {
    if (!canImport.value || disposed) return
    // 仅在已确认登录账号时由用户主动合并旧收藏，不覆盖其他设备数据。
    let stored = true
    for (const id of legacy) {
      if (!favorites.value.includes(id) && !enqueue(id, 'add')) stored = false
    }
    if (stored && saveLegacy([])) legacy = []
    publish()
    return run(drain)
  }
  return { favorites, status, issue, issueText, account: computed(() => scope.value), storageWarning, legacyCount, pendingCount, canImport,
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
