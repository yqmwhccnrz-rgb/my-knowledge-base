<script setup>
import { ref, shallowRef, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { saveReading, takeResume, sectionBookmarks, toggleBookmark } from './readingHistory.js'

const props = defineProps({ path: String })
const collapsed = ref(false)
const tree = shallowRef([])
const current = ref('')
const chapter = ref('')
const opened = ref(new Set())
const closed = ref('')
const label = computed(() => collapsed.value ? '展开本页目录' : '收起本页目录')
const nav = ref(null)
const bookmarkTargets = shallowRef([])
const marked = ref(new Set())
const saveFailed = ref(false)
function syncMarks(rows = sectionBookmarks()) {
  marked.value = new Set(rows.filter(r => r.path === props.path).map(r => r.id))
}
function mark(h) {
  const rows = toggleBookmark({ path:props.path, id:h.id, title:h.title })
  saveFailed.value = !rows
  if (rows) syncMarks(rows)
}
function onStorage() { syncMarks() }
let headings = []
let frame, timer, last
const isOpen = id => opened.value.has(id) || (chapter.value === id && closed.value !== id)

function changeChapter(id) {
  if (isOpen(id)) {
    opened.value.delete(id)
    if (chapter.value === id) closed.value = id
  } else {
    opened.value.add(id)
    closed.value = ''
  }
}

function setCollapsed(value) {
  collapsed.value = value
  document.documentElement.classList.toggle('kb-outline-collapsed', value)
}
function toggle() {
  setCollapsed(!collapsed.value)
  try { localStorage.setItem('kb-outline-collapsed', collapsed.value ? '1' : '0') } catch {}
  nextTick(() => {
    document.querySelector('.kb-outline-toggle')?.focus({preventScroll:true})
    if (!collapsed.value) reveal()
  })
}
function reveal() {
  const pane = nav.value?.closest('.aside')
  const link = nav.value?.querySelector('[aria-current="location"]')
  if (!pane || !link || !pane.clientHeight) return
  const top = link.getBoundingClientRect().top - pane.getBoundingClientRect().top
  if (top < 48 || top + link.offsetHeight > pane.clientHeight)
    pane.scrollTop += top - pane.clientHeight * .35
}
function measure() {
  const line = window.innerWidth >= 960 ? 90 : 68
  let lo = 0, hi = headings.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (headings[mid].el.getBoundingClientRect().top <= line) lo = mid + 1
    else hi = mid
  }
  const item = headings[lo - 1]
  const parent = item?.parent || item?.id || tree.value.find(h => h.children.length)?.id || ''
  if (chapter.value !== parent) closed.value = ''
  chapter.value = parent
  if (current.value !== (item?.id || '')) {
    current.value = item?.id || ''
    nextTick(reveal)
  }
  last = {path:props.path, id:item?.id, title:item?.title || '开篇',
    offset:Math.round(item ? line - item.el.getBoundingClientRect().top : window.scrollY)}
  clearTimeout(timer)
  timer = setTimeout(flush, 250)
}
function flush() {
  if (last) saveReading(last)
}
function schedule() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(measure)
}
function heading(el) {
  const copy = el.cloneNode(true)
  copy.querySelectorAll('.header-anchor,.katex-html,.ignore-header,annotation').forEach(n => n.remove())
  return { id:el.id, title:copy.textContent.trim(), el, children:[] }
}
onMounted(() => {
  try { setCollapsed(localStorage.getItem('kb-outline-collapsed') === '1') } catch {}
  const roots = []
  headings = Array.from(document.querySelectorAll('.VPDoc .vp-doc :is(h2,h3)[id]'), heading)
  for (const h of headings) {
    const parent = roots.at(-1)
    if (h.el.tagName === 'H3' && parent) {
      h.parent = parent.id
      parent.children.push(h)
    } else roots.push(h)
  }
  tree.value = roots
  if (props.path !== 'notes/overview.md') {
    syncMarks()
    bookmarkTargets.value = headings.filter(h => h.title !== '全书目录')
    window.addEventListener('storage', onStorage)
  }
  const row = takeResume(props.path)
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (row && Number.isFinite(row.offset)) {
        const h = headings.find(h => h.id === row.id)
        if (h) window.scrollBy(0, h.el.getBoundingClientRect().top + row.offset - (window.innerWidth >= 960 ? 90 : 68))
        else if (!row.id) window.scrollTo(0,row.offset)
      }
      measure()
      window.addEventListener('scroll', schedule, {passive:true})
      window.addEventListener('resize', schedule)
      window.addEventListener('pagehide', flush)
    })
  })
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  window.removeEventListener('storage', onStorage)
  flush()
  window.removeEventListener('scroll',schedule)
  window.removeEventListener('resize',schedule)
  window.removeEventListener('pagehide',flush)
  document.documentElement.classList.remove('kb-outline-collapsed')
})
</script>
<template>
  <Teleport v-for="h in bookmarkTargets" :key="h.id" :to="h.el">
    <button class="kb-mark" :aria-label="'收藏章节 '+h.title" :aria-pressed="marked.has(h.id)"
            :title="marked.has(h.id)?'取消章节收藏':'收藏章节到此浏览器'" @click="mark(h)"></button>
  </Teleport>
  <Teleport v-if="saveFailed" to="body"><button role="alert" class="kb-save-error" @click="saveFailed=false">浏览器无法保存书签，点击关闭</button></Teleport>
  <nav ref="nav" class="kb-tree" aria-label="本页目录">
    <div class="tree-head">
      <span>本页目录</span>
      <Teleport to="#kb-outline-slot" :disabled="!collapsed">
        <button class="kb-outline-toggle" :title="label" :aria-label="label" :aria-expanded="!collapsed" @click="toggle">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="1.5" y="3" width="17" height="14" rx="3"/><path d="M8 3v14"/>
            <path :d="collapsed ? 'M12 7l3 3-3 3' : 'M15 7l-3 3 3 3'"/>
          </svg>
          <span v-if="collapsed">展开本页目录</span>
        </button>
      </Teleport>
    </div>
    <div v-for="h in tree" :key="h.id" class="tree-group">
      <div class="tree-row">
        <button v-if="h.children.length" :aria-label="(isOpen(h.id)?'收起':'展开')+h.title" :aria-expanded="isOpen(h.id)" @click="changeChapter(h.id)">›</button>
        <a :href="'#'+encodeURIComponent(h.id)" :aria-current="current===h.id?'location':undefined" @click="closed=''">{{h.title}}</a>
      </div>
      <div v-if="h.children.length && isOpen(h.id)" class="tree-children">
        <a v-for="child in h.children" :key="child.id" :href="'#'+encodeURIComponent(child.id)" :aria-current="current===child.id?'location':undefined">
          <span v-if="/^\d+(\.\d+)+\s/.test(child.title)">{{child.title.split(/\s/)[0]}}</span>
          <span>{{child.title.replace(/^\d+(\.\d+)+\s+/, '')}}</span>
        </a>
      </div>
    </div>
  </nav>
</template>
