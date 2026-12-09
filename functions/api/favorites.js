import { getUserId, readJSON, json } from '../_helpers.js'

const MAX = 200
// 收藏 ID 合法格式：1~80 位字母、数字、下划线或连字符。
const ID_RE = /^[a-zA-Z0-9_-]{1,80}$/

export async function onRequest(context) {
  const { request, env } = context
  const userId = getUserId(request)
  const key = 'fav:' + userId

  if (request.method === 'GET') {
    const favorites = await readJSON(env.KB_KV, key, [])
    return json(favorites)
  }

  if (request.method === 'POST') {
    const body = await request.json().catch(() => ({}))
    const id = body && body.id
    // action 缺省按 add 处理；显式传入的其他值一律视为非法。
    const action = !body || body.action === undefined ? 'add' : body.action
    // 校验 id：必须是字符串且合法，避免 test() 把非字符串强制转换后误判。
    if (typeof id !== 'string' || !ID_RE.test(id) || (action !== 'add' && action !== 'remove')) {
      return json({ error: 'invalid payload' }, 400)
    }

    let favorites = await readJSON(env.KB_KV, key, [])
    if (action === 'remove') {
      favorites = favorites.filter((x) => x !== id)
    } else {
      if (!favorites.includes(id)) favorites.push(id)
      if (favorites.length > MAX) favorites = favorites.slice(-MAX)
    }
    await env.KB_KV.put(key, JSON.stringify(favorites))
    return json({ favorites })
  }

  return json({ error: 'method not allowed' }, 405)
}
