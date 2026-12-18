<script setup>
import { ref, computed, onMounted } from 'vue'
import { mistakeStats, listMistakes } from './useMistakes.js'
import { fetchJson, notifyAuthExpired, LoginExpiredError } from './favoritesApi.js'

const ready = ref(false)
const stats = ref(null)
const mistakes = ref([])
const records = ref([])
const favorites = ref([])
const noteNames = ref({})

const noteOf = (id) => noteNames.value[id] || id || '未分类'
const hasData = computed(() =>
  (stats.value && stats.value.total > 0) || records.value.length > 0 || favorites.value.length > 0
)

// 薄弱知识点：按 wrongCount 排序，只列错误次数≥2 的题（真实错题记录）
const weak = computed(() =>
  mistakes.value.filter((m) => (m.wrongCount || 0) >= 2).slice(0, 8)
)

function fmt(iso) {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

onMounted(async () => {
  stats.value = mistakeStats()
  mistakes.value = listMistakes({ includeMastered: true })
  try {
    const s = await fetch('/data/subjects.json').then((r) => r.json())
    noteNames.value = Object.fromEntries(s.map((x) => [x.questionKey || x.id, x.name]))
  } catch (e) { /* 名称映射失败不影响统计 */ }
  // 云端数据：失败为空，不虚构
  await Promise.allSettled([
    fetchJson('/api/records', { headers: { 'x-visitor-id': localStorage.getItem('kb_visitor_id') || '' } })
      .then((r) => { records.value = Array.isArray(r) ? r : [] })
      .catch((e) => { if (e instanceof LoginExpiredError) notifyAuthExpired() }),
    fetchJson('/api/favorites', { headers: { 'x-visitor-id': localStorage.getItem('kb_visitor_id') || '' } })
      .then((r) => { favorites.value = Array.isArray(r) ? r : [] })
      .catch((e) => { if (e instanceof LoginExpiredError) notifyAuthExpired() })
  ])
  ready.value = true
})
</script>

<template>
  <div class="db">
    <h1 class="db-title">学习仪表盘</h1>
    <p class="db-sub">所有数字来自你本机浏览器与云端接口的真实记录；没有记录时显示「—」，不展示虚构的 0% 或趋势。</p>

    <div v-if="!ready" class="db-empty">加载中…</div>
    <template v-else>
      <div v-if="!hasData" class="db-empty">
        <p>还没有学习数据。</p>
        <p class="db-hint">去 <a href="/quiz.html">习题测试</a> 答题，或 <a href="/mistakes.html">复习错题</a>，这里会逐步出现统计。</p>
      </div>

      <template v-else>
        <div class="db-grid">
          <div class="db-card">
            <span class="db-k">累计错题</span>
            <strong class="db-v">{{ stats.total }}</strong>
            <span class="db-note">本机错题本</span>
          </div>
          <div class="db-card">
            <span class="db-k">待复习 / 逾期</span>
            <strong class="db-v">{{ stats.active }} / {{ stats.overdue }}</strong>
            <span class="db-note">按 SM-2 到期计算</span>
          </div>
          <div class="db-card">
            <span class="db-k">已掌握</span>
            <strong class="db-v">{{ stats.mastered }}</strong>
            <span class="db-note">本机错题本</span>
          </div>
          <div class="db-card">
            <span class="db-k">云端答题记录</span>
            <strong class="db-v">{{ records.length ? records.length : '—' }}</strong>
            <span class="db-note">需登录 / API 可用</span>
          </div>
        </div>

        <section class="db-sec">
          <h2>错题按科目分布</h2>
          <p v-if="!stats.byNote || !Object.keys(stats.byNote).length" class="db-hint">暂无分布数据。</p>
          <ul v-else class="db-list">
            <li v-for="(cnt, name) in stats.byNote" :key="name">
              <span>{{ noteOf(name) }}</span>
              <span class="db-bar"><i :style="{ width: Math.min(100, (cnt / Math.max(1, stats.active)) * 100) + '%' }"></i></span>
              <strong>{{ cnt }}</strong>
            </li>
          </ul>
        </section>

        <section class="db-sec">
          <h2>薄弱知识点（错误次数 ≥ 2）</h2>
          <p v-if="!weak.length" class="db-hint">暂无多次出错的题目；继续练习后会自动归纳。</p>
          <ul v-else class="db-weak">
            <li v-for="m in weak" :key="m.id">
              <span class="db-w-note">{{ noteOf(m.note) }}</span>
              <span class="db-w-q">{{ m.question }}</span>
              <span class="db-w-c">错 {{ m.wrongCount }} 次</span>
            </li>
          </ul>
        </section>

        <section class="db-sec">
          <h2>最近练习记录</h2>
          <p v-if="!records.length" class="db-hint">暂无云端记录。答题后在习题页点「保存成绩」即可记录。</p>
          <ul v-else class="db-rec">
            <li v-for="(r, i) in records.slice(0, 10)" :key="i">
              <span>{{ noteOf(r.note) }}</span>
              <span>{{ r.score }} / {{ r.total }}</span>
              <span class="db-date">{{ fmt(r.date) }}</span>
            </li>
          </ul>
        </section>

        <p class="db-foot">数据范围：错题与复习状态保存在本机浏览器（换设备不同步）；答题记录与收藏来自云端接口（需登录）。本站未接入大模型，不生成虚构趋势。</p>
      </template>
    </template>
  </div>
</template>

<style scoped>
.db { max-width: 900px; margin: 0 auto; padding: 8px 4px 40px; }
.db-title { margin: 0 0 6px; font-size: 26px; }
.db-sub { margin: 0 0 18px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.db-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 24px; }
.db-card { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border: 1px solid var(--vp-c-divider); border-radius: 10px; background: var(--vp-c-bg-soft); }
.db-k { font-size: 12px; color: var(--vp-c-text-2); }
.db-v { font-size: 24px; color: var(--vp-c-text-1); }
.db-note { font-size: 11px; color: var(--vp-c-text-3); }
.db-sec { margin-bottom: 26px; }
.db-sec h2 { font-size: 17px; margin: 0 0 12px; }
.db-list, .db-weak, .db-rec { list-style: none; padding: 0; margin: 0; }
.db-list li { display: flex; align-items: center; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--vp-c-divider); font-size: 13px; }
.db-bar { flex: 1; height: 6px; background: var(--vp-c-divider); border-radius: 3px; overflow: hidden; }
.db-bar i { display: block; height: 100%; background: var(--vp-c-brand-1); }
.db-weak li { display: flex; gap: 10px; align-items: baseline; padding: 8px 0; border-bottom: 1px solid var(--vp-c-divider); font-size: 13px; flex-wrap: wrap; }
.db-w-note { color: var(--vp-c-brand-1); flex: none; }
.db-w-q { flex: 1; min-width: 200px; }
.db-w-c { color: var(--vp-c-text-2); flex: none; }
.db-rec li { display: flex; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--vp-c-divider); font-size: 13px; }
.db-date { margin-left: auto; color: var(--vp-c-text-3); }
.db-hint { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.db-hint a { color: var(--vp-c-brand-1); }
.db-empty { padding: 32px 12px; text-align: center; color: var(--vp-c-text-2); font-size: 14px; }
.db-foot { margin-top: 24px; font-size: 12px; color: var(--vp-c-text-3); line-height: 1.7; }
</style>
