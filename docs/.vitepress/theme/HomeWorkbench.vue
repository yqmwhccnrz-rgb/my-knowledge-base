<script setup>
import {ref, computed, onMounted, onBeforeUnmount} from 'vue'
import {withBase} from 'vitepress'
import {recentNotes, requestResume, sectionBookmarks} from './readingHistory.js'
import {getFavorites} from './favoritesApi.js'
import StudyIcon from './StudyIcon.vue'

const props = defineProps({cards: {type:Array, default:()=>[]}})
// 用数组固定标签顺序，避免数字键 408 排到 CPA 前面。
const groups = [
  { name: 'CPA', ids: ['accounting', 'audit', 'tax', 'econlaw', 'finmgr', 'strategy'] },
  { name: '数学与经济金融', ids: ['math', 'interest', 'econometrics', 'micro', 'macro', 'finance', 'securities'] },
  { name: '408', ids: ['datastructure', 'coa', 'network', 'os'] },
  { name: '编程与数据科学', ids: ['welcome', 'java', 'python', 'matlab', 'database', 'datamining', 'ml', 'mltheory'] }
]
const entries = [
  ['练习','习题测试','quiz'],
  ['CPA','CPA 刷题','cpa-practice'],
  ['英语','英语练习','reading'],
  ['听力','英语听力','listening']
]
const category = ref(groups[0].name)
const visible = computed(() => {
  const group = groups.find(g => g.name === category.value)
  return props.cards.filter(card => group.ids.some(id => card.link === '/notes/' + id + '.html'))
})
const recent = ref([])
const savedNotes = ref([])
const savedSections = ref([])
const saved = computed(() => [...savedSections.value, ...savedNotes.value])
function loadSections() {
  savedSections.value = sectionBookmarks().flatMap(row => {
    const card = props.cards.find(c => c.link.slice(1).replace('.html','.md') === row.path)
    return card ? [{ title:card.title, section:row.title, link:card.link+'#'+encodeURIComponent(row.id) }] : []
  })
}
const showAll = ref(false)
const shortTitle = title => title.replace(/笔记(（.*）)?$/, '').trim()
async function loadSaved() {
  const ids = await getFavorites()
  savedNotes.value = ids.map(id => props.cards.find(c => c.link === '/notes/'+id+'.html')).filter(Boolean)
}
const shortcut = ref('Ctrl K')
const progress = ref('')
function search() {
  document.querySelector('.VPNavBar .DocSearch-Button')?.click()
}
onMounted(()=>{
  if (/Mac/.test(navigator.platform)) shortcut.value = '⌘ K'
  recent.value = recentNotes().map(row => {
    const card = props.cards.find(c => c.link.slice(1).replace('.html','.md') === row.path)
    return card && {...row, card}
  }).filter(Boolean)
  loadSections()
  window.addEventListener("storage",loadSections)
  loadSaved().catch(()=>{})
  window.addEventListener('kb-fav-changed',loadSaved)
  try {
    const s = JSON.parse(localStorage.getItem('kb_cpa_practice_v1'))?.session
    if(s?.ids?.length && (s.index>0 || Object.keys(s.records||{}).length))
      progress.value = s.kind==='random' ? '随机一题' : '第 '+(s.index+1)+' / '+s.ids.length+' 题'
  } catch {}
})
onBeforeUnmount(()=>{
  window.removeEventListener('kb-fav-changed',loadSaved)
  window.removeEventListener('storage',loadSections)
})
</script>
<template>
  <div class="study-home">
    <div class="study-head">
      <h1 class="visually-hidden">我的知识库</h1>
      <button class="study-search" @click="search"><StudyIcon name="搜索"/>搜索笔记<kbd>{{shortcut}}</kbd></button>
    </div>
    <nav class="study-actions" aria-label="常用练习">
      <a v-for="[icon,title,url] in entries" :key="url" :href="withBase('/'+url+'.html')">
        <StudyIcon :name="icon"/>{{title}}
      </a>
    </nav>
    <section class="study-library">
      <div class="study-heading"><h2>课程笔记</h2><a :href="withBase('/notes/overview.html')">全站导览</a></div>
      <div class="study-tabs" role="group" aria-label="课程分类">
        <button v-for="group in groups" :key="group.name" :aria-pressed="category===group.name" @click="category=group.name">{{group.name}}</button>
      </div>
      <div class="study-list">
        <a v-for="c in visible" :key="c.link" :href="withBase(c.link)">
          <span>{{shortTitle(c.title)}}</span><b aria-hidden="true">›</b>
        </a>
      </div>
    </section>
    <div v-if="recent.length || progress || saved.length" class="study-personal">
      <section v-if="recent.length || progress">
        <h2>最近学习</h2>
        <a v-if="progress" :href="withBase('/cpa-practice.html')"><span>CPA 刷题</span><small>{{progress}}</small></a>
        <a v-for="row in recent" :key="row.path" :href="withBase(row.card.link)+(row.id?'#'+encodeURIComponent(row.id):'')" @click="requestResume($event,row)">
          <span>{{shortTitle(row.card.title)}}</span><small>{{row.title}}</small>
        </a>
      </section>
      <section v-if="saved.length">
        <div class="study-heading">
          <h2>我的收藏</h2>
          <button v-if="saved.length>5" :aria-expanded="showAll" @click="showAll=!showAll">{{showAll?'收起':'查看全部'}}</button>
        </div>
        <a v-for="card in showAll?saved:saved.slice(0,5)" :key="card.link" :href="withBase(card.link)">{{shortTitle(card.title)}}<small v-if="card.section" :title="card.section">{{card.section}}</small><small v-else aria-hidden="true">›</small></a>
      </section>
    </div>
  </div>
</template>
