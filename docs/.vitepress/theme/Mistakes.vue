<script setup>
import { ref, computed, onMounted } from 'vue'
import { listMistakes, markMastered, unmarkMastered, removeMistake, clearMistakes, mistakeStats } from './useMistakes.js'

const bank = ref([])
const ready = ref(false)
const filterNote = ref('all')
const includeMastered = ref(false)
const stats = ref({ total: 0, active: 0, mastered: 0, byNote: {} })
const confirmClear = ref(false)

const mistakes = computed(() => listMistakes({ note: filterNote.value, includeMastered: includeMastered.value }))
const noteOptions = computed(() => {
  const set = new Set(Object.keys(stats.value.byNote || {}))
  return ['all', ...[...set].sort()]
})
const bankMap = computed(() => {
  const m = {}
  for (const q of bank.value) m[q.id] = q
  return m
})

function refresh() {
  stats.value = mistakeStats()
}

function answerText(m) {
  const q = bankMap.value[m.id]
  if (!q) return '（题目已不在当前题库，仅保留历史记录）'
  if (q.type === 'fill') return (q.answer || []).join(' / ')
  if (q.type === 'multi') return (q.answer || []).map((k) => String.fromCharCode(65 + k)).join('、')
  if (q.type === 'judge') return q.options?.[q.answer] ?? ''
  if (q.type === 'essay' || q.type === 'program') return '参见题目解析'
  return String.fromCharCode(65 + (q.answer || 0))
}

function fmt(iso) {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function toggleMastered(m) {
  if (m.mastered) unmarkMastered(m.id)
  else markMastered(m.id)
  refresh()
}

function doRemove(m) {
  removeMistake(m.id)
  refresh()
}

function doClear() {
  if (!confirmClear.value) { confirmClear.value = true; return }
  clearMistakes()
  confirmClear.value = false
  refresh()
}

onMounted(async () => {
  refresh()
  try {
    const res = await fetch('/data/questions.json')
    if (res.ok) bank.value = await res.json()
  } catch (e) { /* 题库加载失败不影响历史错题展示 */ }
  ready.value = true
})
</script>

<template>
  <div class="mk">
    <h1 class="mk-title">错题本</h1>
    <p class="mk-sub">只记录你答错的题，数据保存在本机浏览器，不会上传；换设备或清除浏览器数据后不会同步。</p>

    <div v-if="!ready" class="mk-empty">加载中…</div>
    <template v-else>
      <div class="mk-stats">
        <span>累计错题 <strong>{{ stats.total }}</strong></span>
        <span>待复习 <strong>{{ stats.active }}</strong></span>
        <span>已掌握 <strong>{{ stats.mastered }}</strong></span>
      </div>

      <div v-if="stats.total === 0" class="mk-empty">
        <p>还没有错题记录。</p>
        <p class="mk-hint">去 <a href="/quiz.html">习题测试</a> 答题，答错的题会自动出现在这里。</p>
      </div>

      <template v-else>
        <div class="mk-bar">
          <label>
            科目
            <select v-model="filterNote">
              <option value="all">全部（{{ stats.active }}）</option>
              <option v-for="n in noteOptions.filter((x) => x !== 'all')" :key="n" :value="n">
                {{ n }}（{{ stats.byNote[n] || 0 }}）
              </option>
            </select>
          </label>
          <label class="mk-check">
            <input type="checkbox" v-model="includeMastered" /> 显示已掌握
          </label>
          <button class="mk-btn danger" type="button" @click="doClear">
            {{ confirmClear ? '确认清空全部？' : '清空全部' }}
          </button>
        </div>

        <p v-if="mistakes.length === 0" class="mk-empty">当前筛选下没有错题。</p>
        <div v-for="m in mistakes" :key="m.id" class="mk-card" :class="{ mastered: m.mastered }">
          <div class="mk-meta">
            <span class="mk-note">{{ m.note || '未分类' }}</span>
            <span class="mk-topic">{{ m.topic }}</span>
            <span class="mk-count">错 {{ m.wrongCount }} 次</span>
            <span class="mk-date">{{ fmt(m.lastWrongAt) }}</span>
          </div>
          <p class="mk-q">{{ m.question }}</p>
          <p class="mk-ans"><strong>正确答案：</strong>{{ answerText(m) }}</p>
          <p class="mk-your">你的答案：{{ m.userAnswer || '（未作答）' }}</p>
          <div class="mk-actions">
            <button class="mk-btn" type="button" @click="toggleMastered(m)">
              {{ m.mastered ? '取消掌握' : '标记已掌握' }}
            </button>
            <button class="mk-btn ghost" type="button" @click="doRemove(m)">删除</button>
            <a class="mk-btn" :href="'/quiz.html'">去练习</a>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.mk { max-width: 860px; margin: 0 auto; padding: 8px 4px 40px; }
.mk-title { margin: 0 0 6px; font-size: 26px; }
.mk-sub { margin: 0 0 16px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.mk-stats { display: flex; gap: 20px; flex-wrap: wrap; margin-bottom: 16px; font-size: 13px; color: var(--vp-c-text-2); }
.mk-stats strong { color: var(--vp-c-text-1); font-size: 16px; }
.mk-bar { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; font-size: 13px; }
.mk-bar select { margin-left: 6px; padding: 4px 8px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.mk-check { display: inline-flex; align-items: center; gap: 6px; }
.mk-card { border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 14px 16px; margin-bottom: 10px; background: var(--vp-c-bg-soft); }
.mk-card.mastered { opacity: 0.65; }
.mk-meta { display: flex; gap: 10px; flex-wrap: wrap; font-size: 12px; color: var(--vp-c-text-3); margin-bottom: 8px; }
.mk-note { color: var(--vp-c-brand-1); }
.mk-q { margin: 0 0 8px; font-size: 15px; line-height: 1.7; }
.mk-ans, .mk-your { margin: 4px 0; font-size: 13px; line-height: 1.6; }
.mk-ans { color: var(--vp-c-text-1); }
.mk-your { color: var(--vp-c-text-2); }
.mk-actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.mk-btn { display: inline-block; padding: 5px 12px; font-size: 12px; border: 1px solid var(--vp-c-brand-1); border-radius: 6px; background: transparent; color: var(--vp-c-brand-1); text-decoration: none; cursor: pointer; }
.mk-btn:hover { background: var(--vp-c-brand-1); color: var(--vp-c-bg); }
.mk-btn.ghost { border-color: var(--vp-c-divider); color: var(--vp-c-text-2); }
.mk-btn.danger { border-color: #c0392b; color: #c0392b; margin-left: auto; }
.mk-btn:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.mk-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); font-size: 14px; }
.mk-hint a { color: var(--vp-c-brand-1); }
@media (prefers-reduced-motion: reduce) { .mk-btn { transition: none; } }
</style>
