<script setup>
import { readData, useDataLoad } from './useDataLoad.js'
import { ref, computed } from 'vue'

const index = ref([])
const query = ref('')
const category = ref('all')

const categories = computed(() => ['all', ...new Set(index.value.map((x) => x.category))])

// 纯关键词检索基线：按标题/标签/摘要/章节匹配，标题命中加权。
// 不做语义理解、不调用大模型；检索不到如实返回空状态（PRD 7.2）。
const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  const terms = q.split(/\s+/).filter(Boolean)
  return index.value
    .filter((x) => category.value === 'all' || x.category === category.value)
    .map((x) => {
      const hay = {
        title: (x.title || '').toLowerCase(),
        tags: (x.tags || []).join(' ').toLowerCase(),
        summary: (x.summary || '').toLowerCase(),
        sections: (x.sections || []).join(' ').toLowerCase()
      }
      let score = 0
      for (const t of terms) {
        if (hay.title.includes(t)) score += 5
        if (hay.tags.includes(t)) score += 3
        if (hay.summary.includes(t)) score += 2
        if (hay.sections.includes(t)) score += 1
      }
      const hitSections = (x.sections || []).filter((s) => terms.some((t) => s.toLowerCase().includes(t))).slice(0, 3)
      return { ...x, score, hitSections }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30)
})

const { ready, failed, retry: reloadData } = useDataLoad(async () => {
  index.value = await readData('search-index')
})
</script>

<template>
  <div class="ks">
    <h1 class="ks-title">知识检索</h1>
    <p class="ks-sub">基于本地索引的关键词检索：搜索课程标题、标签、摘要与章节。结果附来源链接，检索不到会如实显示空状态。本功能未接入大模型，不做语义推理。</p>

    <div class="ks-bar">
      <input
        v-model="query" :disabled="!ready" class="ks-input" type="search"
        placeholder="输入关键词，如：久期、贝叶斯、股东代表诉讼"
        aria-label="检索关键词"
      />
      <label>
        分类
        <select v-model="category" :disabled="!ready">
          <option v-for="c in categories" :key="c" :value="c">{{ c === 'all' ? '全部' : c }}</option>
        </select>
      </label>
    </div>

    <p v-if="failed" role="alert">加载失败，请检查网络后<button type="button" @click="reloadData">重试</button></p>
    <p v-else-if="!ready" class="ks-empty">索引加载中…</p>
    <template v-else>
      <p v-if="!query.trim()" class="ks-hint">输入关键词开始检索（共 {{ index.length }} 篇笔记的索引）。</p>
      <template v-else>
        <p class="ks-count">找到 {{ results.length }} 条结果</p>
        <p v-if="results.length === 0" class="ks-empty">
          没有匹配的笔记。可以尝试更短的关键词，或切换分类。
        </p>
        <div v-for="r in results" :key="r.id" class="ks-card">
          <div class="ks-head">
            <a class="ks-link" :href="r.notePath">{{ r.title }}</a>
            <span class="ks-cat">{{ r.category }}</span>
          </div>
          <p class="ks-summary">{{ r.summary }}</p>
          <p v-if="r.hitSections.length" class="ks-sections">
            命中章节：<span v-for="(s, i) in r.hitSections" :key="i">{{ s }} </span>
          </p>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.ks { max-width: 860px; margin: 0 auto; padding: 8px 4px 40px; }
.ks-title { margin: 0 0 6px; font-size: 26px; }
.ks-sub { margin: 0 0 16px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.ks-bar { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
.ks-input { flex: 1; min-width: 240px; padding: 9px 12px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-1); font-size: 14px; }
.ks-input:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; }
.ks-bar select { padding: 7px 10px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.ks-count { font-size: 13px; color: var(--vp-c-text-2); }
.ks-hint, .ks-empty { color: var(--vp-c-text-2); font-size: 14px; padding: 18px 4px; }
.ks-card { border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 14px 16px; margin-bottom: 10px; background: var(--vp-c-bg-soft); }
.ks-head { display: flex; align-items: center; gap: 10px; }
.ks-link { font-size: 16px; font-weight: 600; color: var(--vp-c-brand-1); text-decoration: none; }
.ks-link:hover { text-decoration: underline; }
.ks-cat { font-size: 11px; color: var(--vp-c-text-3); border: 1px solid var(--vp-c-divider); border-radius: 999px; padding: 1px 7px; }
.ks-summary { margin: 8px 0 4px; font-size: 13px; line-height: 1.7; color: var(--vp-c-text-2); }
.ks-sections { margin: 4px 0 0; font-size: 12px; color: var(--vp-c-text-3); }
@media (prefers-reduced-motion: reduce) { .ks-card { transition: none; } }
</style>
