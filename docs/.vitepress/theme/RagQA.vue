<script setup>
import { ref, computed, onMounted } from 'vue'
import { searchChunks, excerpt, tokenize } from './rag-search.js'

const chunks = ref([])
const subjects = ref([])
const ready = ref(false)
const question = ref('')
const subjectId = ref('all')
const asked = ref('')
const results = ref([])

const subjectOptions = computed(() => ['all', ...subjects.value.filter((s) => s.enabled).map((s) => s.id)])

function ask() {
  const q = question.value.trim()
  if (!q) return
  asked.value = q
  results.value = searchChunks(chunks.value, q, { subjectId: subjectId.value })
}

function labelOf(id) {
  return subjects.value.find((s) => s.id === id)?.name || id
}

onMounted(async () => {
  try {
    const [c, s] = await Promise.all([
      fetch('/data/rag-chunks.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch('/data/subjects.json').then((r) => r.json()).catch(() => [])
    ])
    chunks.value = c
    subjects.value = s
  } catch (e) { /* 加载失败显示空状态 */ }
  ready.value = true
})
</script>

<template>
  <div class="qa">
    <h1 class="qa-title">知识问答（只读）</h1>
    <p class="qa-sub">从本机笔记正文中检索证据，返回原文摘录与可点击来源。<strong>未接入大模型、不生成答案、不编造引用</strong>；检索不到会明确提示资料不足。</p>

    <div v-if="!ready" class="qa-empty">索引加载中…</div>
    <template v-else>
      <div class="qa-bar">
        <input v-model="question" class="qa-input" type="search" placeholder="输入问题或关键词，如：Feller 条件、债券久期、MVCC" aria-label="问题或关键词" @keyup.enter="ask" />
        <select v-model="subjectId" aria-label="限定课程">
          <option v-for="s in subjectOptions" :key="s" :value="s">{{ s === 'all' ? '全部课程' : labelOf(s) }}</option>
        </select>
        <button class="qa-btn" type="button" :disabled="!question.trim()" @click="ask">检索证据</button>
      </div>
      <p class="qa-meta">{{ chunks.length }} 段笔记证据本地加载 · 关键词与中文二元检索</p>

      <div v-if="asked" class="qa-result">
        <h2>检索到 {{ results.length }} 条相关证据</h2>
        <template v-if="results.length">
          <p class="qa-note">以下为笔记原文摘录，不是生成式回答；请点击下方来源核对上下文。</p>
          <article v-for="(r, i) in results" :key="r.id" class="qa-card">
            <div class="qa-card-head">
              <span class="qa-src">{{ labelOf(r.subjectId) }}</span>
              <span class="qa-heading">{{ r.heading }}</span>
              <span class="qa-score">相关度 {{ r.score }}</span>
            </div>
            <p class="qa-text">{{ excerpt(r.text, asked) }}</p>
            <a class="qa-link" :href="r.notePath">打开原文 →</a>
          </article>
        </template>
        <div v-else class="qa-empty">
          <p>资料不足：本地笔记中没有与该问题匹配的证据。</p>
          <p class="qa-hint">可以尝试更换关键词，或到 <a href="/search.html">知识检索</a> 按章节浏览。</p>
        </div>
      </div>
      <div v-else class="qa-empty">输入问题开始检索。本功能不生成内容，只返回笔记中真实存在的段落。</div>
    </template>
  </div>
</template>

<style scoped>
.qa { max-width: 860px; margin: 0 auto; padding: 8px 4px 40px; }
.qa-title { margin: 0 0 6px; font-size: 26px; }
.qa-sub { margin: 0 0 18px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.qa-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.qa-input { flex: 1; min-width: 220px; padding: 8px 12px; font-size: 14px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.qa-bar select { padding: 8px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.qa-btn { padding: 8px 16px; font-size: 14px; border: 1px solid var(--vp-c-brand-1); border-radius: 8px; background: var(--vp-c-brand-1); color: var(--vp-c-on-brand, #fff); cursor: pointer; }
.qa-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.qa-meta { font-size: 12px; color: var(--vp-c-text-3); margin: 0 0 20px; }
.qa-result h2 { font-size: 17px; margin: 0 0 8px; }
.qa-note { font-size: 12px; color: var(--vp-c-text-3); margin: 0 0 14px; }
.qa-card { border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; background: var(--vp-c-bg-soft); }
.qa-card-head { display: flex; gap: 10px; flex-wrap: wrap; align-items: baseline; margin-bottom: 8px; font-size: 12px; }
.qa-src { color: var(--vp-c-brand-1); }
.qa-heading { color: var(--vp-c-text-1); font-weight: 500; }
.qa-score { color: var(--vp-c-text-3); margin-left: auto; }
.qa-text { margin: 0 0 8px; font-size: 14px; line-height: 1.8; color: var(--vp-c-text-1); }
.qa-link { font-size: 12px; color: var(--vp-c-brand-1); }
.qa-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); font-size: 14px; }
.qa-hint { font-size: 13px; color: var(--vp-c-text-3); }
.qa-hint a { color: var(--vp-c-brand-1); }
</style>
