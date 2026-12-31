import { json, unauthorized } from '../_helpers.js'
import { accountScope, hasAccountScopeSecret, resolveAccessIdentity } from '../_auth.js'
import { CPA_FAVORITE_IDS } from '../_cpa-favorite-ids.js'

const BATCH_LIMIT = 20

// 独立于笔记收藏，每道题独立一个 KV key，避免跨设备收藏不同题时覆盖整个集合。
// Cloudflare KV 为最终一致性；提交成功后前端保留本次结果，不立即回读旧副本。
export async function onRequest({ request, env }) {
  const identity = resolveAccessIdentity(request)
  if (!identity) return unauthorized()
  if (!env.KB_KV || !hasAccountScopeSecret(env)) return json({ error: 'sync unavailable', code: 'SYNC_NOT_CONFIGURED' }, 503)
  const scope = await accountScope(identity.userId, env)
  const kv = env.KB_KV
  const prefix = 'cpa-fav:' + encodeURIComponent(identity.userId) + ':'

  if (request.method === 'GET') {
    const favorites = new Set()
    let cursor
    do {
      const page = await kv.list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) })
      for (const { name } of page.keys) {
        const id = name.slice(prefix.length)
        if (name.startsWith(prefix) && CPA_FAVORITE_IDS.has(id)) favorites.add(id)
      }
      if (page.list_complete) break
      // 不将部分列表冒充完整列表。
      if (!page.cursor || page.cursor === cursor) return json({ error: 'incomplete list' }, 503)
      cursor = page.cursor
    } while (true)
    return json({ scope, favorites: [...favorites].sort() })
  }

  if (request.method === 'POST') {
    const origin = request.headers.get('origin')
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'invalid origin', code: 'INVALID_ORIGIN' }, 403)
    if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'invalid content type' }, 415)
    const body = await request.json().catch(() => null)
    if (!body || body.scope !== scope) return json({ error: 'account changed; refresh' }, 409)
    const ops = body.operations
    if (!Array.isArray(ops) || !ops.length || ops.length > BATCH_LIMIT ||
        ops.some(op => !op || !CPA_FAVORITE_IDS.has(op.id) || !['add', 'remove'].includes(op.action)) ||
        new Set(ops.map(op => op.id)).size !== ops.length) {
      return json({ error: 'invalid operations' }, 400)
    }
    // 独立幂等写入；部分提交遇到网络故障时，客户端会保留对应操作并允许重试。
    await Promise.all(ops.map(({ id, action }) => action === 'add' ? kv.put(prefix + id, '1') : kv.delete(prefix + id)))
    return json({ scope, applied: ops })
  }
  return json({ error: 'method not allowed' }, 405)
}
