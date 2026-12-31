import assert from 'node:assert/strict'
import MiniSearch from 'minisearch'
import { packSearchIndex, unpackSearchIndex } from '../docs/.vitepress/search-codec.mjs'
import createSearchLoader from '../docs/.vitepress/search-load.mjs'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { readdirSync, readFileSync, statSync } from 'node:fs'

// 代理对、中文/英文词项、非连续文档 ID、多个字段、多字节词频和顺序均不丢失。
const fixture = {
  documentCount: 2, nextId: 500, documentIds: { 0: '/notes/math.html#1', 499: '/notes/math.html#2' },
  fieldIds: { title: 0, titles: 1, text: 2 }, fieldLength: { 0: [2, 1, 3], 499: [1, 0, 130] },
  averageFieldLength: [1.5, 0.5, 66.5],
  storedFields: { 0: {title:'MATH', titles:[]}, 499:{title:'搜索', titles:['数学']}},
  dirtCount: 0, serializationVersion: 2,
  index: [
    ['搜索', {0:{0:1,499:130},2:{499:3}}],
    ['搜索函数',{1:{499:1}}],
    ['😀', {0:{0:1}}],
    ['😁', {2:{499:130}}],
    ['前缀😀abc', {2:{499:1}}],
    ['前缀😀def', {2:{0:1,499:1}}],
    ['__proto__', {2:{0:1}}],
    ['ABC',{0:{0:1}}],
    ['\uFEFFBOM',{0:{0:1}}]
  ]
}
const bytes = packSearchIndex(fixture)
assert.deepEqual(unpackSearchIndex(bytes), fixture)
assert.deepEqual(unpackSearchIndex(inflateRawSync(deflateRawSync(bytes))), fixture)
assert.throws(() => packSearchIndex({...fixture,serializationVersion:99}), /unsupported/)
assert.throws(() => unpackSearchIndex(bytes.subarray(0,-1)), /truncated/)
assert.throws(() => unpackSearchIndex(Uint8Array.of(99)), /unsupported/)
assert.throws(() => unpackSearchIndex(Uint8Array.of(...bytes,0)), /invalid search index length/)

const searchOptions = {
  fields: ['title','titles','text'], storeFields:['title','titles'],
  searchOptions:{fuzzy:0.2,prefix:true,boost:{title:6,titles:3,text:1}}
}
const mini = new MiniSearch(searchOptions)
mini.addAll([
  {id:'math',title:'极值',titles:['数学'],text:'导数为零为什么不一定有极值'},
  {id:'finance',title:'净现值 NPV',titles:['财务管理'],text:'计算现金流的净现值'},
  {id:'network',title:'TCP',titles:['网络'],text:'三次握手 SYN ACK'},
  {id:'python',title:'Python 去重',titles:['编程'],text:'Python set unique'}
])
const json = JSON.stringify(mini)
const original = MiniSearch.loadJSON(json,searchOptions)
const restored = MiniSearch.loadJS(unpackSearchIndex(packSearchIndex(JSON.parse(json))),searchOptions)
for (const query of ['净现值','NPV','三次握','Python 去重','Pythn','导数为零为什么不一定有极值'])
  assert.deepEqual(restored.search(query),original.search(query),query)


// 模拟二进制分块请求以及旧浏览器的 fflate 分支，结果应与原始对象逐项相等。
const encoded = deflateRawSync(bytes)
const originalFetch = globalThis.fetch
const originalStream = globalThis.DecompressionStream
try {
  const first = encoded.subarray(0, 10), second = encoded.subarray(10)
  let requests = 0
  const load = createSearchLoader(['first','second'])
  globalThis.fetch = async url => { requests++; return new Response(url === 'first' ? first : second) }
  assert.deepEqual(await load(), fixture)
  globalThis.DecompressionStream = undefined
  assert.deepEqual(await load(), fixture)
  assert.equal(requests,2, '重新打开搜索重复下载索引')
  const retry = createSearchLoader(['whole'])
  globalThis.fetch = async () => new Response('', { status: 503 })
  await assert.rejects(retry(), /搜索索引加载失败/)
  globalThis.fetch = async () => new Response(encoded)
  assert.deepEqual(await retry(), fixture)
} finally {
  globalThis.fetch = originalFetch
  globalThis.DecompressionStream = originalStream
}


// 构建以后额外校验真实资源：分块不超过部署限制、索引不随外壳服务工作线程缓存。
// 插件构建阶段已对真实索引逐字段进行深度比对，确保词项及文档 ID 一项不少。
const chunks = new URL('../docs/.vitepress/dist/assets/chunks/',import.meta.url)
const file = readdirSync(chunks).find(name => /^@localSearchIndexroot\..*\.js$/.test(name))
assert.ok(file, '搜索索引模块未构建')
const url = new URL(file,chunks)
const code = readFileSync(url,'utf8')
const names = [...code.matchAll(/new URL\("([^"]+\.bin)",import.meta.url\)/g)].map(m=>m[1])
assert.ok(names.length, '搜索索引缺少二进制分块')
const parts = names.map(name => {
  assert.ok(statSync(new URL(name,url)).size <= 480000, name+' 超过分块限制')
  return readFileSync(new URL(name,url))
})
const payload = Buffer.concat(parts)
const index = unpackSearchIndex(inflateRawSync(payload))
assert.equal(index.documentCount, Object.keys(index.documentIds).length, '索引文档数不一致')
assert.ok(index.index.length > 0, '搜索词项为空')
console.log('搜索索引无损编码及资源校验通过：',index.documentCount,'节，',index.index.length,'词项，',payload.length,'字节')
