import assert from 'node:assert/strict'
import { onRequest as notes } from '../functions/api/favorites.js'
import { onRequest as cpa } from '../functions/api/cpa-favorites.js'
import { fetchJson, FavoriteSyncError, favoriteFailureKind, favoriteFailureText, LoginExpiredError, getFavorites, toggleNoteFavorite, favoriteIds, favoriteIssue, favoriteAuthExpired, favoriteAnonymousUnavailable, syncFailed } from '../docs/.vitepress/theme/favoritesApi.js'
import { createCpaFavorites } from '../docs/.vitepress/theme/cpaFavorites.js'

// 生产绑定缺失时都返回明确的 503，不访问 KV、不签发匿名凭证。
for (const [handler, url] of [[notes,'favorites'], [cpa,'cpa-favorites']]) {
  for (const env of [{KB_KV:{}}, {ANON_SECRET:'test'}, {KB_KV:{}, ANON_SECRET:' | '}]) {
    const result = await handler({request:new Request('https://example.test/api/'+url, {headers:{'Cf-Access-Authenticated-User-Email':'a@example.test'}}),env})
    assert.equal(result.status,503)
    assert.equal((await result.json()).code,'SYNC_NOT_CONFIGURED')
    assert.equal(result.headers.get('set-cookie'), null)
  }
}

const originalFetch = globalThis.fetch
const originalStorage = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
const local = new Map([['kb_visitor_id','v_test'],['kb_cpa_practice_v1',JSON.stringify({favorites:['tax001']})]])
const storage = { getItem:key=>local.get(key)??null,setItem:(key,value)=>local.set(key,value),removeItem:key=>local.delete(key),get length(){return local.size},key:i=>[...local.keys()][i]??null }
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}})
const scope = 'A'.repeat(43)
try {
  for (const [response,kind] of [
    [()=>json({code:'SYNC_NOT_CONFIGURED'},503),'not-configured'],
    [()=>json({error:'sync unavailable'},503),'not-configured'],
    [()=>new Response('',{status:503}),'unavailable'],
    [()=>new Response('',{status:429}),'unavailable'],
    [()=>new Response('',{status:404}),'missing'],
    [()=>json({code:'INVALID_ORIGIN'},403),'denied'],
    [()=>json({},409),'account-changed'],
    [()=>new Response('<html>not api</html>'),'format'],
    [()=>new Response('broken',{headers:{'content-type':'application/json'}}),'format']
  ]) {
    globalThis.fetch = async () => response()
    await assert.rejects(fetchJson('/api/cpa-favorites'),error=>error instanceof FavoriteSyncError && favoriteFailureKind(error)===kind && !!favoriteFailureText(kind))
  }
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
  await assert.rejects(fetchJson('/api/favorites'),error=>favoriteFailureKind(error)==='network')
  globalThis.fetch = async () => { throw new DOMException('timeout','AbortError') }
  await assert.rejects(fetchJson('/api/favorites'),error=>favoriteFailureKind(error)==='timeout')
  globalThis.fetch = async () => json({},401)
  await assert.rejects(fetchJson('/api/cpa-favorites'),LoginExpiredError)

  // 笔记失败时不显示未经验证的旧账号收藏；重试可恢复；来源拒绝不广播登录过期。
  globalThis.fetch = async () => json({scope,favorites:['math']})
  assert.deepEqual(await getFavorites(),['math'])
  globalThis.fetch = async () => json({code:'INVALID_ORIGIN'},403)
  await assert.rejects(toggleNoteFavorite('math'))
  assert.deepEqual(favoriteIds.value,[])
  assert.equal(favoriteIssue.value,'denied')
  assert.equal(favoriteAuthExpired.value,false)
  globalThis.fetch = async () => json({code:'SYNC_NOT_CONFIGURED'},503)
  await assert.rejects(getFavorites())
  assert.equal(syncFailed.value,true)
  assert.equal(favoriteIssue.value,'not-configured')
  globalThis.fetch = async () => json({code:'ANON_SESSION_UNAVAILABLE'},401)
  await assert.rejects(getFavorites())
  assert.equal(favoriteAnonymousUnavailable.value,true)
  assert.equal(favoriteAuthExpired.value,false)
  assert.equal(syncFailed.value,false)
  globalThis.fetch = async () => json({scope,favorites:['math']})
  await getFavorites()
  assert.equal(favoriteIssue.value,'')
  assert.equal(favoriteAnonymousUnavailable.value,false)
  assert.deepEqual(favoriteIds.value,['math'])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){throw new Error('storage denied')}}})
  await assert.rejects(getFavorites())
  assert.equal(favoriteIssue.value,'storage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})

  // CPA 无配置时仍能本地读旧收藏，明确导入之后才上传；账号已确认后的失败操作保留。
  globalThis.fetch = async () => json({code:'SYNC_NOT_CONFIGURED'},503)
  const model = createCpaFavorites({storage:()=>storage,onExpired:()=>assert.fail('must not expire')})
  await model.beginFavorites(['tax001','acc001'])
  assert.equal(model.status.value,'local')
  assert.equal(model.issue.value,'not-configured')
  assert.deepEqual(model.favorites.value,['tax001'])
  let writes = 0
  globalThis.fetch = async (url,init) => {
    if (init?.method==='POST') { writes++; return json({},503) }
    return json({scope,favorites:[]})
  }
  await model.retryFavorites()
  assert.equal(model.status.value,'synced')
  assert.equal(model.issue.value,'')
  assert.equal(writes,0)
  assert.equal(model.canImport.value,true)
  await model.toggleFavorite('acc001')
  assert.equal(model.status.value,'error')
  assert.equal(model.issue.value,'unavailable')
  assert.equal(model.pendingCount.value,1)
  globalThis.fetch = async (url,init) => {
    if (init?.method==='POST') {
      const body=JSON.parse(init.body)
      assert.equal(body.scope,scope)
      assert.deepEqual(body.operations,[{id:'acc001',action:'add'}])
      return json({scope,applied:body.operations})
    }
    return json({scope,favorites:[]})
  }
  await model.retryFavorites()
  assert.equal(model.pendingCount.value,0)
  assert.equal(model.issue.value,'')
  assert.deepEqual(model.favorites.value,['acc001'])
  model.dispose()
} finally {
  globalThis.fetch = originalFetch
  if (originalStorage) Object.defineProperty(globalThis,'localStorage',originalStorage)
  else delete globalThis.localStorage
}
console.log('收藏错误分类：共同配置缺失、404/503/429/409、登录/匿名凭证/来源拒绝、网络超时、格式及存储错误、CPA 队列重试通过')
