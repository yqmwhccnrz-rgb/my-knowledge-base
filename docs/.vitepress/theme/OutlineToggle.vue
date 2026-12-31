<script setup>
import { ref, shallowRef, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import StudyIcon from './StudyIcon.vue'
import { setupChapters } from './chapter-load.js'
import { recentNotes, saveReading, takeResume, requestResume, sectionBookmarks, toggleBookmark } from './readingHistory.js'

const props = defineProps({ path: String })
const collapsed = ref(false)
const tree = shallowRef([])
const current = ref('')
const chapter = ref('')
const opened = ref(new Set())
const closed = ref('')
const label = computed(() => collapsed.value ? '章节目录' : '切换课程')
const focus = ref(false)
const progress = ref(null)
const resume = ref(null)
const mounted = ref(false)
const nav = ref(null)
const dialog = ref(null)
const showingTree = ref(false)
const tucked = ref(false)
let lastY = 0
let loader
let restoreGeneration = 0
let anchoring = false
let destroyed = false
const chapterTotal = ref(0)
const chapterLoaded = ref(0)
const fullMode = ref(false)
const fullLoading = ref(false)
const fullFailed = ref(false)
const fullLink = ref('')
let lookup = false
let lastSection
function switchMode(event) {
  // 两种阅读模式共用段落索引。即使已回到页首点击切换，也能回到刚才的章节。
  flush()
  if (lastSection) requestResume(event,lastSection)
}
async function loadFull(position) {
  if (!loader || fullLoading.value) return
  fullLoading.value = true
  fullFailed.value = false
  const id = readHash()
  const ok = await loader.loadAll()
  if (!mounted.value) return
  fullLoading.value = false
  fullFailed.value = !ok
  if (ok && id === readHash()) {
    if (position?.id) await restore(position)
    else if (id) await restore({id,offset:0})
  }
}
function readHash() {
  try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' }
}

function setFocus(value) {
  // 正文宽度变化时按可见段落定位，避免长文按原滚动像素跳到另一节。
  const box = document.querySelector('.VPDoc .vp-doc').getBoundingClientRect()
  let anchor
  for (let y = 112; window.scrollY > 50 && !anchor && y < 270; y += 16) {
    anchor = document.elementFromPoint(box.left + box.width / 2, y)
      ?.closest('.vp-doc :is(p,li,h2,h3,tr,pre,summary)')
  }
  const top = anchor && anchor.getBoundingClientRect().top
  focus.value = value
  document.documentElement.classList.toggle('kb-focus', value)
  nextTick(() => {
    if (anchor) window.scrollBy({top:anchor.getBoundingClientRect().top - top, behavior:'instant'})
    lastY = window.scrollY
    tucked.value = false
    schedule()
  })
}
function showTree() {
  showingTree.value = true
  nextTick(() => {
    dialog.value.showModal()
    reveal()
  })
}
function escape(e) {
  if (focus.value && e.key === 'Escape' && !dialog.value.open && !document.querySelector('.VPLocalSearchBox')) setFocus(false)
}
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
  document.querySelector('.VPSidebar').scrollTop = 0
  nextTick(() => {
    document.querySelector('.kb-outline-toggle')?.focus({preventScroll:true})
    if (!collapsed.value) reveal()
  })
}
let manualUntil = 0
function manualScroll() { manualUntil = performance.now() + 4000 }
function reveal() {
  if (performance.now() < manualUntil && !showingTree.value) return
  const pane = nav.value?.closest('dialog,.aside')
  const link = nav.value?.querySelector('[aria-current="location"]')
  if (!pane || !link || !pane.clientHeight) return
  const top = link.getBoundingClientRect().top - pane.getBoundingClientRect().top
  if (top < 48 || top + link.offsetHeight > pane.clientHeight)
    pane.scrollTop += top - pane.clientHeight * .35
}
function sectionBlocks(h) {
  const blocks = []
  for (let el = h.nextElementSibling; el && !el.matches('h2,h3'); el = el.nextElementSibling) {
    const children = el.matches('.kb-section-body') ? el.children : [el]
    for (const child of children) blocks.push(child, ...child.querySelectorAll('details.kb-reveal'))
  }
  return blocks
}
function measure() {
  const line = window.innerWidth >= 960 ? 90 : 68
  // 目录跳转会在标题上方留白。提前识别已进入视野的标题，偏移仍按原基线记录。
  const threshold = 160
  let lo = 0, hi = headings.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (headings[mid].el.getBoundingClientRect().top <= threshold) lo = mid + 1
    else hi = mid
  }
  // 折叠目录是开篇入口，不占用章节高亮和续读位置。
  const item = headings[lo - 1]?.id === '全书目录' ? undefined : headings[lo - 1]
  const parent = item?.parent || item?.id || tree.value.find(h => h.children.length)?.id || ''
  if (progress.value) {
    const i = tree.value.findIndex(h => h.id === parent)
    const start = tree.value[i]?.el.getBoundingClientRect().top
    const end = tree.value[i + 1]?.el.getBoundingClientRect().top ?? document.body.getBoundingClientRect().bottom
    const fraction = item && end > start ? (line - start) / (end - start) : 0
    progress.value.style.transform = `scaleX(${Math.max(0, Math.min(1, fraction))})`
  }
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
  if (!last || anchoring) return
  const h = headings.find(item => item.id === last.id)
  if (h) {
    if (loader && !loader.isLoaded(h.id)) {
      last = null // 占位高度不是有效续读位置，避免覆盖实际阅读进度。
      return
    }
    const blocks = sectionBlocks(h.el)
    const line = window.innerWidth >= 960 ? 90 : 68
    const index = blocks.findLastIndex(el => el.getBoundingClientRect().top <= line)
    if (index >= 0) {
      const rect = blocks[index].getBoundingClientRect()
      if (rect.height) last.block = { index, fraction: (line - rect.top) / rect.height }
    }
    last.expanded = blocks.flatMap((el, i) => el.matches('details[open]') ? [i] : [])
    if (last.id !== '全书目录') lastSection = last
  }
  if (!lookup) saveReading(last)
  last = null
}
function schedule() {
  if (focus.value && !showingTree.value) {
    const y = window.scrollY
    if (Math.abs(y - lastY) > 12 || y <= 60) {
      tucked.value = y > 60 && y > lastY
      lastY = y
    }
  }
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(measure)
}
function heading(el) {
  const copy = el.cloneNode(true)
  copy.querySelectorAll('.header-anchor,.katex-html,.ignore-header,annotation').forEach(n => n.remove())
  return { id:el.id, title:copy.textContent.trim(), el, children:[] }
}
async function restore(row) {
  const generation = ++restoreGeneration
  anchoring = true
  try {
    if (loader && row.id && !await loader.loadId(row.id)) return
    if (!mounted.value || generation !== restoreGeneration) return
    await restoreLocation(row,generation)
    if (lookup && generation === restoreGeneration && mounted.value && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.getElementById(row.id)?.animate(
        [{backgroundColor:'transparent'}, {backgroundColor:'var(--vp-c-brand-soft)',offset:.15}, {backgroundColor:'transparent'}],
        {duration:1550}
      )
    }
  } finally {
    if (generation === restoreGeneration) anchoring = false
  }
}
async function restoreLocation(row,generation) {
  if (resume.value) {
    resume.value = null
    await nextTick()
  }
  const h = headings.find(h => h.id === row.id)
  if (h) {
    const blocks = sectionBlocks(h.el)
    const expanded = (row.expanded ?? []).map(i => blocks[i]).filter(el => el?.matches('details'))
    for (const answer of expanded) {
      answer.classList.add('kb-restoring')
      answer.open = true
    }
    await document.fonts.ready
    const el = blocks[row.block?.index] ?? h.el
    // 长文的表格、公式进入视口后才有实际高度，等位置连续稳定再结束定位。
    let stable = 0
    for (let frame = 0; frame < 8 && stable < 2; frame++) {
      if (!mounted.value || generation !== restoreGeneration || !el.isConnected) break
      const rect = el.getBoundingClientRect()
      const delta = el === h.el ? row.offset : row.block.fraction * rect.height
      const top = rect.top + delta - (window.innerWidth >= 960 ? 90 : 68)
      if (Math.abs(top) <= 1) stable++
      else {
        stable = 0
        window.scrollBy({ top, behavior: 'instant' })
      }
      await new Promise(requestAnimationFrame)
    }
    for (const answer of expanded) answer.classList.remove('kb-restoring')
  } else if (!row.id) window.scrollTo(0,row.offset)
  else {
    const target = document.getElementById(row.id)
    if (!target) return
    await document.fonts.ready
    let stable = 0
    for (let i=0;i<8 && stable<2;i++) {
      if (!mounted.value || generation !== restoreGeneration || !target.isConnected) break
      const top = target.getBoundingClientRect().top - (innerWidth>=960?90:68)
      if (Math.abs(top)<=1) stable++
      else {
        stable = 0
        window.scrollBy({top,behavior:'instant'})
      }
      await new Promise(requestAnimationFrame)
    }
  }
}
async function onDemo(event) {
  const button = event.target.closest('.demo-toggle')
  if (!button) return
  const { toggleDemo } = await import('./demo.js')
  toggleDemo(button)
}
function openIndex() {
  const index = document.querySelector('.vp-doc .kb-index')
  if (index && location.hash === '#' + encodeURIComponent('全书目录')) index.open = true
}
function onHashChange() {
  openIndex()
  const id = readHash()
  if (id && loader && id !== '全书目录') {
    // 无论是新加载还是已载入章节，均在浏览器原锚点滚动后校准同一基线。
    // 章目录的原生滚动基线为 134px；保留章节级高亮（不提前误判到紧邻的首小节）。
    const element = document.getElementById(id)
    const offset = element?.tagName === 'H2' ? (innerWidth>=960?90:68)-134 : 0
    restore({id,offset}).then(() => {if (mounted.value) schedule()})
  } else {
    restoreGeneration++
    anchoring = false
  }
  if (loader) updateFullLink()
}
function updateFullLink() {
  const url = new URL(location.href)
  fullMode.value = url.searchParams.get('full') === '1'
  if (fullMode.value) url.searchParams.delete('full')
  else url.searchParams.set('full','1')
  fullLink.value = url.pathname + url.search + url.hash
}
onMounted(async () => {
  // 路由切换时目录槽位与正文分属不同组件，等同一轮 DOM 更新完成再查标题。
  await nextTick()
  if (destroyed) return
  mounted.value = true
  lookup = new URLSearchParams(location.search).get('lookup') === '1'
  anchoring = !!readHash()
  loader = setupChapters(document.querySelector('.VPDoc .vp-doc'),location.pathname,(loaded,total) => {
    chapterLoaded.value = loaded
    chapterTotal.value = total
    if (!anchoring) schedule()
  })
  if (loader) updateFullLink()
  document.addEventListener('keydown', escape)
  document.addEventListener('click', onDemo)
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
  openIndex()
  window.addEventListener('hashchange', onHashChange)
  const saved = recentNotes().find(r => r.path === props.path)
  if (!row && !location.hash && saved?.id && saved.id !== '全书目录' &&
      Number.isFinite(saved.offset) && headings.some(h => h.id === saved.id)) resume.value = saved
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(async () => {
      const id = readHash()
      if (row && Number.isFinite(row.offset)) await restore(row)
      else if (id && props.path !== 'notes/overview.md') await restore({ id, offset:0 })
      else if (loader) await loader.restoreHistory()
      anchoring = false
      if (!mounted.value) return
      if (fullMode.value) loadFull(row)
      measure()
      window.addEventListener('scroll', schedule, {passive:true})
      window.addEventListener('resize', schedule)
      window.addEventListener('pagehide', flush)
    })
  })
})
onBeforeUnmount(() => {
  destroyed = true
  mounted.value = false
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  window.removeEventListener('storage', onStorage)
  flush()
  window.removeEventListener('hashchange',onHashChange)
  loader?.dispose()
  window.removeEventListener('scroll',schedule)
  window.removeEventListener('resize',schedule)
  window.removeEventListener('pagehide',flush)
  document.removeEventListener('keydown', escape)
  document.removeEventListener('click', onDemo)
  document.documentElement.classList.remove('kb-outline-collapsed','kb-focus')
})
</script>
<template>
  <Teleport v-if="chapterTotal" to=".kb-lead">
    <div class="kb-chapter-mode">
      <template v-if="fullMode">
        <span v-if="fullLoading || !fullFailed && chapterLoaded < chapterTotal" role="status">整本加载中 {{chapterLoaded}} / {{chapterTotal}}，请稍候再全书查找或打印</span>
        <span v-else-if="fullFailed" role="alert">整本加载未完成 <button type="button" @click="loadFull(lastSection)">重试</button></span>
        <span v-else>完整阅读</span>
        <a :href="fullLink" target="_self" @click="switchMode">返回按章模式</a>
      </template>
      <template v-else>
        <a :href="fullLink" target="_self" @click="switchMode">完整阅读（全书查找）</a>
        <span>按章加载 · 全书打印请使用导出 PDF</span>
      </template>
    </div>
  </Teleport>
  <Teleport v-if="resume" to=".kb-lead">
    <button class="kb-resume" @click="restore(resume)">继续阅读 · {{ resume.title }}</button>
  </Teleport>
  <Teleport v-for="h in bookmarkTargets" :key="h.id" :to="h.el">
    <button class="kb-mark" :aria-label="'收藏章节 '+h.title" :aria-pressed="marked.has(h.id)"
            :title="marked.has(h.id)?'取消章节收藏':'收藏章节到此浏览器'" @click="mark(h)"><StudyIcon name="书签"/></button>
  </Teleport>
  <Teleport v-if="saveFailed" to="body"><button role="alert" class="kb-save-error" @click="saveFailed=false">浏览器无法保存书签，点击关闭</button></Teleport>
  <Teleport v-if="mounted" :to="focus ? 'body' : '.kb-doc-actions'">
    <div class="kb-reading-tools" :class="{tucked}" @focusin="tucked=false">
      <button v-if="focus" class="kb-focus-btn" aria-haspopup="dialog" @click="showTree">章节目录</button>
      <button class="kb-focus-btn" :aria-pressed="focus" @click="setFocus(!focus)">
        <StudyIcon name="专注"/>{{focus ? '退出专注' : '专注'}}
      </button>
    </div>
  </Teleport>
  <Teleport v-if="mounted" to="body">
    <div v-if="path !== 'notes/overview.md'" ref="progress" class="kb-progress" aria-hidden="true"></div>
    <dialog ref="dialog" class="kb-chapters" aria-label="章节目录" @close="showingTree=false" @click.self="dialog.close()"></dialog>
  </Teleport>
  <Teleport v-if="dialog" :disabled="!showingTree" :to="dialog">
    <nav ref="nav" @wheel.passive="manualScroll" @touchmove.passive="manualScroll" class="kb-tree" aria-label="章节目录" @click="showingTree && $event.target.closest('a') && dialog.close()">
      <div class="tree-head">
        <span>章节目录</span>
        <button v-if="showingTree" @click="dialog.close()">关闭</button>
        <Teleport v-else to="#kb-outline-slot" :disabled="!collapsed">
          <button class="kb-outline-toggle" :title="label" :aria-label="label" @click="toggle">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <rect x="1.5" y="3" width="17" height="14" rx="3"/><path d="M8 3v14"/>
              <path :d="collapsed ? 'M12 7l3 3-3 3' : 'M15 7l-3 3 3 3'"/>
            </svg>
            <span>{{label}}</span>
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
  </Teleport>
</template>
