// Cloudflare Pages Functions 共享工具
// 用户标识：优先使用 Cloudflare Access 登录邮箱；否则使用严格校验后的匿名访客 ID。

// 匿名访客 ID 合法格式：v_ 前缀 + 1~64 位字母、数字、下划线或连字符。
const VISITOR_ID_RE = /^v_[A-Za-z0-9_-]{1,64}$/

// 校验匿名访客 ID，避免超长/特殊字符构造异常 KV key。
export function isValidVisitorId(vid) {
  return typeof vid === 'string' && VISITOR_ID_RE.test(vid)
}

export function getUserId(request) {
  const email = request.headers.get('Cf-Access-Authenticated-User-Email')
  if (email) return 'email:' + email
  const vid = request.headers.get('x-visitor-id')
  // 非法或缺失一律回退到统一的匿名标识，防止伪造 ID 越权读写。
  return 'vid:' + (isValidVisitorId(vid) ? vid : 'anon')
}

export async function readJSON(kv, key, fallback) {
  const v = await kv.get(key)
  if (v === null) return fallback
  const list = JSON.parse(v)
  if (!Array.isArray(list) || list.some(id => typeof id !== 'string')) throw new TypeError('Invalid favorites')
  return list
}

export function json(data, status = 200, setCookie = null) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'content-type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  }
  if (setCookie) headers['Set-Cookie'] = setCookie
  return new Response(JSON.stringify(data), { status, headers })
}

export const unauthorized = () => json({ error: 'unauthorized' }, 401)
