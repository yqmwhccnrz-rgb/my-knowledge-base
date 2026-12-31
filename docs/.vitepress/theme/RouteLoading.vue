<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vitepress'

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
  stop()
  if (router.onBeforePageLoad === before) router.onBeforePageLoad = oldBefore
  if (router.onAfterRouteChange === after) router.onAfterRouteChange = oldAfter
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div v-if="visible" class="kb-route-loading" role="status" aria-live="polite" aria-label="正在切换页面">
      <span class="kb-route-track" aria-hidden="true" />
      <span class="visually-hidden">正在切换页面</span>
    </div>
  </Teleport>
</template>

<style scoped>
.kb-route-loading {
  position: fixed; inset: 0 0 auto; height: 3px; overflow: hidden;
  pointer-events: none; z-index: 101; background: var(--vp-c-bg-soft);
}
.kb-route-loading .kb-route-track {
  display: block; width: 34%; height: 100%; background: var(--vp-c-brand-1);
  transform: translateX(-100%); animation: kb-route-slide 1.1s ease-in-out infinite;
}
@keyframes kb-route-slide { to { transform: translateX(300%); } }
@media (prefers-reduced-motion: reduce) {
  .kb-route-loading .kb-route-track { animation: none; width: 100%; transform: none; }
}
@media print { .kb-route-loading { display: none !important; } }
</style>
