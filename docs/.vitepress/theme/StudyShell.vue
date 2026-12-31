<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import InstallApp from './InstallApp.vue'
import LogoutButton from './LogoutButton.vue'
import { trackDock } from './dock.js'
import StudyIcon from './StudyIcon.vue'

const { page } = useData()
const path = computed(() => page.value.relativePath)
const isNote = computed(() => path.value.startsWith('notes/'))
const mounted = ref(false)
const tools = ref(null)
const hideDock = ref(false)
const keyboard = ref(false)
const retracted = computed(() => keyboard.value || (path.value !== 'index.md' && hideDock.value))
let tracker
let pendingNote
// 复用 VitePress 构建清单，浏览器按模块 URL 去重，不在本地另存笔记。
function warmNote(event) {
  clearTimeout(pendingNote)
  const link = event.target.closest('a[href]')
  if (!link || link.origin !== location.origin || link.pathname === location.pathname) return
  const id = link.pathname.match(/^\/notes\/([\w-]+)\.html$/)?.[1]
  if (!id || id === 'overview' || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)) return
  const name = 'notes_' + id + '.md'
  const hash = window.__VP_HASH_MAP__?.[name]
  if (!hash) return
  const load = () => {
    const url = withBase('/assets/' + name + '.' + hash + '.js')
    // 预取失败交由正常点击时的路由加载和版本刷新流程处理。
    import(/* @vite-ignore */ url).catch(() => {})
  }
  if (event.type === 'pointerdown') load()
  else pendingNote = setTimeout(() => {
    if (link.matches(':hover,:focus-visible')) load()
  }, 120)
}
function active(key) {
  if (key==='notes/overview') return isNote.value
  if (key==='reading' && path.value==='listening.md') return true
  return path.value===key+'.md'
}
const tabs = [['首页','index'],['笔记','notes/overview'],['练习','quiz'],['CPA','cpa-practice'],['英语','reading']]
const activeTab = computed(() => tabs.findIndex(([, key]) => active(key)))
const capsule = ref(null)
let ripple
// 路由状态决定选中位置；仅在切换时轻微拉伸，不参与布局或滚动计算。
watch(activeTab, (next, previous) => {
  ripple?.cancel()
  if (next < 0 || previous < 0 || !capsule.value?.animate ||
      !window.matchMedia('(max-width:767px) and (prefers-reduced-motion:no-preference)').matches) return
  ripple = capsule.value.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.10,.92)', offset: .32 },
    { transform: 'scale(.98,1.02)', offset: .78 },
    { transform: 'scale(1)' }
  ], { duration: 380, easing: 'ease-out' })
}, { flush: 'post' })
function close() {
  if (tools.value && !document.querySelector('.install-mask')) tools.value.open = false
}
function outside(e) {
  if (!tools.value?.contains(e.target)) close()
}
function escape(e) {
  if (e.key !== 'Escape' || document.querySelector('.install-mask,.VPLocalSearchBox,.VPNavScreen')) return
  if (tools.value?.open) close()
}
function update() {
  hideDock.value = false
  tracker?.stop()
  close()
}
watch(path, update)
onMounted(() => {
  mounted.value = true
  update()
  tracker = trackDock((motion, y, max) => {
    hideDock.value = motion.move(hideDock.value, y, max)
  }, visible => { keyboard.value = visible })
  if (import.meta.env.PROD) {
    for (const type of ['pointerover','pointerdown','focusin']) document.addEventListener(type, warmNote)
  }
  document.addEventListener('click', outside)
  document.addEventListener('keydown', escape)
})
onUnmounted(() => {
  tracker?.dispose()
  ripple?.cancel()
  clearTimeout(pendingNote)
  for (const type of ['pointerover','pointerdown','focusin']) document.removeEventListener(type, warmNote)
  document.removeEventListener('click', outside)
  document.removeEventListener('keydown', escape)
})
</script>
<template>
  <details class="kb-tools" ref="tools">
    <summary title="应用与账户" aria-label="应用与账户"><StudyIcon name="设置"/></summary>
    <div class="kb-tool-list"><InstallApp/><LogoutButton/></div>
  </details>
  <Teleport to="body" v-if="mounted">
    <nav class="kb-dock" :class="{retracted}" :inert="retracted" aria-label="快捷导航"
      :style="{'--kb-dock-index': Math.max(0, activeTab), '--kb-dock-count': tabs.length}">
      <span v-show="activeTab >= 0" class="kb-dock-marker" aria-hidden="true">
        <span ref="capsule" class="kb-dock-capsule"/>
      </span>
      <a v-for="[label,key] in tabs" :key="key" :href="withBase(key==='index' ? '/' : '/'+key+'.html')"
        :aria-current="active(key)?'page':undefined">
        <StudyIcon :name="label"/>{{label}}
      </a>
    </nav>
  </Teleport>
</template>
