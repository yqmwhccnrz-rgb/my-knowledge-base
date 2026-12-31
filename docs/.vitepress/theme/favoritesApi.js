import { ref, computed } from 'vue'

// 仅在已确认账号的同一文档内共享状态；并发读取合并，不把旧账号缓存用于新请求。
export const syncFailed = ref(false)
export const favoriteIds = ref([])
export const favoriteAuthExpired = ref(false)
export const favoriteAnonymousUnavailable = ref(false)
export const favoriteRecovering = ref(false)
const scope = ref(null)
export const favoriteReady = computed(() => !!scope.value)
export const favoriteWriting = ref(false)
let inflight = null, writing = null, epoch = 0, listening = false
let authNotified = false
const SCOPE_RE = /^[A-Za-z0-9_-]{43}$/
const endpoint = '/api/favorites'

function clearAccount() {
  epoch++
  scope.value = null
  favoriteIds.value = []
  inflight = null
}

function newVisitorId() {
  const id = globalThis.crypto?.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  return 'v_' + id
}
function visitorId() {
  let id = localStorage.getItem('kb_visitor_id')
  if (!id) {
    id = newVisitorId()
    localStorage.setItem('kb_visitor_id', id)
  }
  return id
}
class AnonymousSessionUnavailableError extends Error {}

// Access 会话过期时抛出的错误类型，供调用方区分「登录过期」与「网络/离线」
export class LoginExpiredError extends Error {
  constructor(url) {
    super('登录已过期')
    this.name = 'LoginExpiredError'
    this.url = url
  }
}

// 统一封装需要登录的接口请求：识别 Cloudflare Access 会话过期并抛出
// LoginExpiredError 让上层给出明确提示，而不是默默失败。
//
// 判定必须严格，避免误报：只有「被重定向到站外（Access 登录页在 cloudflareaccess.com）」
// 或服务器明确返回 401/403，才算登录过期。其它非 JSON 响应（本地预览的 404、
// Functions 冷启动报错页、KV 未绑定、离线失败等）都属于普通失败，静默降级即可。
export async function fetchJson(url, init = {}) {
  const res = await fetch(url, init)
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const redirectedOffsite = res.redirected && (!origin || new URL(res.url, origin).origin !== origin)
  // 匿名凭证失效与 Access 登出是不同情况：不广播全站登录过期，也不自动更换匿名身份。
  if (!redirectedOffsite && url === endpoint && res.status === 401 && (res.headers.get('content-type') || '').includes('application/json')) {
    const body = await res.json().catch(() => null)
    if (body?.code === 'ANON_SESSION_UNAVAILABLE') throw new AnonymousSessionUnavailableError('匿名收藏凭证失效')
  }
  if (redirectedOffsite || res.status === 401 || res.status === 403) {
    throw new LoginExpiredError(url)
  }
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const ct = res.headers.get('content-type') || ''
  if (!ct.includes('application/json')) throw new Error('Unexpected content-type: ' + ct)
  return res.json()
}

// 广播「登录已过期」，UI 层监听 kb-auth-expired 显示重新登录提示
export function notifyAuthExpired() {
  clearAccount()
  favoriteAuthExpired.value = true
  favoriteAnonymousUnavailable.value = false
  syncFailed.value = false
  if (authNotified) return
  authNotified = true
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('kb-auth-expired'))
  }
}


function installListeners() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('kb-auth-expired', () => {
    clearAccount()
    favoriteAuthExpired.value = true
    favoriteAnonymousUnavailable.value = false
    syncFailed.value = false
  })
  // 账号可能在其他标签页变更。页面重新可见时重新确认，不沿用 60 秒旧账号缓存。
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') getFavorites().catch(() => {})
  })
}

async function request(init = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    return await fetchJson(endpoint, {
      cache: 'no-store', credentials: 'same-origin', ...init,
      headers: { 'x-visitor-id': visitorId(), 'x-kb-favorites-version': '2', ...init.headers },
      signal: controller.signal
    })
  } finally { clearTimeout(timer) }
}
function failure(error) {
  if (error instanceof LoginExpiredError) notifyAuthExpired()
  else if (error instanceof AnonymousSessionUnavailableError) {
    clearAccount()
    favoriteAnonymousUnavailable.value = true
    favoriteAuthExpired.value = false
    syncFailed.value = false
  } else {
    clearAccount()
    syncFailed.value = true
  }
}

// 用户明确选择建立新身份；不能使用原访客 ID，也不会迁移、覆盖或删除旧云端收藏。
export async function recoverAnonymousSession() {
  if (!favoriteAnonymousUnavailable.value || favoriteRecovering.value) return
  favoriteRecovering.value = true
  try {
    // 若另一组件正在重新验证，等待结果，避免刚恢复的合法身份被替换。
    while (inflight) await inflight.catch(() => {})
    if (!favoriteAnonymousUnavailable.value) return
    localStorage.setItem('kb_visitor_id', newVisitorId())
    clearAccount()
    favoriteAnonymousUnavailable.value = false
    await getFavorites().catch(() => {}) // 读取失败已由共享状态处理
  } catch {
    syncFailed.value = true // 浏览器拒绝存储新访客 ID
  } finally { favoriteRecovering.value = false }
}

export function getFavorites() {
  installListeners()
  if (inflight) return inflight
  if (writing) return writing.catch(() => {}).then(getFavorites)
  clearAccount()
  const generation = epoch
  let promise
  promise = Promise.resolve().then(() => request())
    .then(data => {
      if (generation !== epoch) return []
      if (!SCOPE_RE.test(data?.scope || '') || !Array.isArray(data.favorites) || data.favorites.some(id => typeof id !== 'string')) throw new TypeError('收藏数据格式错误')
      scope.value = data.scope
      favoriteIds.value = [...new Set(data.favorites)]
      syncFailed.value = false
      favoriteAuthExpired.value = false
      favoriteAnonymousUnavailable.value = false
      authNotified = false
      return favoriteIds.value
    })
    .catch(error => {
      if (generation === epoch) failure(error)
      throw error
    })
    .finally(() => { if (inflight === promise) inflight = null })
  inflight = promise
  return promise
}

export function toggleNoteFavorite(id) {
  if (writing || !scope.value) return Promise.reject(new Error('请先读取收藏'))
  const account = scope.value
  const generation = epoch
  const action = favoriteIds.value.includes(id) ? 'remove' : 'add'
  favoriteWriting.value = true
  // 只按服务端已确认的操作更新当前列表，不立即回读 KV 可能仍旧的跨地域副本。
  writing = request({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({scope: account, id, action}) })
    .then(data => {
      if (epoch !== generation) return
      if (data?.scope !== account || data.applied?.id !== id || data.applied?.action !== action) throw new TypeError('收藏确认格式错误')
      const next = favoriteIds.value.filter(item => item !== id)
      if (action === 'add') next.push(id)
      favoriteIds.value = next
      syncFailed.value = false
    })
    .catch(error => {
      if (generation === epoch) failure(error)
      throw error
    })
    .finally(() => { writing = null; favoriteWriting.value = false })
  return writing
}
