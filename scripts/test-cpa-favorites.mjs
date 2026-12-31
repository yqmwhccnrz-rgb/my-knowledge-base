import assert from 'node:assert/strict'
import { onRequest } from '../functions/api/cpa-favorites.js'
import { createCpaFavorites } from '../docs/.vitepress/theme/cpaFavorites.js'
import { LoginExpiredError } from '../docs/.vitepress/theme/favoritesApi.js'
import './cpa-favorite-ids.mjs'

const env = { ANON_SECRET: 'unit-test-only-secret-key-1234567890' }
const store = new Map([['fav:email:a@example.com', '["math"]']])
env.KB_KV = {
  put: async (key, value) => { store.set(key, value) },
  delete: async key => { store.delete(key) },
  list: async ({ prefix, cursor }) => {
    const names = [...store.keys()].filter(k => k.startsWith(prefix)).sort()
    const start = Number(cursor || 0)
    // 强制一条一页，测试分页。
    return { keys: names.slice(start, start + 1).map(name => ({ name })),
      list_complete: start + 1 >= names.length, cursor: String(start + 1) }
  }
}
const makeRequest = (email, body, headers = {}) => onRequest({
  env, request: new Request('https://example.com/api/cpa-favorites', {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(email ? { 'cf-access-authenticated-user-email': email } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}), ...headers
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  })
})
const get = async email => {
  const response = await makeRequest(email)
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  assert.equal(response.status, 200)
  return response.json()
}
const post = (email, scope, operations, headers) => makeRequest(email, { scope, operations }, headers)
const add = id => ({ id, action: 'add' })
const remove = id => ({ id, action: 'remove' })
const a = await get('a@example.com')
const b = await get('b@example.com')
assert.notEqual(a.scope, b.scope)
assert.deepEqual(a.favorites, [])
assert.equal((await makeRequest(null, null, { 'x-visitor-id': 'v_attacker' })).status, 401)
assert.equal((await post('b@example.com', a.scope, [add('tax001')])).status, 409)
assert.equal((await post('a@example.com', a.scope, [add('math')])).status, 400)
assert.equal((await post('a@example.com', a.scope, [add('tax001'), remove('tax001')])).status, 400)
assert.equal((await post('a@example.com', a.scope, [add('tax001')], { origin: 'https://evil.example' })).status, 403)
assert.equal((await post('a@example.com', a.scope, [add('tax001'), add('acc001')])).status, 200)
assert.equal((await post('a@example.com', a.scope, [add('tax001')])).status, 200)
assert.deepEqual((await get('a@example.com')).favorites, ['acc001', 'tax001'])
assert.deepEqual((await get('b@example.com')).favorites, [])
assert.equal((await post('a@example.com', a.scope, [remove('tax001')])).status, 200)
assert.equal((await post('a@example.com', a.scope, [remove('tax001')])).status, 200)
assert.deepEqual((await get('a@example.com')).favorites, ['acc001'])
assert.equal(store.get('fav:email:a@example.com'), '["math"]')
console.log('CPA 收藏接口：Access 账号隔离、分页、旧账号队列拒绝、ID 白名单、幂等与笔记隔离通过')

const local = new Map()
const storage = () => ({ getItem: k => local.get(k) ?? null, setItem: (k, v) => local.set(k, v), removeItem: k => local.delete(k), get length() { return local.size }, key: i => [...local.keys()][i] ?? null })
const idList = ['acc001', 'tax001', 'tax002']
const oldKey = 'kb_cpa_practice_v1'
local.set(oldKey, JSON.stringify({ favorites: ['tax001', 'removed-id'] }))
let email = 'a@example.com', failed = false, requests = []
const request = async init => {
  if (failed) throw new Error('offline')
  if (!init) return get(email)
  const data = JSON.parse(init.body)
  requests.push(data)
  const res = await post(email, data.scope, data.operations)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}
const create = (extra = {}) => createCpaFavorites({ request, storage, onExpired: () => {}, ...extra })
const client = create()
await client.beginFavorites(idList)
assert.deepEqual(client.favorites.value, ['acc001'])
assert.equal(client.canImport.value, true)
assert.equal(requests.length, 0, '无归属旧收藏不得自动上传')
await client.importLegacy()
assert.deepEqual((await get(email)).favorites, ['acc001', 'tax001'])
assert.deepEqual(JSON.parse(local.get(oldKey)).favorites, [])
failed = true
await client.toggleFavorite('tax002')
assert.equal(client.status.value, 'error')
assert.ok(client.favorites.value.includes('tax002'))
assert.equal(client.pendingCount.value, 1)
client.dispose()
failed = false
// 换账号后不能读取/上传 A 排队的修改。
email = 'b@example.com'
const other = create()
await other.beginFavorites(idList)
assert.deepEqual(other.favorites.value, [])
assert.equal(other.pendingCount.value, 0)
assert.deepEqual((await get(email)).favorites, [])
// 重新登录 A 后，才恢复 A 的待发送操作。
email = 'a@example.com'
const restored = create()
await restored.beginFavorites(idList)
assert.deepEqual((await get(email)).favorites, ['acc001', 'tax001', 'tax002'])
assert.equal(restored.pendingCount.value, 0)
email = 'b@example.com'
await restored.toggleFavorite('tax001')
assert.equal(restored.status.value, 'changed')
assert.deepEqual(restored.favorites.value, [])
assert.deepEqual((await get(email)).favorites, [])
// 账号切换后不误传旧账号操作，再明确重连新账号。
await restored.retryFavorites()
assert.equal(restored.status.value, 'synced')
assert.equal(restored.pendingCount.value, 0)

