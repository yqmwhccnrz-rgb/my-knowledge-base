<script setup>
import { ref, computed, onMounted } from 'vue'

const graph = ref({ nodes: [], edges: [] })
const kp = ref(null) // 知识点级图谱（可选）
const subjects = ref([])
const ready = ref(false)
const selected = ref(null)
const category = ref('all')
const level = ref('course') // course | chapter | knowledge
const keyword = ref('')
const kpSubject = ref('all')

const TYPE_LABEL = {
  prerequisite: '前置', contains: '包含', related: '相关', applies_to: '应用于', contrasts_with: '对比',
  related_to: '相关联', derived_from: '推导自', application: '应用于', contrast: '对比'
}

const categories = computed(() => ['all', ...new Set(graph.value.nodes.map((n) => n.category))])

// 当前层级的节点列表
const nodes = computed(() => {
  let list
  if (level.value === 'course') {
    list = category.value === 'all' ? graph.value.nodes : graph.value.nodes.filter((n) => n.category === category.value)
  } else {
    const pool = level.value === 'chapter' ? (kp.value?.chapters || []) : (kp.value?.knowledgePoints || [])
    list = kpSubject.value === 'all' ? pool : pool.filter((n) => n.subjectId === kpSubject.value)
  }
  const q = keyword.value.trim().toLowerCase()
  if (q) list = list.filter((n) => (n.label || '').toLowerCase().includes(q))
  return list
})

const kpSubjects = computed(() => {
  const pool = level.value === 'chapter' ? (kp.value?.chapters || []) : (kp.value?.knowledgePoints || [])
  return ['all', ...new Set(pool.map((n) => n.subjectId))]
})

const allLabel = (id) => {
  if (level.value === 'course') return graph.value.nodes.find((n) => n.id === id)?.label || id
  const pool = [...(kp.value?.chapters || []), ...(kp.value?.knowledgePoints || [])]
  return pool.find((n) => n.id === id)?.label || id
}
const subjectOf = (id) => subjects.value.find((s) => s.id === id)
const detailNode = computed(() => {
  if (!selected.value) return null
  const pool = level.value === 'course'
    ? graph.value.nodes
    : [...(kp.value?.chapters || []), ...(kp.value?.knowledgePoints || [])]
  return pool.find((n) => n.id === selected.value) || null
})

const relations = computed(() => {
  if (!selected.value) return []
  const edges = level.value === 'course' ? graph.value.edges : (kp.value?.relations || [])
  return edges
    .filter((e) => e.from === selected.value || e.to === selected.value)
    .map((e) => ({
      ...e,
      direction: e.from === selected.value ? 'out' : 'in',
      other: e.from === selected.value ? e.to : e.from,
      otherLabel: allLabel(e.from === selected.value ? e.to : e.from)
    }))
})

function setLevel(l) {
  level.value = l
  selected.value = null
  keyword.value = ''
}
function pick(id) { selected.value = selected.value === id ? null : id }

