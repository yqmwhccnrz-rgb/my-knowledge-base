// 身份与数据隔离单元测试（P0-2）：用 Web Crypto + mock KV/Request 覆盖关键安全分支。
// 运行：node scripts/test-auth.mjs（不依赖 Cloudflare 环境）
import './note-favorite-ids.mjs'
import { onRequest } from '../functions/api/favorites.js'
import assert from 'node:assert/strict'
import { signSession, verifySession, resolveIdentity } from '../functions/_auth.js'

const env = { ANON_SECRET: 'test-secret-key-for-unit-tests-0123456789' }

function req(headers = {}) {
  return new Request('https://example.com/api/favorites', { headers })
}
function mockKV() {
  const store = new Map()
  const metadata = new Map()
  return {
    get: async (k) => (store.has(k) ? store.get(k) : null),
    put: async (k, v, options) => { store.set(k, v); metadata.set(k, options?.metadata) },
    list: async ({prefix}) => ({keys: [...store.keys()].filter(name => name.startsWith(prefix)).map(name => ({name, metadata: metadata.get(name)})), list_complete: true}),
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

function noteRequest(kv, email, body, headers = {}) {
  const r = new Request('https://example.com/api/favorites', {
    method: body ? 'POST' : 'GET',
    headers: { 'Cf-Access-Authenticated-User-Email': email, 'x-kb-favorites-version': '2', 'content-type': 'application/json', ...headers },
    ...(body ? {body: JSON.stringify(body)} : {})
  })
  return onRequest({request: r, env: {...env, KB_KV: kv}})
}

await atest('笔记收藏并发写入不同笔记不会覆盖，旧收藏透明迁移', async () => {
  const kv = mockKV(), email = 'test@example.com'
  kv._store.set('fav:email:' + email, JSON.stringify(['finance','math']))
  const first = await noteRequest(kv,email)
  assert.equal(first.headers.get('cache-control'), 'private, no-store')
  const {scope, favorites} = await first.json()
  assert.deepEqual(favorites, ['finance','math'])
  // 两设备同时添加，各自返回独立确认。
  const ops = [{scope,id:'micro',action:'add'},{scope,id:'interest',action:'add'},{scope,id:'math',action:'remove'}]
  const replies = await Promise.all(ops.map(op => noteRequest(kv,email,op)))
  for (let i=0;i<ops.length;i++) {
    assert.equal(replies[i].status,200)
    const {id, action} = ops[i]
    assert.deepEqual(await replies[i].json(), {scope,applied:{id,action}})
  }
  let data = await (await noteRequest(kv,email)).json()
  assert.deepEqual(new Set(data.favorites), new Set(['finance','micro','interest']))
  assert.equal(kv._store.get('fav:email:' + email), '["finance","math"]')
  await noteRequest(kv,email,ops[2])
  data = await (await noteRequest(kv,email)).json()
  assert.ok(!data.favorites.includes('math'))
  await noteRequest(kv,email,{scope,id:'math',action:'add'})
  data = await (await noteRequest(kv,email)).json()
  assert.ok(data.favorites.includes('math'))
  const old = await noteRequest(kv,email,null,{'x-kb-favorites-version':'1'})
  assert.deepEqual(await old.json(),data.favorites)
  // 旧数组格式异常时不能冒充有效数据，也不覆盖旧记录。
  kv._store.set('fav:email:' + email, '{')
  await assert.rejects(() => noteRequest(kv,email), SyntaxError)
  assert.equal(kv._store.get('fav:email:' + email), '{')
})

await atest('笔记旧账号 scope 不可写入新账号，旧版无 scope 写入须刷新', async () => {
  const kv = mockKV()
  const a = await (await noteRequest(kv,'a@example.com')).json()
  const b = await (await noteRequest(kv,'b@example.com')).json()
  assert.notEqual(a.scope,b.scope)
  assert.equal((await noteRequest(kv,'b@example.com',{scope:a.scope,id:'math',action:'add'})).status,409)
  assert.equal((await noteRequest(kv,'b@example.com',{id:'math',action:'add'})).status,409)
  assert.equal((await noteRequest(kv,'b@example.com',{scope:b.scope,id:'not-a-real-note',action:'add'})).status,400)
  assert.equal((await noteRequest(kv,'b@example.com',{scope:b.scope,id:'math',action:'add'},{origin:'https://evil.example'})).status,403)
  assert.deepEqual((await (await noteRequest(kv,'b@example.com')).json()).favorites,[])
})

await atest('笔记匿名 Cookie 与新协议 scope 保留旧收藏', async () => {
  const kv = mockKV()
  kv._store.set('fav:vid:v_alice', '["math"]')
  const headers = {'x-visitor-id':'v_alice','x-kb-favorites-version':'2'}
  const get = await onRequest({request:req(headers),env:{...env,KB_KV:kv}})
  const cookie = get.headers.get('set-cookie').match(/kb_sid=([^;]+)/)[0]
  const {scope,favorites} = await get.json()
  assert.deepEqual(favorites,['math'])
  const post = await onRequest({request:new Request('https://example.com/api/favorites',{method:'POST',headers:{...headers,cookie,'content-type':'application/json'},body:JSON.stringify({scope,id:'micro',action:'add'})}),env:{...env,KB_KV:kv}})
  assert.equal(post.status,200)
  assert.deepEqual(new Set((await (await onRequest({request:req({...headers,cookie}),env:{...env,KB_KV:kv}})).json()).favorites),new Set(['math','micro']))
})

await atest('畸形匿名 Cookie 返回明确 401，旧访客不可重新认领，显式新身份不接触旧收藏', async () => {
  const kv = mockKV()
  const config = {...env, KB_KV:kv}
  const headers = {'x-visitor-id':'v_old','x-kb-favorites-version':'2'}
  const first = await onRequest({request:req(headers),env:config})
  assert.equal(first.status,200)
  const oldCookie = first.headers.get('set-cookie').match(/kb_sid=([^;]+)/)[0]
  kv._store.set('fav:vid:v_old','["math"]')
  const expiredToken=await signSession('v_old',env,Math.floor(Date.now()/1000)-31*86400)
  for (const cookie of ['kb_sid=%', 'kb_sid=%E0%A4%A', 'kb_sid=tampered', 'kb_sid='+encodeURIComponent(expiredToken), '']) {
    const result=await onRequest({request:req({...headers,cookie}),env:config})
    assert.equal(result.status,401)
    assert.deepEqual(await result.json(),{error:'unauthorized',code:'ANON_SESSION_UNAVAILABLE'})
    // 迟到的旧 401 不能撤销另一标签页刚取得的新 Cookie。
    assert.equal(result.headers.get('set-cookie'),null)
  }
  assert.equal(kv._store.get('fav:vid:v_old'),'["math"]')
  assert.ok(kv._store.has('claim:v_old'))
  const fresh=await onRequest({request:req({...headers,'x-visitor-id':'v_new',cookie:'kb_sid=%'}),env:config})
  assert.equal(fresh.status,200)
  assert.deepEqual((await fresh.json()).favorites,[])
  // 服务端仍接受原始有效签名，说明恢复新身份并未清除原账号数据。
  const original=await onRequest({request:req({...headers,cookie:oldCookie}),env:config})
  assert.deepEqual((await original.json()).favorites,['math'])
  // Access 认证优先，不因无关的畸形匿名 Cookie 失效。
  const access=await onRequest({request:req({...headers,cookie:'kb_sid=%','cf-access-authenticated-user-email':'a@example.com'}),env:config})
  assert.equal(access.status,200)
})

console.log(`\n通过 ${pass} 项测试`)

// CPA 收藏使用同一 Access 身份边界，但与笔记收藏分库。
await import('./test-cpa-favorites.mjs')

await import("./test-favorite-diagnostics.mjs")