const offline = create({ request: async () => { throw new Error('offline') } })
await offline.beginFavorites(idList)
assert.equal(offline.status.value, 'local')
offline.toggleFavorite('tax001')
assert.deepEqual(JSON.parse(local.get(oldKey)).favorites, ['tax001'])
const expired = create({ request: async () => { throw new LoginExpiredError('/api/cpa-favorites') } })
await expired.beginFavorites(idList)
assert.equal(expired.status.value, 'expired')
assert.deepEqual(expired.favorites.value, [])
// 网络慢时反向点击，确认最终状态与最后一次点击相符。
let resolvePost
let first = true
const slowRequests = []
const slow = create({ request: async init => {
  if (!init) return { scope: b.scope, favorites: [] }
  const body = JSON.parse(init.body)
  slowRequests.push(body.operations)
  if (first) { first = false; await new Promise(resolve => { resolvePost = resolve }) }
  return { scope: body.scope, applied: body.operations }
} })
await slow.beginFavorites(idList)
const flight = slow.toggleFavorite('tax002')
await Promise.resolve()
slow.toggleFavorite('tax002')
assert.deepEqual(slow.favorites.value, [])
resolvePost()
await flight
assert.deepEqual(slowRequests, [[add('tax002')], [remove('tax002')]])
assert.deepEqual(slow.favorites.value, [])
// 同账号多个标签页分别修改不同题，成功的写入不能清除另一个标签页的离线队列。
const crossStore = new Map()
const shared = () => ({ getItem: k => crossStore.get(k) ?? null, setItem: (k,v) => crossStore.set(k,v), removeItem: k => crossStore.delete(k), get length() { return crossStore.size }, key: i => [...crossStore.keys()][i] ?? null })
const cloud = new Set()
const tabRequest = async init => {
  if (!init) return { scope: a.scope, favorites: [...cloud] }
  const body = JSON.parse(init.body)
  for (const {id, action} of body.operations) action === 'add' ? cloud.add(id) : cloud.delete(id)
  return {scope: body.scope, applied: body.operations}
}
const tabA = createCpaFavorites({storage: shared, request: async init => { if (init) throw new Error('offline'); return tabRequest() }})
const tabB = createCpaFavorites({storage: shared, request: tabRequest})
await tabA.beginFavorites(idList)
await tabB.beginFavorites(idList)
await tabA.toggleFavorite('tax001')
await tabB.toggleFavorite('acc001')
assert.deepEqual([...cloud], ['acc001'])
tabA.dispose(); tabB.dispose()
const reopened = createCpaFavorites({storage: shared, request: tabRequest})
await reopened.beginFavorites(idList)
assert.deepEqual([...cloud].sort(), ['acc001','tax001'])
assert.equal(reopened.pendingCount.value, 0)
// 另一标签页完成旧操作后又反向修改，旧标签页不能在恢复网络时复活旧收藏。
crossStore.clear(); cloud.clear()
let tabOffline = true
const oldTab = createCpaFavorites({storage: shared, request: async init => { if (init && tabOffline) throw new Error('offline'); return tabRequest(init) }})
await oldTab.beginFavorites(idList)
await oldTab.toggleFavorite('tax001')
const newTab = createCpaFavorites({storage: shared, request: tabRequest})
await newTab.beginFavorites(idList)
assert.ok(cloud.has('tax001'))
await newTab.toggleFavorite('tax001')
assert.ok(!cloud.has('tax001'))
tabOffline = false
await oldTab.toggleFavorite('acc001')
assert.deepEqual([...cloud], ['acc001'])
oldTab.dispose(); newTab.dispose()
reopened.expire()
assert.equal(reopened.account.value, null)
assert.deepEqual(reopened.favorites.value, [])
// 登录已失效时，不允许之前仍在运行的失败请求恢复无账号旧收藏。
let rejectOld
const late = create({ request: async () => new Promise((_, reject) => { rejectOld = reject }) })
const waiting = late.beginFavorites(idList)
await Promise.resolve()
late.expire()
rejectOld(new Error('offline'))
await waiting
assert.equal(late.status.value, 'expired')
assert.deepEqual(late.favorites.value, [])
console.log('CPA 收藏客户端：显式迁移、离线本地保存、按账号重放、账号切换与反向点击通过')