onMounted(async () => {
  try {
    const [g, s, p] = await Promise.all([
      fetch('/data/knowledge-graph.json').then((r) => r.json()),
      fetch('/data/subjects.json').then((r) => r.json()),
      fetch('/data/knowledge-points.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ])
    graph.value = g
    subjects.value = s
    kp.value = p
  } catch (e) { /* 数据加载失败时显示空状态 */ }
  ready.value = true
})
</script>

<template>
  <div class="kg">
    <h1 class="kg-title">知识图谱</h1>
    <p class="kg-sub">课程先修关系 + 笔记章节 / 知识点层级。章节与知识点的锚点均从真实笔记提取；关系为学科体系的常见依赖，属建议性质。</p>

    <div v-if="!ready" class="kg-empty">加载中…</div>
    <template v-else>
      <div class="kg-tabs" role="tablist" aria-label="图谱层级">
        <button type="button" role="tab" :aria-selected="level === 'course'" :class="{ on: level === 'course' }" @click="setLevel('course')">课程层</button>
        <button type="button" role="tab" :aria-selected="level === 'chapter'" :class="{ on: level === 'chapter' }" :disabled="!kp" @click="setLevel('chapter')">章节层</button>
        <button type="button" role="tab" :aria-selected="level === 'knowledge'" :class="{ on: level === 'knowledge' }" :disabled="!kp" @click="setLevel('knowledge')">知识点层</button>
      </div>

      <div class="kg-bar">
        <label v-if="level === 'course'">
          分类
          <select v-model="category">
            <option v-for="c in categories" :key="c" :value="c">{{ c === 'all' ? '全部' : c }}</option>
          </select>
        </label>
        <label v-else>
          课程
          <select v-model="kpSubject">
            <option v-for="c in kpSubjects" :key="c" :value="c">{{ c === 'all' ? '全部' : (subjectOf(c)?.name || c) }}</option>
          </select>
        </label>
        <label>
          搜索
          <input v-model="keyword" type="search" placeholder="按名称筛选" aria-label="按名称筛选节点" />
        </label>
        <span class="kg-count">{{ nodes.length }} 个节点</span>
      </div>

      <div class="kg-grid">
        <div class="kg-list">
          <button
            v-for="n in nodes" :key="n.id" type="button"
            class="kg-node" :class="{ active: selected === n.id }"
            :title="n.label" @click="pick(n.id)"
          >
            <span class="kg-node-label">{{ n.label }}</span>
            <span class="kg-node-cat">{{ level === 'course' ? n.category : (subjectOf(n.subjectId)?.name || n.subjectId) }}</span>
          </button>
          <p v-if="nodes.length === 0" class="kg-empty">没有匹配的节点。</p>
        </div>

        <aside class="kg-detail" aria-live="polite">
          <template v-if="!detailNode">
            <p class="kg-hint">选择左侧节点，查看关系与笔记定位。</p>
          </template>
          <template v-else>
            <h2>{{ detailNode.label }}</h2>
            <p v-if="level !== 'course'" class="kg-meta">所属课程：{{ subjectOf(detailNode.subjectId)?.name || detailNode.subjectId }}</p>
            <a v-if="detailNode.notePath" class="kg-link" :href="detailNode.notePath">打开笔记对应位置 →</a>
            <div v-if="level !== 'course'" class="kg-quick">
              <a class="kg-link" href="/quiz.html">去做相关练习 →</a>
              <a class="kg-link" href="/mistakes.html">查看错题掌握度 →</a>
            </div>
            <p v-if="relations.length === 0" class="kg-hint">暂无登记关系。</p>
            <ul v-else class="kg-rels">
              <li v-for="(r, i) in relations" :key="i">
                <span class="kg-type" :class="r.type">{{ TYPE_LABEL[r.type] || r.type }}</span>
                <span class="kg-dir">{{ r.direction === 'out' ? '→' : '←' }}</span>
                <button type="button" class="kg-rel-node" @click="pick(r.other)">{{ r.otherLabel }}</button>
              </li>
            </ul>
          </template>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.kg { max-width: 980px; margin: 0 auto; padding: 8px 4px 40px; }
.kg-title { margin: 0 0 6px; font-size: 26px; }
.kg-sub { margin: 0 0 16px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.kg-tabs { display: inline-flex; gap: 4px; padding: 3px; margin-bottom: 14px; border: 1px solid var(--vp-c-divider); border-radius: 8px; }
.kg-tabs button { padding: 5px 14px; font-size: 13px; border: 0; border-radius: 6px; background: transparent; color: var(--vp-c-text-2); cursor: pointer; }
.kg-tabs button.on { background: var(--vp-c-brand-1); color: var(--vp-c-on-brand, #fff); }
.kg-tabs button:disabled { opacity: 0.45; cursor: not-allowed; }
.kg-tabs button:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; }
.kg-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; font-size: 13px; flex-wrap: wrap; }
.kg-bar select, .kg-bar input { margin-left: 6px; padding: 4px 8px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.kg-count { color: var(--vp-c-text-3); }
.kg-grid { display: grid; grid-template-columns: 1fr 320px; gap: 20px; }
.kg-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; align-content: start; max-height: 70vh; overflow-y: auto; padding-right: 4px; }
.kg-node { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 12px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); text-align: left; cursor: pointer; }
.kg-node:hover, .kg-node.active { border-color: var(--vp-c-brand-1); }
.kg-node.active { box-shadow: inset 3px 0 0 var(--vp-c-brand-1); }
.kg-node:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.kg-node-label { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.kg-node-cat { font-size: 11px; color: var(--vp-c-text-3); }
.kg-detail { position: sticky; top: 80px; align-self: start; border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 16px; background: var(--vp-c-bg-soft); }
.kg-detail h2 { margin: 0 0 8px; font-size: 18px; }
.kg-meta { font-size: 12px; color: var(--vp-c-text-2); margin: 0 0 8px; }
.kg-link { display: inline-block; font-size: 12px; color: var(--vp-c-brand-1); margin-right: 12px; }
.kg-quick { margin-top: 8px; }
.kg-hint { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.kg-rels { list-style: none; padding: 0; margin: 12px 0 0; }
.kg-rels li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--vp-c-divider); font-size: 13px; }
.kg-type { font-size: 11px; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); }
.kg-type.prerequisite { color: #2f6b4f; border-color: rgba(47,107,79,.35); }
.kg-type.contrasts_with, .kg-type.contrast { color: #8a5a1f; border-color: rgba(138,90,31,.35); }
.kg-dir { color: var(--vp-c-text-3); }
.kg-rel-node { border: 0; background: none; color: var(--vp-c-brand-1); cursor: pointer; padding: 2px 0; font-size: 13px; text-align: left; }
.kg-rel-node:focus-visible { outline: 2px solid var(--vp-c-brand-1); }
.kg-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); }
@media (max-width: 860px) {
  .kg-grid { grid-template-columns: 1fr; }
  .kg-detail { position: static; }
  .kg-list { max-height: 42vh; }
}
@media (prefers-reduced-motion: reduce) { .kg-node { transition: none; } }
</style>
