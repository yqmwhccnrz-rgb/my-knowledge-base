<script setup>
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { chapterOf } from './cpa-practice.js'
const props = defineProps({ question: {type:Object, required:true} })
const { frontmatter } = useData()
const targets = computed(() => {
  const q = props.question
  const note = frontmatter.value.questionLinks[q.note]
  const keys = note.byId?.[q.id]
  return keys ? keys.map(key => note.chapters[key]) : [note.sections['@' + q.id] || note.sections[q.topic] || note.chapters[chapterOf(q)]]
})
</script>
<template>
  <a v-for="[id, label] in targets" :key="id" class="question-note"
    :href="withBase(frontmatter.questionLinks[question.note].path) + '?lookup=1#' + encodeURIComponent(id)"
    target="_blank" rel="noopener">查看笔记 · {{label}} ↗</a>
</template>
<style scoped>
.question-note { display:block; width:fit-content; max-width:100%; margin-top:8px; font-size:14px; color:var(--kb-ink); overflow-wrap:anywhere }
</style>
