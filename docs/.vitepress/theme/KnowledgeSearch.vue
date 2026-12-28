<script setup>
import { onMounted } from 'vue'

function search() {
  document.querySelector('.VPNavBar .DocSearch-Button')?.click()
}
onMounted(search)
</script>

<template>
  <button type="button" class="study-search" @click="search">搜索笔记全文</button>
</template>
