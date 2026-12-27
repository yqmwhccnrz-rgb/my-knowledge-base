<script setup>
import {ref, computed, onMounted, onBeforeUnmount} from 'vue'
import {useData, withBase} from 'vitepress'
import {recentNotes, requestResume, sectionBookmarks} from './readingHistory.js'
import {getFavorites, syncFailed} from './favoritesApi.js'
import StudyIcon from './StudyIcon.vue'

const props = defineProps({cards: {type:Array, default:()=>[]}})
import { entries } from './courseGroups.js'
const groups = useData().theme.value.groups
const shortcuts = [['笔记','全站导览','notes/overview'], ...entries.slice(0,3)]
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
  let ids
  try { ids = await getFavorites() } catch { return }
  savedNotes.value = ids.map(id => props.cards.find(c => c.link === '/notes/'+id+'.html')).filter(Boolean)
}
const shortcut = ref('Ctrl K')

function search() {
  document.querySelector('.VPNavBar .DocSearch-Button')?.click()
}
onMounted(()=>{
  if (/Mac/.test(navigator.platform)) shortcut.value = '⌘ K'
  recent.value = recentNotes().map(row => {
    const card = props.cards.find(c => c.link.slice(1).replace('.html','.md') === row.path)
    return card && {...row, card}
  }).filter(Boolean).slice(0,3)
  loadSections()
  window.addEventListener("storage",loadSections)
  loadSaved()
  window.addEventListener('kb-fav-changed',loadSaved)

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
      <a v-for="[icon,title,url] in shortcuts" :key="url" :href="withBase('/'+url+'.html')">
        <StudyIcon :name="icon"/>{{title}}
      </a>
    </nav>
    <section class="study-library">
      <div class="study-heading"><h2>课程笔记</h2></div>
      <div class="study-tabs" role="group" aria-label="课程分类">
        <button v-for="group in groups" :key="group.name" :aria-pressed="category===group.name" @click="category=group.name">{{group.name}}</button>
      </div>
      <div class="study-list" :key="category">
        <a v-for="c in visible" :key="c.link" :href="withBase(c.link)">
          <span>{{shortTitle(c.title)}}</span><b aria-hidden="true">›</b>
        </a>
      </div>
    </section>
    <p v-if="syncFailed" role="status">收藏同步失败，<button @click="loadSaved">重试</button></p>
    <div v-if="recent.length || saved.length" class="study-personal">
      <section v-if="recent.length">
        <h2>最近阅读</h2>
        <a v-for="row in recent" :key="row.path" :href="withBase(row.card.link)+(row.id?'#'+encodeURIComponent(row.id):'')" @click="requestResume($event,row)">
          <span>{{shortTitle(row.card.title)}}</span><small>{{row.title}}</small>
        </a>
      </section>
      <section v-if="saved.length"><details><summary>我的收藏（{{saved.length}}）</summary>
        <div class="study-heading">

          <button v-if="saved.length>5" :aria-expanded="showAll" @click="showAll=!showAll">{{showAll?'收起':'查看全部'}}</button>
        </div>
        <a v-for="card in showAll?saved:saved.slice(0,5)" :key="card.link" :href="withBase(card.link)">{{shortTitle(card.title)}}<small v-if="card.section" :title="card.section">{{card.section}}</small><small v-else aria-hidden="true">›</small></a>
      </details></section>
    </div>
  </div>
</template>
