<script setup>
import { ref, computed, onMounted } from 'vue'

const graph = ref({ nodes: [], edges: [] })
const subjects = ref([])
const ready = ref(false)
const selected = ref(null)
const category = ref('all')

const TYPE_LABEL = {
  prerequisite: '前置', contains: '包含', related: '相关', applies_to: '应用于', contrasts_with: '对比'
}

const categories = computed(() => ['all', ...new Set(graph.value.nodes.map((n) => n.category))])
const nodes = computed(() => category.value === 'all'
  ? graph.value.nodes
  : graph.value.nodes.filter((n) => n.category === category.value))

const labelOf = (id) => graph.value.nodes.find((n) => n.id === id)?.label || id
const subjectOf = (id) => subjects.value.find((s) => s.id === id)

const relations = computed(() => {
  if (!selected.value) return []
  return graph.value.edges
    .filter((e) => e.from === selected.value || e.to === selected.value)
    .map((e) => ({
      ...e,
      direction: e.from === selected.value ? 'out' : 'in',
      other: e.from === selected.value ? e.to : e.from,
      otherLabel: labelOf(e.from === selected.value ? e.to : e.from)
    }))
})

function pick(id) {
  selected.value = selected.value === id ? null : id
}

onMounted(async () => {
  try {
    const [g, s] = await Promise.all([
      fetch('/data/knowledge-graph.json').then((r) => r.json()),
      fetch('/data/subjects.json').then((r) => r.json())
    ])
    graph.value = g
    subjects.value = s
  } catch (e) { /* 数据加载失败时显示空状态 */ }
  ready.value = true
})
</script>

<template>
  <div class="kg">
    <h1 class="kg-title">知识图谱</h1>
    <p class="kg-sub">课程级依赖关系原型。点击课程查看它的前置、后续与相关课程；关系为学科体系的常见依赖，属建议性质。</p>

    <div v-if="!ready" class="kg-empty">加载中…</div>
    <template v-else-if="graph.nodes.length">
      <div class="kg-bar">
        <label>
          分类
          <select v-model="category">
            <option v-for="c in categories" :key="c" :value="c">{{ c === 'all' ? '全部' : c }}</option>
          </select>
        </label>
        <span class="kg-count">{{ nodes.length }} 门课程 · {{ graph.edges.length }} 条关系</span>
      </div>

      <div class="kg-grid">
        <div class="kg-list">
          <button
            v-for="n in nodes" :key="n.id" type="button"
            class="kg-node" :class="{ active: selected === n.id }"
            @click="pick(n.id)"
          >
            <span class="kg-node-label">{{ n.label }}</span>
            <span class="kg-node-cat">{{ n.category }}</span>
          </button>
        </div>

        <aside class="kg-detail" aria-live="polite">
          <template v-if="!selected">
            <p class="kg-hint">选择左侧课程，查看它与其它课程的关系。</p>
          </template>
          <template v-else>
            <h2>{{ labelOf(selected) }}</h2>
            <a v-if="subjectOf(selected)" class="kg-link" :href="subjectOf(selected).notePath">打开课程笔记 →</a>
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
    <div v-else class="kg-empty">图谱数据加载失败，请稍后重试。</div>
  </div>
</template>

<style scoped>
.kg { max-width: 980px; margin: 0 auto; padding: 8px 4px 40px; }
.kg-title { margin: 0 0 6px; font-size: 26px; }
.kg-sub { margin: 0 0 16px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.kg-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; font-size: 13px; }
.kg-bar select { margin-left: 6px; padding: 4px 8px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.kg-count { color: var(--vp-c-text-3); }
.kg-grid { display: grid; grid-template-columns: 1fr 320px; gap: 20px; }
.kg-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; align-content: start; }
.kg-node { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 12px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); text-align: left; cursor: pointer; }
.kg-node:hover, .kg-node.active { border-color: var(--vp-c-brand-1); }
.kg-node.active { box-shadow: inset 3px 0 0 var(--vp-c-brand-1); }
.kg-node:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.kg-node-label { font-size: 14px; font-weight: 600; }
.kg-node-cat { font-size: 11px; color: var(--vp-c-text-3); }
.kg-detail { position: sticky; top: 80px; align-self: start; border: 1px solid var(--vp-c-divider); border-radius: 10px; padding: 16px; background: var(--vp-c-bg-soft); }
.kg-detail h2 { margin: 0 0 8px; font-size: 18px; }
.kg-link { font-size: 12px; color: var(--vp-c-brand-1); }
.kg-hint { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.7; }
.kg-rels { list-style: none; padding: 0; margin: 12px 0 0; }
.kg-rels li { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--vp-c-divider); font-size: 13px; }
.kg-type { font-size: 11px; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); }
.kg-type.prerequisite { color: #2f6b4f; border-color: rgba(47,107,79,.35); }
.kg-type.contrasts_with { color: #8a5a1f; border-color: rgba(138,90,31,.35); }
.kg-dir { color: var(--vp-c-text-3); }
.kg-rel-node { border: 0; background: none; color: var(--vp-c-brand-1); cursor: pointer; padding: 2px 0; font-size: 13px; }
.kg-rel-node:focus-visible { outline: 2px solid var(--vp-c-brand-1); }
.kg-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); }
@media (max-width: 860px) {
  .kg-grid { grid-template-columns: 1fr; }
  .kg-detail { position: static; }
}
@media (prefers-reduced-motion: reduce) { .kg-node { transition: none; } }
</style>
