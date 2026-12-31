import { readJSON, json, unauthorized } from '../_helpers.js'
import { accountScope, hasAccountScopeSecret, resolveIdentity } from '../_auth.js'
import { NOTE_FAVORITE_IDS } from '../_note-favorite-ids.js'

// 旧数组保持原样，逐条覆盖（包括取消收藏的墓碑）优先；无需在首次访问时批量迁移。
// 不同笔记独立写入，无全列表读-改-写竞争。KV 最终一致性仍适用同一笔记跨设备操作。
async function prefixFor(userId) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId))
  return 'note-fav:' + Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('') + ':'
}

async function readFavorites(kv, key, prefix) {
  const legacy = await readJSON(kv, key, [])
  const favorites = new Set(legacy)
  const updates = []
  let cursor
  do {
    const page = await kv.list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) })
    for (const { name, metadata } of page.keys) {
      const id = name.slice(prefix.length)
      if (!name.startsWith(prefix) || !NOTE_FAVORITE_IDS.has(id)) continue
      if (!metadata || !['add', 'remove'].includes(metadata.action) || !Number.isFinite(metadata.time)) throw new Error('invalid note favorite record')
      updates.push({ id, ...metadata })
    }
    if (page.list_complete) break
    if (!page.cursor || page.cursor === cursor) throw new Error('incomplete note favorites list')
    cursor = page.cursor
  } while (true)
  updates.sort((a,b) => a.time - b.time || a.id.localeCompare(b.id))
  for (const { id, action } of updates) {
    favorites.delete(id)
    if (action === 'add') favorites.add(id)
  }
  return [...favorites].slice(-200)
}

export async function onRequest({ request, env }) {
  if (!env.KB_KV || !hasAccountScopeSecret(env)) return json({ error: 'sync unavailable', code: 'SYNC_NOT_CONFIGURED' }, 503)
  const identity = await resolveIdentity(request, env)
  if (identity.anonymousSessionUnavailable) return json({error:'unauthorized',code:'ANON_SESSION_UNAVAILABLE'}, 401, identity.setCookie)
  if (identity.rejected || !identity.userId) return unauthorized()
  const { userId, setCookie } = identity
  const kv = env.KB_KV
  const key = 'fav:' + userId
  const prefix = await prefixFor(userId)
  const scope = await accountScope(userId, env, 'note-favorites')

  if (request.method === 'GET') {
    const favorites = await readFavorites(kv, key, prefix)
    // 旧页面可读取，但写入必须刷新到带账号标识的新客户端。
    const v2 = request.headers.get('x-kb-favorites-version') === '2'
    return json(v2 ? { scope, favorites } : favorites, 200, setCookie)
  }
  if (request.method === 'POST') {
    const origin = request.headers.get('origin')
    if (origin && origin !== new URL(request.url).origin) return json({ error: 'invalid origin', code: 'INVALID_ORIGIN' }, 403)
    if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'invalid content type' }, 415)
    const body = await request.json().catch(() => null)
    if (!body || body.scope !== scope) return json({ error: 'account changed; refresh' }, 409, setCookie)
    const { id, action } = body
    if (!NOTE_FAVORITE_IDS.has(id) || !['add', 'remove'].includes(action)) return json({ error: 'invalid payload' }, 400)
    // 持久墓碑保证旧数组里的收藏不会在取消后重新出现。
    await kv.put(prefix + id, '1', { metadata: { action, time: Date.now() } })
    return json({ scope, applied: { id, action } }, 200, setCookie)
  }
  return json({ error: 'method not allowed' }, 405)
}
