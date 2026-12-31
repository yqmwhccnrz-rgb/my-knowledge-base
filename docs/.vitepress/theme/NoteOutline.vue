<script setup>
import { useData, useRoute } from 'vitepress'
import { ref, watch } from 'vue'
import OutlineToggle from './OutlineToggle.vue'

const { page } = useData()
const route = useRoute()
const bodyGeneration = ref(0)
// 首次直达页使用 lean 组件；浏览器同页历史导航可能换回完整路由组件，
// 即使 relativePath 不变，也必须重绑新正文上的章节观察器和书签。
watch(() => route.component, () => { bodyGeneration.value++ })
</script>

<template>
  <OutlineToggle v-if="page.relativePath.startsWith('notes/')" :key="page.relativePath + '-' + bodyGeneration" :path="page.relativePath" />
</template>
