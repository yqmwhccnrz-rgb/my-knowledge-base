<script setup>
import LoadingIndicator from './LoadingIndicator.vue'
import { useDataLoad } from './useDataLoad.js'
import { ref, computed } from 'vue'

const projects = ref([])
const subjects = ref([])
const openId = ref(null)
const direction = ref('all')

const directions = computed(() => ['all', ...new Set(projects.value.map((p) => p.direction))])
const shown = computed(() => direction.value === 'all' ? projects.value : projects.value.filter((p) => p.direction === direction.value))
const nameOf = (id) => subjects.value.find((s) => s.id === id)?.name || id

function toggle(id) { openId.value = openId.value === id ? null : id }

const { ready, failed, retry: reloadData } = useDataLoad(async (readData, signal) => {
  const [p, s] = await Promise.all([readData('projects'), readData('subjects')])
  if (signal.aborted) return
  projects.value = p
  subjects.value = s
})
</script>

<template>
  <div class="pj">
    <h1 class="pj-title">项目实践中心</h1>
    <p class="pj-sub">把课程知识转化为可展示成果的项目模板。以下为<strong>建议项目</strong>，尚未完成；成果链接与复盘留空，不虚构产出。点击卡片查看目标、前置知识、任务拆分与验收标准。</p>

    <p v-if="failed" role="alert">加载失败，请检查网络后<button type="button" @click="reloadData">重试</button></p>
    <div v-else-if="!ready" class="pj-empty" role="status"><LoadingIndicator label="加载中…" /></div>
    <template v-else>
      <div class="pj-bar">
        <label>
          方向
          <select v-model="direction">
            <option v-for="d in directions" :key="d" :value="d">{{ d === 'all' ? '全部' : d }}</option>
          </select>
        </label>
        <span class="pj-count">{{ shown.length }} 个项目建议</span>
      </div>

      <div v-for="p in shown" :key="p.id" class="pj-card">
        <button type="button" class="pj-head" :aria-expanded="openId === p.id" @click="toggle(p.id)">
          <span class="pj-name">{{ p.title }}</span>
          <span class="pj-dir">{{ p.direction }}</span>
          <span class="pj-chev">{{ openId === p.id ? '−' : '+' }}</span>
        </button>
        <template v-if="openId === p.id">
          <div class="pj-body">
            <p class="pj-goal"><strong>目标：</strong>{{ p.goal }}</p>
            <div class="pj-meta">
              <div><strong>前置知识</strong><span v-for="id in p.prerequisites" :key="id" class="pj-chip">{{ nameOf(id) }}</span></div>
              <div><strong>技术栈</strong><span v-for="t in p.stack" :key="t" class="pj-chip">{{ t }}</span></div>
            </div>
            <div class="pj-cols">
              <div>
                <h3>任务拆分</h3>
                <ol><li v-for="(t, i) in p.tasks" :key="i">{{ t }}</li></ol>
              </div>
              <div>
                <h3>验收标准</h3>
                <ul><li v-for="(a, i) in p.acceptance" :key="i">{{ a }}</li></ul>
              </div>
            </div>
            <p class="pj-data"><strong>数据来源：</strong>{{ p.dataSource }}</p>
            <p class="pj-status">
              <strong>成果：</strong>
              <a v-if="p.resultLink" :href="p.resultLink">查看成果 →</a>
              <span v-else class="pj-todo">待完成（尚未登记成果链接）</span>
            </p>
            <p class="pj-status"><strong>复盘：</strong><span class="pj-todo">{{ p.review || '待完成' }}</span></p>
          </div>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pj { max-width: 880px; margin: 0 auto; padding: 8px 4px 40px; }
.pj-title { margin: 0 0 6px; font-size: 26px; }
.pj-sub { margin: 0 0 18px; font-size: 13px; color: var(--vp-c-text-2); line-height: 1.7; }
.pj-bar { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; font-size: 13px; }
.pj-bar select { margin-left: 6px; padding: 4px 8px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.pj-count { color: var(--vp-c-text-3); }
.pj-card { border: 1px solid var(--vp-c-divider); border-radius: 10px; margin-bottom: 10px; background: var(--vp-c-bg-soft); overflow: hidden; }
.pj-head { display: flex; align-items: center; gap: 12px; width: 100%; padding: 14px 16px; border: 0; background: transparent; color: var(--vp-c-text-1); text-align: left; cursor: pointer; }
.pj-head:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: -2px; }
.pj-name { font-size: 15px; font-weight: 600; }
.pj-dir { font-size: 11px; color: var(--vp-c-brand-1); border: 1px solid var(--vp-c-brand-1); border-radius: 999px; padding: 1px 8px; }
.pj-chev { margin-left: auto; font-size: 18px; color: var(--vp-c-text-3); }
.pj-body { padding: 0 16px 16px; border-top: 1px solid var(--vp-c-divider); }
.pj-goal { font-size: 14px; line-height: 1.8; margin: 14px 0; }
.pj-meta { display: flex; gap: 24px; flex-wrap: wrap; font-size: 12px; margin-bottom: 14px; }
.pj-meta > div { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.pj-meta strong { color: var(--vp-c-text-2); }
.pj-chip { font-size: 11px; padding: 1px 7px; border: 1px solid var(--vp-c-divider); border-radius: 999px; color: var(--vp-c-text-2); }
.pj-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; font-size: 13px; line-height: 1.8; }
.pj-cols h3 { font-size: 13px; margin: 0 0 4px; }
.pj-cols ol, .pj-cols ul { padding-left: 18px; margin: 0; }
.pj-data, .pj-status { font-size: 13px; line-height: 1.7; margin: 12px 0 0; }
.pj-todo { color: var(--vp-c-text-3); }
.pj-status a { color: var(--vp-c-brand-1); }
.pj-empty { padding: 28px 12px; text-align: center; color: var(--vp-c-text-2); }
@media (max-width: 640px) { .pj-cols { grid-template-columns: 1fr; } }
</style>
