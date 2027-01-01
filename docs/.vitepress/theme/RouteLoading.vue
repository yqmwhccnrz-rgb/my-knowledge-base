<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter, withBase } from 'vitepress'
import { beginStudyNavigation } from './studyModules.js'
import { initialNavigationData } from './navigation-data.js'
import { startNavigationData, cancelNavigationData } from './useDataLoad.js'
import LoadingIndicator from './LoadingIndicator.vue'

// 仅慢导航显示极轻量的反馈；不延迟快导航，不遮罩或清除原页面，也不改变路由。
const router = useRouter()
const visible = ref(false)
const mounted = ref(false)
let pending = null, timer, oldBefore, oldAfter, oldLegacy, before, after
const keyOf = href => {
  const url = new URL(href, location.href)
  return url.pathname + url.search + url.hash
}
function stop() {
  clearTimeout(timer)
  pending = null
  visible.value = false
}
onMounted(() => {
  mounted.value = true
  oldBefore = router.onBeforePageLoad
  oldAfter = router.onAfterRouteChange
  oldLegacy = router.onAfterRouteChanged
  before = async href => {
    if (oldBefore && await oldBefore.call(router, href) === false) return false
    const key = keyOf(href)
    if (pending === key) return // VitePress 的版本刷新/重试不重启提示
    clearTimeout(timer)
    pending = key
    const url = new URL(href, location.href)
    if (url.pathname !== router.route.path) {
      beginStudyNavigation(url.pathname, withBase)
      startNavigationData(url.pathname + url.search, initialNavigationData(url, withBase))
    } else cancelNavigationData()
    if (!visible.value) timer = setTimeout(() => {
      if (pending === key) visible.value = true
    }, 120)
  }
  after = async href => {
    try { await (oldAfter ?? oldLegacy)?.call(router, href) }
    finally {
      // 较早请求迟到时不能清掉最新导航的提示；快速返回同路径也正常恢复。
      if (pending === keyOf(href)) stop()
    }
  }
  router.onBeforePageLoad = before
  router.onAfterRouteChange = after
})
onBeforeUnmount(() => {
  cancelNavigationData()
  stop()
  if (router.onBeforePageLoad === before) router.onBeforePageLoad = oldBefore
  if (router.onAfterRouteChange === after) router.onAfterRouteChange = oldAfter
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div v-if="visible" class="kb-route-loading" role="status" aria-live="polite" aria-label="正在切换页面">
      <LoadingIndicator floating label="正在加载" />
    </div>
  </Teleport>
</template>

<style scoped>
.kb-route-loading {
  position: fixed; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom));
  transform: translateX(-50%); pointer-events: none; z-index: 101;
}
@media screen and (max-width:767px) {
  .kb-route-loading { bottom: calc(78px + env(safe-area-inset-bottom)); }
}
@media print { .kb-route-loading { display: none !important; } }
</style>
