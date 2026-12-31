// 身份与数据隔离单元测试（P0-2）：用 Web Crypto + mock KV/Request 覆盖关键安全分支。
// 运行：node scripts/test-auth.mjs（不依赖 Cloudflare 环境）
import { onRequest } from '../functions/api/favorites.js'
import assert from 'node:assert/strict'
import { signSession, verifySession, resolveIdentity } from '../functions/_auth.js'

const env = { ANON_SECRET: 'test-secret-key-for-unit-tests-0123456789' }

function req(headers = {}) {
  return new Request('https://example.com/api/favorites', { headers })
}
function mockKV() {
  const store = new Map()
  return {
    get: async (k) => (store.has(k) ? store.get(k) : null),
    put: async (k, v) => { store.set(k, v) },
    _store: store
  }
}

let pass = 0
function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}
async function atest(name, fn) {
  try { await fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}

console.log('身份凭证与隔离测试：')

await atest('签发后验签成功，vid 一致', async () => {
  const t = await signSession('v_alice', env)
  const p = await verifySession(t, env)
  assert.equal(p && p.v, 'v_alice')
})

await atest('篡改签名被拒绝', async () => {
  const t = await signSession('v_alice', env)
  const bad = t.slice(0, -2) + 'xx'
  assert.equal(await verifySession(bad, env), null)
})

await atest('篡改 payload（换 vid）被拒绝', async () => {
  const t = await signSession('v_alice', env)
  const [body, sig] = t.split('.')
  const fake = Buffer.from(JSON.stringify({ v: 'v_bob', iat: 0, exp: 9999999999, scope: 'kb' }))
    .toString('base64url')
  assert.equal(await verifySession(fake + '.' + sig, env), null)
})

await atest('过期凭证被拒绝', async () => {
  const now = 1000000000
  const t = await signSession('v_alice', env, now)
  assert.equal(await verifySession(t, env, now + 31 * 24 * 3600), null)
})

await atest('错误密钥验签失败（密钥隔离）', async () => {
  const t = await signSession('v_alice', env)
  assert.equal(await verifySession(t, { ANON_SECRET: 'another-secret' }), null)
})

await atest('旧密钥签发的凭证可验签（轮换兼容）', async () => {
  const t = await signSession('v_alice', { ANON_SECRET: 'old-key' })
  const p = await verifySession(t, { ANON_SECRET: 'new-key|old-key' })
  assert.equal(p && p.v, 'v_alice')
})

await atest('Access 邮箱头 → email 身份', async () => {
  const id = await resolveIdentity(req({ 'cf-access-authenticated-user-email': 'a@b.com' }), env)
  assert.equal(id.userId, 'email:a@b.com')
})

await atest('非法邮箱头不被采信，回退匿名', async () => {
  const id = await resolveIdentity(req({ 'cf-access-authenticated-user-email': 'not-an-email' }), env)
  assert.ok(id.userId.startsWith('vid:'))
})

await atest('首次带合法 vid → 认领并签发 Cookie，身份匹配', async () => {
  const kv = mockKV()
  const id = await resolveIdentity(req({ 'x-visitor-id': 'v_alice' }), { ...env, KB_KV: kv })
  assert.equal(id.userId, 'vid:v_alice')
  assert.ok(id.setCookie && id.setCookie.includes('HttpOnly'))
  assert.ok(kv._store.has('claim:v_alice'))
})

await atest('同一 vid 再次认领（无 Cookie）被拒绝', async () => {
  const kv = mockKV()
  await resolveIdentity(req({ 'x-visitor-id': 'v_alice' }), { ...env, KB_KV: kv })
  const id = await resolveIdentity(req({ 'x-visitor-id': 'v_alice' }), { ...env, KB_KV: kv })
  assert.equal(id.rejected, true)
})

await atest('持有有效 Cookie 的用户身份稳定（不受伪造 header 影响）', async () => {
  const kv = mockKV()
  const first = await resolveIdentity(req({ 'x-visitor-id': 'v_alice' }), { ...env, KB_KV: kv })
  const cookie = first.setCookie.match(/kb_sid=([^;]+)/)[1]
  const second = await resolveIdentity(
    req({ cookie: 'kb_sid=' + cookie, 'x-visitor-id': 'v_bob' }),
    { ...env, KB_KV: kv }
  )
  assert.equal(second.userId, 'vid:v_alice')
  assert.equal(second.setCookie, null)
})

await atest('跨用户隔离：A、B 的 KV key 不同', async () => {
  const kv = mockKV()
  const a = await resolveIdentity(req({ 'x-visitor-id': 'v_alice' }), { ...env, KB_KV: kv })
  const b = await resolveIdentity(req({ 'x-visitor-id': 'v_bob' }), { ...env, KB_KV: kv })
  assert.equal('fav:' + a.userId, 'fav:vid:v_alice')
  assert.equal('fav:' + b.userId, 'fav:vid:v_bob')
  assert.notEqual(a.userId, b.userId)
})

await atest('伪造他人 vid（已认领）无法读取其数据', async () => {
  const kv = mockKV()
  const victim = await resolveIdentity(req({ 'x-visitor-id': 'v_victim' }), { ...env, KB_KV: kv })
  const attacker = await resolveIdentity(req({ 'x-visitor-id': 'v_victim' }), { ...env, KB_KV: kv })
  assert.ok(victim.userId)
  assert.equal(attacker.rejected, true) // 攻击者无 victim 的 Cookie → 拒绝
})

await atest('无 header 无 Cookie → 服务端生成新 vid', async () => {
  const id = await resolveIdentity(req(), env)
  assert.match(id.userId, /^vid:v_[A-Za-z0-9_-]+$/)
})

await atest('收藏写入幂等，损坏数据不会被覆盖', async () => {
  const kv = mockKV()
  const post = () => onRequest({
    env: { ...env, KB_KV: kv },
    request: new Request('https://example.com/api/favorites', {
      method: 'POST', headers: { 'Cf-Access-Authenticated-User-Email': 'test@example.com' },
      body: JSON.stringify({ id: 'math', action: 'add' })
    })
  })
  const first = await post()
  assert.equal(first.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual(await first.json(), { favorites: ['math'] })
  kv.put = async () => assert.fail('不应覆盖')
  assert.deepEqual(await (await post()).json(), { favorites: ['math'] })
  kv._store.set('fav:email:test@example.com', '{')
  await assert.rejects(post, SyntaxError)
})

console.log(`\n通过 ${pass} 项测试`)

// CPA 收藏使用同一 Access 身份边界，但与笔记收藏分库。
await import('./test-cpa-favorites.mjs')
