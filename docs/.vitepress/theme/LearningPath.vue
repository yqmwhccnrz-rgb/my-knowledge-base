<script setup>
import { ref, computed, onMounted } from 'vue'
import { buildPath } from './learning-path.js'
import { mistakeStats } from './useMistakes.js'

const subjects = ref([])
const graph = ref({ edges: [] })
const goal = ref('all')
const bySubject = ref({})
const ready = ref(false)

const path = computed(() => buildPath(subjects.value, graph.value.edges || [], bySubject.value, goal.value === 'all' ? null : goal.value))

function collectMistakes() {
  const st = mistakeStats()
  bySubject.value = Object.fromEntries(
    Object.entries(st.byNote || {}).map(([note, cnt]) => {
      const sub = subjects.value.find((s) => s.name === note || s.questionKey === note || s.id === note)
      return [sub?.id || note, { active: cnt, wrong: cnt, mastered: 0 }]
    })
  )
}

onMounted(async () => {
  try {
    const [s, g] = await Promise.all([
      fetch('/data/subjects.json').then((r) => r.json()),
      fetch('/data/knowledge-graph.json').then((r) => r.json())
    ])
    subjects.value = s
    graph.value = g
  } catch (e) { /* 数据加载失败显示空状态 */ }
  collectMistakes()
  ready.value = true
})
</script>

<template>
  <div class="lp">
    <h1 class="lp-title">学习路径</h1>
    <p class="lp-sub">按课程先修关系排序，并结合本机错题给出「为什么现在学这个」的理由。路径可解释、可调整；错题数据仅来自本机，换设备不同步。</p>

    <div v-if="!ready" class="lp-empty">加载中…</div>
    <template v-else>
      <div class="lp-bar">
        <label>
          学习目标
          <select v-model="goal">
            <option value="all">全部课程（完整顺序）</option>
            <option v-for="s in subjects.filter((x) => x.enabled && x.questionKey)" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <span class="lp-count">{{ path.length }} 门课程</span>
      </div>

      <ol class="lp-steps">
        <li v-for="(step, i) in path" :key="step.subjectId" class="lp-step" :class="step.priority">
          <span class="lp-no">{{ i + 1 }}</span>
          <div class="lp-body">
            <div class="lp-head">
              <strong>{{ step.name }}</strong>
              <span v-if="step.priority === 'goal'" class="lp-tag goal">目标</span>
              <span v-else-if="step.priority === 'review'" class="lp-tag warn">建议先复习</span>
              <span v-else-if="step.active" class="lp-tag">{{ step.active }} 道待复习</span>
            </div>
            <p class="lp-reason">{{ step.reason }}</p>
            <a class="lp-link" :href="subjects.find((s) => s.id === step.subjectId)?.notePath">打开笔记 →</a>
          </div>
        </li>
      </ol>
      <p class="lp-foot">说明：路径基于课程级先修关系（见知识图谱），并结合本机错题数量调整提示；不使用答错次数作为唯一能力判断，也不生成虚构掌握率。</p>
    </template>
  </div>
</template>

<style scoped>
.lp { max-width: 820px; margin: 0 auto; padding: 8px 4px 40px; }
.lp-title { margin: 0 0 6px; font-size: 26px; }
.lp-sub { margin: 0 0 18px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.lp-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 18px; font-size: 13px; }
.lp-bar select { margin-left: 6px; padding: 5px 10px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.lp-count { color: var(--vp-c-text-3); }
.lp-steps { list-style: none; padding: 0; margin: 0; }
.lp-step { display: flex; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--vp-c-divider); }
.lp-no { flex: none; width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; font-size: 12px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
.lp-step.goal .lp-no { background: var(--vp-c-brand-1); color: var(--vp-c-on-brand, #fff); }
.lp-body { flex: 1; }
.lp-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lp-reason { margin: 4px 0; font-size: 13px; color: var(--vp-c-text-2); }
.lp-tag { font-size: 11px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--vp-c-divider); color: var(--vp-c-text-2); }
.lp-tag.goal { color: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); }
.lp-tag.warn { color: #8a5a1f; border-color: rgba(138,90,31,.4); }
.lp-link { font-size: 12px; color: var(--vp-c-brand-1); }
.lp-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); }
.lp-foot { margin-top: 20px; font-size: 12px; color: var(--vp-c-text-3); line-height: 1.7; }
</style>
