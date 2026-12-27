<script setup>
import { useData } from 'vitepress'
import OutlineToggle from './OutlineToggle.vue'

const { page } = useData()
</script>

<template>
  <OutlineToggle v-if="page.relativePath.startsWith('notes/')" :key="page.relativePath" :path="page.relativePath" />
</template>
