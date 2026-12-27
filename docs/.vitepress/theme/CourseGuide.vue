<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { entries, descriptions, anchors } from './courseGroups.js'

const { frontmatter } = useData()
const courses = frontmatter.value.courses
const sections = useData().theme.value.groups.map(({name, ids}, i) => ({
  name, anchor: anchors[i],
  rows: ids.flatMap(id => {
    const course = courses.find(c => c.path === '/notes/' + id + '.html')
    if (!course) return []
    const [title, summary] = descriptions[id]
    return [{ ...course, title, summary }]
  })
}))
const active = ref(0)
const bar = ref(null)
function update() {
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    active.value = sections.length - 1
    return
  }
  const line = bar.value.getBoundingClientRect().bottom + 36
  active.value = Math.max(0, sections.findLastIndex(s => document.getElementById(s.anchor)?.getBoundingClientRect().top <= line))
}
onMounted(() => {
  update()
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll',update)
  window.removeEventListener('resize',update)
})
</script>

<template>
  <div class="guide">
    <header><slot/><span>{{ courses.length }} 门课程 · {{ sections.length }} 个分类</span></header>
    <nav ref="bar" aria-label="课程分类">
      <a v-for="(s,i) in sections" :key="s.anchor" :href="'#'+s.anchor" :aria-current="active===i?'location':undefined">{{ s.name }}</a>
    </nav>
    <section v-for="s in sections" :key="s.anchor" :id="s.anchor">
      <h2>{{ s.name }}</h2>
      <ul>
        <li v-for="c in s.rows" :key="c.path">
          <a class="course" :href="withBase(c.path)">
            <strong>{{ c.title }}</strong><span>{{ c.summary }}</span>
            <small v-if="c.chapters">{{ c.chapters }} 章</small>
          </a>
          <a v-if="c.count" class="practice" :href="withBase(c.practice)" :aria-label="c.title+'刷题，共'+c.count+'题'">{{ c.count }} 题 <b aria-hidden="true">›</b></a>
        </li>
      </ul>
    </section>
    <footer id="练习入口"><a v-for="[,label,path] in entries" :key="path" :href="withBase('/'+path+'.html')">{{ label }}</a></footer>
  </div>
</template>

<style scoped>
.guide{max-width:980px;margin:0 auto;padding:44px 28px 68px;font-size:15px;font-variant-numeric:tabular-nums}
header,nav,li,footer{display:flex;align-items:center}
header{justify-content:space-between;margin-bottom:18px}
header :deep(h1){font-size:30px;font-weight:650;line-height:1.4}
header :deep(.header-anchor){display:none}
span,small,nav,footer{color:var(--vp-c-text-2);font-size:14px}
nav{position:sticky;top:calc(var(--vp-nav-height) + 6px);z-index:3;gap:32px;border-bottom:1px solid var(--kb-edge);background:color-mix(in srgb,var(--vp-c-bg) 88%,transparent);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
nav a{padding:13px 0 11px;border-bottom:2px solid transparent}
nav [aria-current]{color:var(--kb-ink);border-color:currentColor;font-weight:600}
section,footer{scroll-margin-top:calc(var(--vp-nav-height) + 76px)}
h2{font-size:20px;font-weight:600;margin:32px 0 13px}
ul{background:var(--kb-paper);border:1px solid var(--kb-edge);border-radius:15px;overflow:hidden;margin:0;padding:0}
li{position:relative;align-items:stretch}
li+li:before{content:'';position:absolute;inset:0 20px auto;height:1px;background:var(--kb-edge)}
.course{display:grid;align-items:center;grid-template-columns:12em 1fr auto;gap:16px;padding:19px 20px;flex:1}
strong{font-weight:550}
.practice{display:flex;align-items:center;justify-content:flex-end;gap:12px;width:94px;padding-right:20px;color:var(--kb-ink);font-size:14px}
b{font-size:20px;font-weight:400;color:var(--vp-c-text-2)}
li:focus-within,li:hover{background:var(--vp-c-bg-soft)}
a:hover{color:var(--kb-ink)}
.practice:hover{text-decoration:underline}
li a:focus-visible{outline:2px solid var(--kb-ink);outline-offset:-3px}
footer{justify-content:center;gap:32px;margin-top:34px}
@media(max-width:760px){
.guide{padding:26px 16px 32px}
header :deep(h1){font-size:24px}
nav,footer{justify-content:space-between;gap:0;font-size:clamp(11px,3.45vw,14px)}
h2{font-size:18px;margin:24px 0 10px}
.course{grid-template-columns:auto 1fr;gap:3px 10px;padding:13px 0 13px 12px;min-width:0}
.course span{grid-area:2/1/3/3;line-height:1.55}
span,small,.practice{font-size:12px}
.practice{width:70px;padding-right:12px;gap:6px}
li+li:before{left:12px;right:12px}
}
</style>
