import assert from 'node:assert/strict'
import {englishFilters, englishPosition, restoreEnglishItem, dictationDrafts, dictationPosition,
  listeningId, listeningRequestedFilter, listeningFilter, listeningView, listeningTime, listeningRate, listeningRecent
} from '../docs/.vitepress/theme/english-progress.js'

assert.deepEqual(englishFilters({mode:'writing',level:'CET-6'}),{mode:'writing',level:'CET-6'})
assert.deepEqual(englishFilters({mode:'writing',level:{}}),{mode:'writing',level:'all'})
assert.deepEqual(englishFilters({mode:'constructor',level:'CET-4'}),{mode:'phrase',level:'CET-4'})
assert.deepEqual(englishFilters(null),{mode:'phrase',level:'all'})
assert.equal(englishPosition('b',[{id:'a'},{id:'b'}]),1)
assert.equal(englishPosition({id:'b'},[{id:'a'},{id:'b'}]),0)
assert.equal(englishPosition('invalid',[{id:'a'}]),0)

const empty={draft:'',answers:{},submitted:false,revealed:false}
assert.deepEqual(restoreEnglishItem({answers:{},submitted:true,revealed:true},'writing',{}),empty)
assert.deepEqual(restoreEnglishItem({draft:['bad']},'translation',{}),empty)
assert.deepEqual(restoreEnglishItem({draft:'old legal draft',revealed:true},'writing',{}),{...empty,draft:'old legal draft',revealed:true})
assert.deepEqual(restoreEnglishItem({draft:'',revealed:true},'translation',{}),{...empty,revealed:true})
assert.deepEqual(restoreEnglishItem({revealed:true},'longsentence',{}),{...empty,revealed:true})
assert.deepEqual(restoreEnglishItem({revealed:'true'},'longsentence',{}),empty)
const phrase={answers:{1:'A',2:'B'},bank:[{key:'A'},{key:'B'},{key:'C'}]}
assert.deepEqual(restoreEnglishItem({answers:{1:'C',2:'a',3:'A'},submitted:true},'phrase',phrase),{...empty,answers:{1:'C'}})
assert.deepEqual(restoreEnglishItem({answers:{1:'C',2:'A'},submitted:true},'phrase',phrase),{...empty,answers:{1:'C',2:'A'},submitted:true})
const article={questions:[{options:['a','b']},{options:['a','b','c']}]}
assert.deepEqual(restoreEnglishItem({answers:{0:1,1:'2',2:0},submitted:true},'reading',article),{...empty,answers:{0:1}})
assert.deepEqual(restoreEnglishItem({answers:{0:1,1:2},submitted:true},'reading',article),{...empty,answers:{0:1,1:2},submitted:true})
assert.deepEqual(restoreEnglishItem({answers:{0:1,1:2},submitted:'true'},'reading',article),{...empty,answers:{0:1,1:2}})

assert.deepEqual(dictationDrafts({d001:'text',d002:45,d003:null,d004:'',d999:'valid older draft',constructor:'bad'}),{d001:'text',d004:'',d999:'valid older draft'})
assert.deepEqual(dictationDrafts(['text']),{})
const rows=[{unit:1,group:1},{unit:1,group:2},{unit:2,group:1},{unit:2,group:3}]
assert.deepEqual(dictationPosition({unit:2,group:3},rows),{unit:2,group:3})
assert.deepEqual(dictationPosition({unit:2,group:99},rows),{unit:2,group:1})
assert.deepEqual(dictationPosition({unit:'2',group:4},rows),{unit:1,group:1})

const groups=[3,2,2,2,20].map(n=>({parts:Array.from({length:n},(_,i)=>({start:i}))}))
assert.deepEqual(listeningId('c5-05-2'),{chapter:4,row:5,clip:2})
for(const id of [null,{},'c0-01','c5-00','c5-05-0','c5-9007199254740992','c5-05?foo']) assert.equal(listeningId(id),null)
assert.deepEqual(listeningRequestedFilter('c5-05-2',groups),{c:4,p:4,single:true})
assert.equal(listeningRequestedFilter('c5-99',groups),null)
assert.deepEqual(listeningFilter({c:4,p:9,single:true},groups),{c:4,p:9,single:true,migratedOpen:null})
assert.deepEqual(listeningFilter({c:4,p:1},groups,()=> 'c5-05-2'),{c:4,p:4,single:true,migratedOpen:'c5-05-2'})
assert.deepEqual(listeningFilter({c:4,p:1},groups,()=> ({id:'c5-05'})),{c:4,p:3,single:true,migratedOpen:null})
assert.deepEqual(listeningFilter({c:4,p:1},groups,()=> 'c5-18'),{c:4,p:3,single:true,migratedOpen:null})
assert.deepEqual(listeningFilter({c:'4',p:8,single:true},groups),{c:0,p:0,single:true,migratedOpen:null})
assert.deepEqual(listeningFilter({c:3,p:999,single:true},groups),{c:3,p:0,single:true,migratedOpen:null})
assert.deepEqual(listeningView({en:true,zh:'false'}),{en:true,zh:false})
assert.deepEqual(listeningView({en:false,zh:true}),{en:false,zh:true})
assert.deepEqual(listeningView('bad'),{en:false,zh:false})
assert.equal(listeningTime(5.5,30),5.5)
assert.equal(listeningTime(0,30),0)
for (const value of ['5',-1,{},null,NaN,Infinity,31]) assert.equal(listeningTime(value,30),null)
assert.equal(listeningRate(1.25,[1,1.25]),1.25)
assert.equal(listeningRate('1.25',[1,1.25]),1)
const recent={name:'英语听力',title:'讲座一',time:1000,search:'?resume=c5-05-2'}
assert.deepEqual(listeningRecent(recent),recent)
for (const value of [{...recent,name:{}},{...recent,title:{}},{...recent,time:'1000'},{...recent,search:'//example.com'},{...recent,search:'?resume=c5-05&other=x'},null]) assert.equal(listeningRecent(value),null)
console.log('英语筛选、草稿、作答、听写、听力旧进度及首页记录恢复测试通过')
