import { ref, computed } from 'vue'

// 仅在已确认账号的同一文档内共享状态；并发读取合并，不把旧账号缓存用于新请求。
export const syncFailed = ref(false)
export const favoriteIssue = ref('')
export const favoriteIssueText = computed(() => favoriteFailureText(favoriteIssue.value))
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

export class FavoriteSyncError extends Error {
  constructor(kind, status = null) {
    super(status === null ? kind : 'HTTP ' + status)
    this.name = 'FavoriteSyncError'
    this.kind = kind
    this.status = status
  }
}

// 仅展示可验证的错误类别，不展示服务端响应正文、账号、Cookie 或配置值。
export function favoriteFailureKind(error) {
  if (error instanceof FavoriteSyncError) return error.kind
  if (error?.message === 'HTTP 409') return 'account-changed'
  if (error?.name === 'AbortError' || error?.name === 'TimeoutError') return 'timeout'
  if (error instanceof TypeError) return 'format'
  return 'network'
}
export function favoriteFailureText(kind) {
  return ({
    'network': '连接收藏服务失败；请检查网络，或重新打开正式站点确认已登录。',
    'timeout': '连接收藏服务超时；请稍后重试。',
    'missing': '收藏接口未找到（404）；静态预览可能未部署后端。',
    'not-configured': '收藏服务尚未配置完整（503）；需要检查部署配置。',
    'unavailable': '收藏服务暂时不可用；请稍后重试。',
    'account-changed': '账号已切换，旧账号的修改未提交；请重新验证。',
    'denied': '收藏请求被拒绝；请通过站点正常入口访问后重试。',
    'format': '收藏接口返回格式异常；请确认前端与后端版本一致。',
    'storage': '浏览器不允许保存本地凭证；请检查站点存储权限。',
    'request': '收藏请求异常；请刷新重试。'
  })[kind] || ''
}

// Access 会话过期时抛出的错误类型，供调用方区分「登录过期」与「网络/离线」
export class LoginExpiredError extends Error {
  constructor(url) {
    super('登录已过期')
    this.name = 'LoginExpiredError'
    this.url = url
  }
}

// 两类收藏共享错误分类。网络拒绝（包括某些 Access 跨域跳转）不能确定为登录过期。
export async function fetchJson(url, init = {}) {
  let res
  try { res = await fetch(url, init) }
  catch (error) {
    throw new FavoriteSyncError(init.signal?.aborted || error?.name === 'AbortError' || error?.name === 'TimeoutError' ? 'timeout' : 'network')
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const redirectedOffsite = res.redirected && (!origin || new URL(res.url, origin).origin !== origin)
  if (redirectedOffsite) throw new LoginExpiredError(url)
  const isJson = (res.headers.get('content-type') || '').includes('application/json')
  if (!res.ok) {
    let body
    // 仅读取用于区分错误类别的 JSON，不显示原始正文。
    if (isJson && [401, 403, 503].includes(res.status)) {
      // 已收到状态码时，响应正文损坏/超时也不能掩盖 401/403 等已知拒绝。
      body = await res.json().catch(() => null)
    }
    if (url === endpoint && res.status === 401 && body?.code === 'ANON_SESSION_UNAVAILABLE') {
      throw new AnonymousSessionUnavailableError('匿名收藏凭证失效')
    }
    if (res.status === 403 && body?.code === 'INVALID_ORIGIN') throw new FavoriteSyncError('denied', 403)
    if (res.status === 401 || res.status === 403) throw new LoginExpiredError(url)
    if (res.status === 409) throw new FavoriteSyncError('account-changed', 409)
    if (res.status === 404) throw new FavoriteSyncError('missing', 404)
    if (res.status === 503 && (body?.code === 'SYNC_NOT_CONFIGURED' || body?.error === 'sync unavailable')) throw new FavoriteSyncError('not-configured', 503)
    if (res.status >= 500 || res.status === 429) throw new FavoriteSyncError('unavailable', res.status)
    throw new FavoriteSyncError('request', res.status)
  }
  if (!isJson) throw new FavoriteSyncError('format')
  try { return await res.json() }
  catch (error) {
    throw new FavoriteSyncError(init.signal?.aborted || error?.name === 'AbortError' ? 'timeout' : 'format')
  }
}

// 广播「登录已过期」，UI 层监听 kb-auth-expired 显示重新登录提示
export function notifyAuthExpired() {
  clearAccount()
  favoriteAuthExpired.value = true
  favoriteAnonymousUnavailable.value = false
  syncFailed.value = false
  favoriteIssue.value = ''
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
    favoriteIssue.value = ''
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
    let visitor
    try { visitor = visitorId() }
    catch { throw new FavoriteSyncError('storage') }
    return await fetchJson(endpoint, {
      cache: 'no-store', credentials: 'same-origin', ...init,
      headers: { 'x-visitor-id': visitor, 'x-kb-favorites-version': '2', ...init.headers },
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
    favoriteIssue.value = ''
  } else {
    clearAccount()
    favoriteIssue.value = favoriteFailureKind(error)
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
    favoriteIssue.value = 'storage'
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
      favoriteIssue.value = ''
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
      favoriteIssue.value = ''
    })
    .catch(error => {
      if (generation === epoch) failure(error)
      throw error
    })
    .finally(() => { writing = null; favoriteWriting.value = false })
  return writing
}
