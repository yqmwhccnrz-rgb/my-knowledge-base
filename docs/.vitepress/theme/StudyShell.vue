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
const focus = ref(false)
const mounted = ref(false)
const tools = ref(null)
const hideDock = ref(false)
const keyboard = ref(false)
const retracted = computed(() => focus.value || keyboard.value || (path.value !== 'index.md' && hideDock.value))
let tracker
function active(key) {
  if (key==='notes/overview') return isNote.value
  if (key==='reading' && path.value==='listening.md') return true
  return path.value===key+'.md'
}
const tabs = [['首页','index'],['笔记','notes/overview'],['练习','quiz'],['CPA','cpa-practice'],['英语','reading']]
function setFocus(value) {
  focus.value = value
  document.documentElement.classList.toggle('kb-focus', value)
}
function close() {
  if (tools.value && !document.querySelector('.install-mask')) tools.value.open = false
}
function outside(e) {
  if (!tools.value?.contains(e.target)) close()
}
function escape(e) {
  if (e.key !== 'Escape' || document.querySelector('.install-mask,.VPLocalSearchBox,.VPNavScreen')) return
  if (tools.value?.open) close()
  else setFocus(false)
}
function update() {
  hideDock.value = false
  tracker?.stop()
  close()
  setFocus(false)
}
watch(path, update)
onMounted(() => {
  mounted.value = true
  update()
  tracker = trackDock((motion, y, max) => {
    if (!focus.value) hideDock.value = motion.move(hideDock.value, y, max)
  }, visible => { keyboard.value = visible })
  document.addEventListener('click', outside)
  document.addEventListener('keydown', escape)
})
onUnmounted(() => {
  setFocus(false)
  tracker?.dispose()
  document.removeEventListener('click', outside)
  document.removeEventListener('keydown', escape)
})
</script>
<template>
  <details class="kb-tools" ref="tools">
    <summary title="应用与账户" aria-label="应用与账户"><StudyIcon name="设置"/></summary>
    <div class="kb-tool-list"><InstallApp/><LogoutButton/></div>
  </details>
  <Teleport v-if="mounted && isNote && path !== 'notes/overview.md'" :key="path" defer :to="focus ? 'body' : '.kb-doc-actions'">
    <button class="kb-focus-btn" :aria-pressed="focus" @click="setFocus(!focus)">
      <StudyIcon name="专注"/>{{focus ? '退出专注' : '专注'}}
    </button>
  </Teleport>
  <Teleport to="body" v-if="mounted">
    <nav class="kb-dock" :class="{retracted}" :inert="retracted" aria-label="快捷导航">
      <a v-for="[label,key] in tabs" :key="key" :href="withBase(key==='index' ? '/' : '/'+key+'.html')"
        :aria-current="active(key)?'page':undefined">
        <StudyIcon :name="label"/>{{label}}
      </a>
    </nav>
  </Teleport>
</template>
