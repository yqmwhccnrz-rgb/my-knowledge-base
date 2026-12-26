<script setup>
import {ref, computed, onMounted} from 'vue'
import {withBase} from 'vitepress'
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
const recent = ref(null)
const shortcut = ref('Ctrl K')
const progress = ref('')
function search() {
  document.querySelector('.VPNavBar .DocSearch-Button')?.click()
}
onMounted(()=>{
  if (/Mac/.test(navigator.platform)) shortcut.value = '⌘ K'
  try {
    const last = localStorage.getItem('kb-last-note')
    recent.value = notes.value.find(c=>c.link.slice(1).replace('.html','.md')===last)
    const s = JSON.parse(localStorage.getItem('kb_cpa_practice_v1'))?.session
    if(s?.ids?.length && (s.index>0 || Object.keys(s.records||{}).length))
      progress.value = s.kind==='random' ? '随机一题' : '第 '+(s.index+1)+' / '+s.ids.length+' 题'
  } catch {}
})
</script>
<template>
  <div class="study-home">
    <div class="study-head">
      <h1 class="visually-hidden">我的知识库</h1>
      <button class="study-search" @click="search"><StudyIcon name="搜索"/>搜索笔记<kbd>{{shortcut}}</kbd></button>
    </div>
    <section v-if="recent || progress" class="study-resume">
      <h2>继续学习</h2>
      <a v-if="recent" :href="withBase(recent.link)">{{recent.title}} →</a>
      <a v-if="progress" :href="withBase('/cpa-practice.html')">CPA · {{progress}} →</a>
    </section>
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
          <span>{{c.title.replace(/笔记(（.*）)?$/, '').trim()}}</span><b aria-hidden="true">›</b>
        </a>
      </div>
    </section>
  </div>
</template>
