<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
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
const compact = ref(false)
const marker = ref(null)
const pinned = ref(-1)
function moveMarker() {
  const link = bar.value.querySelector('[aria-current]')
  marker.value = { width: link.offsetWidth + 'px', transform: 'translateX(' + link.offsetLeft + 'px)' }
}
watch(active, moveMarker, { flush: 'post' })

function update() {
  compact.value = window.scrollY > 24
  const bottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
  // VitePress 将页内目标定位在距顶部 134px 处，留出滚动取整的余量。
  pinned.value = sections.findLastIndex(s => document.getElementById(s.anchor).getBoundingClientRect().top <= 136)
  active.value = bottom ? sections.length - 1 : Math.max(0, pinned.value)
}
let observer
onMounted(() => {
  update()
  observer = new ResizeObserver(moveMarker)
  for (const link of bar.value.querySelectorAll('a')) observer.observe(link)
  observer.observe(bar.value)
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
})
onBeforeUnmount(() => {
  observer.disconnect()
  window.removeEventListener('scroll',update)
  window.removeEventListener('resize',update)
})
</script>

<template>
  <div class="guide" :class="{compact}">
    <header><slot/><span>{{ courses.length }} 门课程 · {{ sections.length }} 个分类</span></header>
    <nav ref="bar" aria-label="课程分类">
      <span v-if="marker" class="marker" :style="marker" aria-hidden="true"></span>
      <a v-for="(s,i) in sections" :key="s.anchor" :href="'#'+s.anchor" :aria-current="active===i?'location':undefined">{{ s.name }}</a>
    </nav>
    <section v-for="(s,i) in sections" :key="s.anchor" :class="{pinned:pinned===i && active===i}">
      <h2>{{ s.name }}</h2>
      <ul :id="s.anchor" :aria-label="s.name">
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
.guide{max-width:980px;margin:0 auto;padding:32px 28px 68px;font-size:15px;font-variant-numeric:tabular-nums}
header,nav,li,footer{display:flex;align-items:center}
header{justify-content:space-between;margin-bottom:18px}
header :deep(h1){font-size:30px;font-weight:650;line-height:1.4}
header :deep(.header-anchor){display:none}
span,small,nav,footer{color:var(--vp-c-text-2);font-size:14px}
@media screen {
  nav{position:fixed;inset:0 0 auto;z-index:calc(var(--vp-z-index-nav) - 1);justify-content:center;gap:6px;padding:var(--vp-nav-height) 8px 0;
    background:var(--kb-glass);box-shadow:0 1px var(--kb-edge);backdrop-filter:blur(var(--kb-blur)) saturate(112%);-webkit-backdrop-filter:blur(var(--kb-blur)) saturate(112%)}
  .compact nav{padding-top:max(0px,calc(var(--vp-nav-height) - 4px))}
  nav a{display:grid;place-items:center;height:var(--guide-tabs);position:relative;white-space:nowrap;padding:0 17px;border-radius:22px}
  nav [aria-current]{color:var(--kb-ink);font-weight:600}
  nav a:focus-visible{outline:2px solid var(--kb-ink);outline-offset:-3px}
  .marker{position:absolute;left:0;bottom:5px;height:30px;border-radius:18px;background:var(--kb-tint);pointer-events:none}
  ul,footer,li a{scroll-margin-top:110px}
  .pinned h2{opacity:0}
  /* 大屏上为倒数第二组留出定位空间，避免点击 408 时直接触底选中最后一组。 */
  section:last-of-type{min-height:calc(100svh - 440px)}
}
@media screen and (prefers-reduced-motion:no-preference){
  nav{transition:padding-top .2s ease}
  .marker{transition:width .25s ease,transform .25s cubic-bezier(.2,.75,.25,1)}
  nav a,h2{transition:opacity .16s,color .16s,scale .16s}
  nav a:active{scale:.97}
}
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
footer{justify-content:space-between;gap:0;font-size:clamp(11px,3.45vw,14px)}
nav{gap:0;font-size:clamp(11px,3.5vw,14px)}
nav a{padding-inline:clamp(5px,2vw,13px)}
h2{font-size:18px;margin:24px 0 10px}
.course{grid-template-columns:auto 1fr;gap:3px 10px;padding:13px 0 13px 12px;min-width:0}
.course span{grid-area:2/1/3/3;line-height:1.55}
span,small,.practice{font-size:12px}
.practice{width:70px;padding-right:12px;gap:6px}
li+li:before{left:12px;right:12px}
}
</style>
