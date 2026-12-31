import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = file => readFileSync(new URL('../docs/public/' + file, import.meta.url), 'utf8')
const listeners = {}
const origin = 'https://example.pages.dev'
const self = {
  location: new URL(origin),
  addEventListener(name, handler) { listeners[name] = handler },
  clients: { claim() {} }
}
const deleted = []
runInNewContext(source('sw.js'), {
  self, URL,
  caches: {
    keys: async () => ['kb-cache-v5', 'unrelated'],
    delete: async key => deleted.push(key)
  }
})
let activation
listeners.activate({ waitUntil(promise) { activation = promise } })
await activation
assert.deepEqual(deleted, ['kb-cache-v5'])
for (const path of ['/api/favorites', '/data/questions-cpa.json', '/data/questions-cpa-index.json', '/data/questions-cpa-Accounting.json',
  '/assets/notes_math.md.hash.js',
  '/assets/chunks/@localSearchIndexroot.hash.js', '/assets/search/hash.bin', '/listening/c1-01.m4a']) {
  listeners.fetch({ request: new Request(origin + path), respondWith() { assert.fail(path) } })
}

let page = 'quiz'
let reloads = 0
const serviceWorker = {
  controller: {},
  register: async () => ({ addEventListener() {} }),
  addEventListener: self.addEventListener
}
runInNewContext(source('register-sw.js'), {
  navigator: { serviceWorker }, window: { addEventListener: self.addEventListener, location: { reload() { reloads++ } } },
  location: { hostname: self.location.hostname },
  document: { querySelector: selector => selector.split(', ').includes('.' + page) }
})
listeners.load()
await new Promise(resolve => setImmediate(resolve))
for (page of ['quiz', 'cpa-practice', 'rd', 'dict-wrap', 'listen']) {
  listeners.controllerchange()
  assert.equal(reloads, 0, page)
}
page = 'study-home'
listeners.controllerchange()
listeners.controllerchange()
assert.equal(reloads, 1)
console.log('缓存清理、数据与音频直连、练习页更新保护通过')
