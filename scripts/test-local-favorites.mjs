import assert from 'node:assert/strict'
import {createLocalFavorites, NOTE_PREFIX, CPA_PREFIX, CPA_LEGACY_KEY} from '../docs/.vitepress/theme/localFavorites.js'

const data = new Map()
let failWrite = false, failRead = false
const store={
  get length(){if(failRead) throw Error('read blocked');return data.size},
  key:i=>[...data.keys()][i]||null,
  getItem:key=>data.get(key)??null,
  setItem(key,value){if(failWrite)throw Error('write blocked');data.set(key,value)}
}
const storage=()=>store
const legacy=JSON.stringify({favorites:['acc001','acc001','tax001','invalid'],progress:{point:3}})
const oldQueue='kb_cpa_favorite_ops_v2:'+ 'A'.repeat(43)+':tax001'
store.setItem(CPA_LEGACY_KEY,legacy)
store.setItem(oldQueue,'{"action":"add","token":"old"}')
store.setItem('kb_visitor_id','v_old')
const options={prefix:CPA_PREFIX,legacyKey:CPA_LEGACY_KEY,storage}
const a=createLocalFavorites(options), b=createLocalFavorites(options)
a.beginFavorites(['acc001','tax001','acc002'])
b.beginFavorites(['acc001','tax001','acc002'])
assert.deepEqual(a.favorites.value,['acc001','tax001'])
assert.equal(a.toggleFavorite('acc001'),true)
assert.equal(b.toggleFavorite('acc002'),true)
a.load()
assert.deepEqual(new Set(a.favorites.value),new Set(['tax001','acc002']))
const fresh=createLocalFavorites(options)
fresh.beginFavorites(['acc001','tax001','acc002'])
assert.deepEqual(new Set(fresh.favorites.value),new Set(['tax001','acc002']))
assert.equal(fresh.toggleFavorite('not-known'),false)
failWrite=true
assert.equal(fresh.toggleFavorite('acc001'),false)
assert.equal(fresh.storageWarning.value,true)
assert.equal(fresh.favorites.value.includes('acc001'),false)
failWrite=false
assert.equal(fresh.toggleFavorite('acc001'),true)
failRead=true
assert.equal(fresh.load(),false)
assert.equal(fresh.favorites.value.includes('acc001'),true)
failRead=false
const note=createLocalFavorites({prefix:NOTE_PREFIX,storage})
note.load()
assert.deepEqual(note.favorites.value,[])
assert.equal(note.toggleFavorite('math'),true)
assert.equal(note.toggleFavorite('interest'),true)
assert.equal(note.toggleFavorite('math'),true)
assert.deepEqual(note.favorites.value,['interest'])
assert.equal(store.getItem(CPA_LEGACY_KEY),legacy)
assert.equal(store.getItem(oldQueue),'{"action":"add","token":"old"}')
assert.equal(store.getItem('kb_visitor_id'),'v_old')
assert.equal(note.toggleFavorite('a/b'),false)
console.log('本机收藏：旧 CPA 数据和账号队列保留、跨标签独立写入与取消防复活、存储失败不误报、笔记/题目分离通过')
