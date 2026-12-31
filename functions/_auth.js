// 服务端签发的可信匿名凭证（P0-2）。运行在 Cloudflare Workers 运行时（Web Crypto）。
// 设计见 SECURITY-AUDIT.md 第五节。前端无法伪造他人身份：Cookie 由服务端 HttpOnly 签发。

const COOKIE = 'kb_sid'
const DEFAULT_SECRET = 'kb-dev-only-anon-secret-do-not-use-in-prod'
const TTL = 30 * 24 * 60 * 60 // 30 天，秒
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VID_RE = /^v_[A-Za-z0-9_-]{1,64}$/

function secrets(env) {
  const raw = (env && env.ANON_SECRET) || DEFAULT_SECRET
  return String(raw).split('|').map((s) => s.trim()).filter(Boolean)
}

function b64urlEncode(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function b64urlDecode(str) {
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : ''
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad)
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function hmac(data, secret) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))
}

// 签发：payload.v = vid，scope 固定为 kb，含签发/过期时间
export async function signSession(vid, env, now = Math.floor(Date.now() / 1000)) {
  const payload = { v: vid, iat: now, exp: now + TTL, scope: 'kb' }
  const body = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)))
  const sigInput = 'kb.v1.' + body
  const sig = b64urlEncode(await hmac(sigInput, secrets(env)[0]))
  return body + '.' + sig
}

// 验签：任一密钥通过即可（支持轮换）；校验 scope 与有效期
export async function verifySession(token, env, now = Math.floor(Date.now() / 1000)) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  const sigInput = 'kb.v1.' + body
  let ok = false
  for (const secret of secrets(env)) {
    const expect = b64urlEncode(await hmac(sigInput, secret))
    if (expect.length === sig.length && constantEqual(expect, sig)) { ok = true; break }
  }
  if (!ok) return null
  let payload
  try { payload = JSON.parse(new TextDecoder().decode(b64urlDecode(body))) } catch { return null }
  if (!payload || payload.scope !== 'kb' || typeof payload.v !== 'string') return null
  if (!VID_RE.test(payload.v) || typeof payload.exp !== 'number' || now > payload.exp) return null
  return payload
}

function constantEqual(a, b) {
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function cookieValue(request, name) {
  const raw = request.headers.get('cookie') || ''
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    if (part.slice(0, i).trim() === name) {
      // 浏览器或旧客户端可能留下非法百分号编码；绝不因畸形 Cookie 抛出 500。
      try { return decodeURIComponent(part.slice(i + 1).trim()) }
      catch { return null }
    }
  }
  return null
}

function newVid() {
  const u = (globalThis.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
  return 'v_' + String(u).replace(/[^A-Za-z0-9_-]/g, '')
}

/**
 * 解析请求身份，返回 { userId, setCookie }。
 * setCookie 非空时调用方需把它加入响应 Set-Cookie 头。
 * kv 可为空（本地预览无 KV 绑定）：跳过认领检查。
 */
// 跨设备功能只允许 Access 已登录用户，不将匿名 Cookie 或自选访客 ID 当作账号。
export function resolveAccessIdentity(request) {
  const email = request.headers.get('Cf-Access-Authenticated-User-Email')
  if (email && email.trim().length <= 254 && EMAIL_RE.test(email.trim())) return { userId: 'email:' + email.trim(), setCookie: null }
  return null
}

// 绑定当前账号的不可读同步标识，防止浏览器切换账号后重放旧账号的队列。
export function hasAccountScopeSecret(env) {
  return Boolean(env?.ANON_SECRET && secrets(env).length)
}

export async function accountScope(userId, env, purpose = 'cpa-favorites') {
  if (!hasAccountScopeSecret(env)) throw new Error('Missing account scope secret')
  return b64urlEncode(await hmac('kb.' + purpose + '.v1.' + userId, secrets(env)[0]))
}

export async function resolveIdentity(request, env) {
  // 1. 已认证用户：Access 注入头（依赖 Access 覆盖 API，见 SECURITY-AUDIT.md A1）
  const access = resolveAccessIdentity(request)
  if (access) return access

  // 2. 可信匿名：验签 HttpOnly Cookie
  const token = cookieValue(request, COOKIE)
  const payload = await verifySession(token, env)
  if (payload) return { userId: 'vid:' + payload.v, setCookie: null }

  // 3. 首次匿名 / 兼容认领：仅在无有效 Cookie 时才读客户端 header
  const kv = env && env.KB_KV
  const headerVid = request.headers.get('x-visitor-id')
  let vid = null
  if (headerVid && VID_RE.test(headerVid)) {
    if (kv) {
      const claimed = await kv.get('claim:' + headerVid)
      if (claimed) {
        // 不允许仅凭旧访客 ID 重新认领：损坏/过期/缺失凭证均无法证明所有权。
        // 不修改 Cookie，避免旧标签页迟到的 401 清掉新会话；成功签发时再替换。
        return { userId: null, setCookie: null, rejected: true, anonymousSessionUnavailable: true }
      }
      await kv.put('claim:' + headerVid, String(Math.floor(Date.now() / 1000)))
    }
    vid = headerVid
  } else {
    vid = newVid()
  }
  const fresh = await signSession(vid, env)
  const setCookie = `${COOKIE}=${encodeURIComponent(fresh)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${TTL}`
  return { userId: 'vid:' + vid, setCookie }
}

export function cookieHeader(existing, setCookie) {
  if (!setCookie) return existing
  return existing ? existing + ', ' + setCookie : setCookie
}
