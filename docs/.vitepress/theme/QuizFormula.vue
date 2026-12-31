<script setup>
import { computed } from 'vue'
import katex from 'katex'
const props = defineProps({ source: { type: String, required: true } })
const html = computed(() => katex.renderToString(props.source, { trust: false, strict: false }))
</script>

<template>
  <span class="quiz-formula" v-html="html"></span>
</template>

<style scoped>
.quiz-formula {
  display: inline-block;
  max-width: 100%;
  overflow-x: auto;
  vertical-align: middle;
  padding-block: 2px;
  white-space: normal;
}
</style>
