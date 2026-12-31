<script setup>
import AnonymousFavoriteRecovery from './AnonymousFavoriteRecovery.vue'
import {ref, computed, onMounted, onBeforeUnmount} from 'vue'
import {useData, withBase} from 'vitepress'
import {useProgress} from './studyProgress.js'
import {quizRecent} from './quiz-progress.js'
import {listeningRecent} from './english-progress.js'
import {recentNotes, requestResume, sectionBookmarks} from './readingHistory.js'
import {getFavorites, syncFailed, favoriteIds, favoriteAuthExpired, favoriteIssueText} from './favoritesApi.js'
import StudyIcon from './StudyIcon.vue'

const props = defineProps({cards: {type:Array, default:()=>[]}})
const groups = useData().theme.value.groups
const category = ref(groups[0].name)
const visible = computed(() => {
  const group = groups.find(g => g.name === category.value)
  return props.cards.filter(card => group.ids.some(id => card.link === '/notes/' + id + '.html'))
})
const recent = ref([])
function continueStudy(event, row) {
  if (row.path) requestResume(event, row)
}
const savedNotes = computed(() => favoriteIds.value.map(id => props.cards.find(c => c.link === '/notes/'+id+'.html')).filter(Boolean))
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
function loadSaved() { return getFavorites().catch(() => {}) }
const shortcut = ref('Ctrl K')

function search() {
  document.querySelector('.VPNavBar .DocSearch-Button')?.click()
}
const activities = [
  [useProgress('listen', true), '/listening.html'],
  [useProgress('cpa-v1'), '/cpa-practice.html'],
  [useProgress('quiz-v1'), '/quiz.html']
]
function loadHistory() {
  recent.value = recentNotes().map(row => {
    const card = props.cards.find(c => c.link.slice(1).replace('.html','.md') === row.path)
    return card && {...row, card}
  }).filter(Boolean)
  for (const [{read, remove}, link] of activities) {
    let item = read('recent', { repair:link === '/quiz.html' || link === '/listening.html' })
    if (link === '/quiz.html') {
      const normalized = quizRecent(item)
      if (item !== null && !normalized) remove('recent')
      item = normalized
    } else if (link === '/listening.html') {
      const normalized = listeningRecent(item)
      if (item !== null && !normalized) remove('recent')
      item = normalized
    }
    if (item?.name && typeof item.search === 'string') recent.value.push({ ...item, card: { title:item.name, link:link + item.search } })
  }
  recent.value = recent.value.sort((a,b) => (b.time ?? -1) - (a.time ?? -1)).slice(0,3)
  loadSections()
}
onMounted(()=>{
  if (/Mac/.test(navigator.platform)) shortcut.value = '⌘ K'
  loadHistory()
  window.addEventListener('storage',loadHistory)
  loadSaved()

})
onBeforeUnmount(()=>{
  window.removeEventListener('storage',loadHistory)
})
</script>
<template>
  <div class="study-home">
    <div class="study-head">
      <h1 class="visually-hidden">我的知识库</h1>
      <button class="study-search" @click="search"><StudyIcon name="搜索"/>搜索笔记<kbd>{{shortcut}}</kbd></button>
    </div>
    <AnonymousFavoriteRecovery />
    <p v-if="favoriteAuthExpired" role="status">登录已过期，<button @click="loadSaved">重新验证</button></p>
    <p v-if="syncFailed" role="status">收藏同步失败。{{ favoriteIssueText }} <button @click="loadSaved">重试</button></p>
    <div v-if="recent.length || saved.length" class="study-personal">
      <section v-if="recent.length">
        <h2>继续学习</h2>
        <a v-for="row in recent" :key="row.card.link" :href="withBase(row.card.link)" @click="continueStudy($event,row)">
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
  </div>
</template>
