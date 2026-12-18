import { readJSON, json, unauthorized } from '../_helpers.js'
import { resolveIdentity } from '../_auth.js'

const MAX = 50
// 笔记 ID 合法格式：首字母 + 最多 63 位字母、数字、下划线或连字符；也允许 'all'。
const NOTE_RE = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/

export async function onRequest(context) {
  const { request, env } = context
  const identity = await resolveIdentity(request, env)
  if (identity.rejected || !identity.userId) return unauthorized()
  const userId = identity.userId
  const key = 'rec:' + userId

  if (request.method === 'GET') {
    const records = await readJSON(env.KB_KV, key, [])
    return json(records, 200, identity.setCookie)
  }

  if (request.method === 'POST') {
    const body = await request.json().catch(() => ({}))
    const note = body && body.note
    const score = body && body.score
    const total = body && body.total
    // 校验 note：必须是字符串且合法（或 'all'），避免 test() 把非字符串强制转换后误判。
    const validNote = typeof note === 'string' && (note === 'all' || NOTE_RE.test(note))
    // 校验分数：必须是 number 类型、有限整数，且 0 <= score <= total <= 10000。
    // 显式判断类型，避免 Number(null)/Number('') 被转成 0 绕过校验。
    const validScore =
      typeof score === 'number' && Number.isFinite(score) && Number.isInteger(score) &&
      typeof total === 'number' && Number.isFinite(total) && Number.isInteger(total) &&
      score >= 0 && score <= total && total <= 10000
    if (!validNote || !validScore) {
      return json({ error: 'invalid payload' }, 400)
    }
    const record = {
      note,
      score,
      total,
      date: new Date().toISOString()
    }
    let records = await readJSON(env.KB_KV, key, [])
    records.unshift(record)
    if (records.length > MAX) records = records.slice(0, MAX)
    await env.KB_KV.put(key, JSON.stringify(records))
    return json({ records }, 200, identity.setCookie)
  }

  return json({ error: 'method not allowed' }, 405)
}
