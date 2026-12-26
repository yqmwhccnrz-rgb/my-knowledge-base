<script setup>
import {ref, computed, onMounted} from 'vue'
import {withBase} from 'vitepress'
import StudyIcon from './StudyIcon.vue'

const props = defineProps({cards: {type:Array, default:()=>[]}})
const groups = {
  数理经济:'math interest econometrics micro macro',
  金融:'finance securities',
  CPA:'accounting audit tax econlaw finmgr strategy',
  '408':'datastructure coa network os',
  编程:'welcome java python matlab database',
  数据科学:'datamining ml mltheory'
}
const entries = [
  ['练习','习题测试','练习与模拟考试','quiz'],
  ['CPA','CPA 刷题','六科分章练习','cpa-practice'],
  ['英语','英语练习','阅读、写作与翻译','reading'],
  ['听力','英语听力','逐句听读与对照','listening']
]
const notes = computed(()=>props.cards.filter(c=>!c.link.endsWith('/overview.html')))
const category = ref('全部')
const visible = computed(()=>notes.value.filter(c=>category.value==='全部'||groups[category.value].split(' ').includes(c.link.split('/').pop().split('.')[0])))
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
      <h1>我的知识库</h1>
      <button class="study-search" @click="search"><StudyIcon name="搜索"/>搜索课程、公式或知识点<kbd>{{shortcut}}</kbd></button>
    </div>
    <section v-if="recent || progress" class="study-resume">
      <h2>继续学习</h2>
      <a v-if="recent" :href="withBase(recent.link)">{{recent.title}} →</a>
      <a v-if="progress" :href="withBase('/cpa-practice.html')">CPA · {{progress}} →</a>
    </section>
    <nav class="study-actions" aria-label="常用练习">
      <a v-for="[icon,title,detail,url] in entries" :key="url" :href="withBase('/'+url+'.html')">
        <span><StudyIcon :name="icon"/></span><strong>{{title}}</strong><small>{{detail}}</small>
      </a>
    </nav>
    <section class="study-library">
      <div class="study-heading"><h2>课程笔记</h2><a :href="withBase('/notes/overview.html')">全站导览 →</a></div>
      <div class="study-tabs" role="group" aria-label="课程分类">
        <button v-for="group in ['全部',...Object.keys(groups)]" :key="group" :aria-pressed="category===group" @click="category=group">{{group}}</button>
      </div>
      <div class="study-list">
        <a v-for="c in visible" :key="c.link" :href="withBase(c.link)">
          <StudyIcon name="笔记"/><span>{{c.title.replace(/笔记(（.*）)?$/, '').trim()}}</span><b>›</b>
        </a>
      </div>
    </section>
  </div>
</template>
