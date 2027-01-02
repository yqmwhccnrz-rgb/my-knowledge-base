<script setup>
import LoadingIndicator from './LoadingIndicator.vue'
import { useProgress } from './studyProgress.js'
import { withStudyData, useDataLoad, MissingStudyAsset } from './useDataLoad.js'
import { useLocalCpaFavorites } from './localFavorites.js'
import QuestionNote from './QuestionNote.vue'
import CpaSource from './CpaSource.vue'
import { computed, watch, nextTick, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import { cpaBatches } from './question-partitions.js'
import { chapterOf, sessionIds, drawQuestionId, hasAnswer, resultFor, CPA_RECORD_REVISION, compatibleRecords } from './cpa-practice.js'

const { read, save, unavailable } = useProgress('cpa-v1')
const { frontmatter } = useData()
const subjects = ref([])
// 索引包含全库 ID、科目和章节；题干只加载当前题所在科目的一小批。
const index = shallowRef([])
const questionBanks = shallowRef(new Map())
const requests = new Map()
const failures = shallowRef(new Set())
const subject = ref('all')
const chapter = ref('all')
const mode = ref('order')
const session = ref(null)
const { favorites, ready: favoriteReady, storageWarning, beginFavorites, toggleFavorite } = useLocalCpaFavorites()
const typeNames = { choice: '单选题', multi: '多选题', judge: '判断题', essay: '主观题', fill: '填空题' }
const byId = computed(() => new Map(index.value.map(q => [q.id, q])))
const scope = computed(() => subject.value === 'all' ? index.value : index.value.filter(q => q.note === subject.value))
const chapters = computed(() => {
  const items = new Map()
  for (const q of scope.value) {
    const key = q.chapter
    items.set(key, (items.get(key) || 0) + 1)
  }
  return [...items].sort(([a], [b]) => a === 'other' ? 1 : b === 'other' ? -1 : Number(a) - Number(b))
})
const pool = computed(() => chapter.value === 'all' ? scope.value : scope.value.filter(q => q.chapter === chapter.value))
const currentId = computed(() => session.value?.ids[session.value.index])
const partitions = computed(() => cpaBatches(index.value))
const currentBatch = computed(() => partitions.value.byId.get(currentId.value))
const question = computed(() => questionBanks.value.get(currentBatch.value)?.get(currentId.value))
const questionFailed = computed(() => failures.value.has(currentBatch.value))
const questionLoading = computed(() => currentBatch.value && !question.value && !questionFailed.value)
const record = computed(() => question.value && session.value?.records[question.value.id])
const draft = computed(() => record.value?.answer ?? (question.value?.type === 'multi' ? [] : question.value?.type === 'essay' ? '' : null))
const submitted = computed(() => record.value?.submitted === true)
const feedbackCorrect = computed(() => submitted.value && question.value && hasAnswer(question.value, record.value.answer)
  ? resultFor(question.value, record.value.answer) : record.value?.correct ?? null)
const favoritePool = computed(() => {
  const saved = new Set(favorites.value)
  return index.value.filter(q => saved.has(q.id))
})
function subjectInfo(key) { return subjects.value.find(s => s.questionKey === key) }
function subjectName(key) { return subjectInfo(key)?.name.replace('笔记（CPA）', '') || key }
function chapterName(key) {
  if (key === 'other') return '综合 / 其他'
  const name = frontmatter.value.cpaChapters?.[subject.value]?.[key] || ''
  return '第 ' + key + ' 章' + (name ? ' ' + name : '')
}
const { ready: indexReady, failed: indexFailed, retry: load } = useDataLoad(async (requestData, signal) => {
  const [rows, registry] = await Promise.all([requestData('questions-cpa-index'), requestData('subjects')])
  if (signal.aborted) return
  subjects.value = registry.filter(s => s.enabled && s.group === 'cpa' && s.questionKey).sort((a,b) => a.sort-b.sort)
  const keys = new Set(subjects.value.map(s => s.questionKey))
  if (!rows.length || rows.some(row => !Array.isArray(row) || row.length !== 3 ||
      typeof row[0] !== 'string' || !row[0] || !keys.has(row[1]) ||
      typeof row[2] !== 'string' || !/^(?:\d+|other)$/.test(row[2])) ||
      new Set(rows.map(row => row[0])).size !== rows.length) {
    throw new Error('invalid CPA index')
  }
  index.value = rows.map(([id, note, chapter]) => ({ id, note, chapter }))
  beginFavorites([...byId.value.keys()])
  const params = new URLSearchParams(location.search)
  const last = read('filters' + location.search)
  const requested = params.get('subject') ?? last?.subject
  const target = params.get('chapter') ?? (requested === last?.subject ? last?.chapter : null)
  if (last && last.subject === requested && last.chapter === target) mode.value = last.mode
  if (subjects.value.some(s => s.questionKey === requested)) {
    subject.value = requested
    if (chapters.value.some(([key]) => key === target)) chapter.value = target
  }
  showFiltered()
}, {reuseStudyData:true, navigationPage:'cpa-practice.html'})
const loading = computed(() => !indexReady.value && !indexFailed.value)
const error = computed(() => indexFailed.value ? '题库加载失败，请检查网络后重试。' : '')


// 每批请求只发一次；加载完成只写入对应批次缓存，不覆盖正在切换的题目。
async function loadBatch(key = currentBatch.value, speculative = false) {
  if (!key || questionBanks.value.has(key)) return
  if (requests.has(key)) {
    if (!speculative) requests.get(key).speculative = false
    return
  }
  const nextFailures = new Set(failures.value)
  nextFailures.delete(key)
  failures.value = nextFailures
  const controller = new AbortController()
  const request = { controller, speculative }
  requests.set(key, request)
  try {
    await withStudyData(controller.signal, async requestData => {
      let rows
      const indexed = partitions.value.batches.get(key) || []
      try {
        rows = await requestData('questions-cpa-' + key, request.speculative ? {priority:'low'} : undefined)
      } catch (error) {
        if (!(error instanceof MissingStudyAsset) || controller.signal.aborted || !indexed.length) throw error
        const note = indexed[0].note
        const full = await requestData('questions-cpa-' + note, request.speculative ? {priority:'low'} : undefined)
        const expected = index.value.filter(q => q.note === note)
        const byId = new Map(full.map(q => [q.id, q]))
        if (full.length !== expected.length || byId.size !== expected.length ||
            expected.some(q => !byId.has(q.id) || byId.get(q.id).note !== note || chapterOf(byId.get(q.id)) !== q.chapter))
          throw new Error('CPA fallback bank does not match index')
        rows = indexed.map(q => byId.get(q.id))
      }
      // 请求身份随重试变化，旧响应只能写自己的批次，不能覆盖新代次。
      if (requests.get(key) !== request || controller.signal.aborted) return
      const loaded = new Map(rows.map(q => [q.id, q]))
      if (rows.length !== indexed.length || loaded.size !== indexed.length ||
          indexed.some(q => !loaded.has(q.id) || loaded.get(q.id).note !== q.note || chapterOf(loaded.get(q.id)) !== q.chapter)) {
        throw new Error('CPA subject bank does not match index')
      }
      const next = new Map(questionBanks.value).set(key, loaded)
      // 限制正文内存，保留当前题与计划中题目；共享缓存仍有自身上限。
      const protectedKeys = new Set([currentBatch.value, ...(randomPlan?.ids.map(id => partitions.value.byId.get(id)) || [])])
      while (next.size > 16) {
        const oldest = [...next.keys()].find(k => !protectedKeys.has(k))
        if (!oldest) break
        next.delete(oldest)
      }
      questionBanks.value = next
    })
  } catch {
    if (requests.get(key) === request && !controller.signal.aborted && (!request.speculative || key === currentBatch.value))
      failures.value = new Set(failures.value).add(key)
  } finally {
    if (requests.get(key) === request) requests.delete(key)
  }
}
watch(currentBatch, key => loadBatch(key))
onBeforeUnmount(() => {
  clearTimeout(warmTimer)
  for (const request of requests.values()) request.controller.abort()
  requests.clear()
})


function showFiltered() {
  if (mode.value === 'random') {
    const saved = read(sessionKey())
    if (saved && pool.value.some(q => q.id === saved.id)) {
      setSession({ kind: 'random', ids: [saved.id], index: 0, records: compatibleRecords(saved) })
    } else drawRandom()
  } else startOrder()
}
function selectSubject() { chapter.value = 'all'; showFiltered() }
function selectChapter() { showFiltered() }
function sessionKey() {
  return [mode.value, subject.value, chapter.value].join(':')
}
// 每次作答都会替换当前题的记录，翻页时不遍历此前所有答案。
watch(() => [session.value?.index, session.value?.records[currentId.value]], () => {
  const current = session.value
  if (!current || current.kind === 'favorites') return
  save('filters' + location.search, { subject: subject.value, chapter: chapter.value, mode: mode.value })
  if (current.index || Object.keys(current.records).length) save('recent', {name:'CPA 刷题', title:(subject.value === 'all' ? '综合' : subjectName(subject.value)) + ' · 第 ' + (current.index + 1) + ' 题', time:Date.now(), search:location.search})
  save(sessionKey(), { id: current.ids[current.index], records: current.records, revision: CPA_RECORD_REVISION })
})
let focusAfterMove = null
function setSession(next) {
  focusAfterMove = null
  session.value = next
}
function startOrder(restart = false) {
  if (!restart && session.value?.kind === 'order' && session.value.subject === subject.value && session.value.chapter === chapter.value) return
  mode.value = 'order'
  const ids = sessionIds(pool.value, false)
  const saved = restart ? null : read(sessionKey())
  const index = saved ? ids.indexOf(saved.id) : -1
  setSession(ids.length ? {
    kind: 'order', subject: subject.value, chapter: chapter.value, ids,
    index: Math.max(0, index), records: index < 0 ? {} : compatibleRecords(saved)
  } : null)
}
// 保持每次从完整筛选范围随机（仅排除上一题），预先选出最多三题。
// 顺序仅看前四题和上一题，收藏只看相邻题；相同批次合并一次请求。
let randomPlan = null
let warmTimer = null
function clearPlan(keep) {
  clearTimeout(warmTimer)
  randomPlan = null
  for (const [key, request] of requests) {
    if (!request.speculative || key === currentBatch.value || keep?.has(key)) continue
    request.controller.abort()
    requests.delete(key)
  }
}
function skipWarm() {
  return navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)
}
function scheduleWarm() {
  clearTimeout(warmTimer)
  const current = session.value
  if (!current || skipWarm()) return clearPlan()
  if (current.kind !== 'random') {
    const {ids, index, kind} = current
    const nearby = ids.slice(Math.max(0, index - 1), index + (kind === 'order' ? 5 : 2))
    const keys = new Set(nearby.map(id => partitions.value.byId.get(id)))
    clearPlan(keys)
    const missing = [...keys].filter(key => !questionBanks.value.has(key) && !requests.has(key) && !failures.value.has(key))
    if (!question.value || !missing.length) return
    warmTimer = setTimeout(() => {
      if (skipWarm()) return
      for (const key of missing) loadBatch(key, true)
    }, 32)
    return
  }
  if (randomPlan?.pool !== pool.value || randomPlan.after !== currentId.value) {
    clearPlan()
    randomPlan = {pool:pool.value, after:currentId.value, ids:[]}
  }
  if (!question.value) return
  warmTimer = setTimeout(() => {
    if (!randomPlan || randomPlan.pool !== pool.value || randomPlan.after !== currentId.value || session.value?.kind !== 'random' || skipWarm()) return
    while (randomPlan.ids.length < 3) {
      const previous = randomPlan.ids.at(-1) ?? randomPlan.after
      const id = drawQuestionId(pool.value, previous)
      if (!id) break
      randomPlan.ids.push(id)
    }
    const keys = new Set(randomPlan.ids.map(id => partitions.value.byId.get(id)))
    for (const key of keys) if (!failures.value.has(key)) loadBatch(key, true)
  }, 60)
}
watch([pool, currentId, () => session.value?.kind, question], scheduleWarm)
function drawRandom() {
  let id
  if (randomPlan?.pool === pool.value && randomPlan.after === currentId.value && randomPlan.ids.length) {
    id = randomPlan.ids.shift()
    randomPlan.after = id
  } else {
    clearPlan()
    id = drawQuestionId(pool.value, currentId.value)
  }
  mode.value = 'random'
  setSession(id ? { kind: 'random', subject: subject.value, chapter: chapter.value, ids: [id], index: 0, records: {} } : null)
}
function startFavorites(restart = false) {
  const kind = 'favorites'
  const items = favoritePool.value
  if (!items.length || (!restart && session.value?.kind === kind)) return
  setSession({ kind, ids: sessionIds(items, false), index: 0, records: {} })
}
function restartSequence() {
  if (session.value?.kind === 'order') startOrder(true)
  else if (session.value?.kind === 'favorites') startFavorites(true)
}
function choose(a) {
  if (!question.value || submitted.value) return
  session.value.records[question.value.id] = { answer: a, submitted: false }
}
function selected(i) { return Array.isArray(draft.value) ? draft.value.includes(i) : draft.value === i }
function toggle(i) {
  if (question.value.type === 'multi') choose(selected(i) ? draft.value.filter(x => x !== i) : [...draft.value, i])
  else choose(i)
}
function submit() {
  const q = question.value
  if (!q || submitted.value || !hasAnswer(q, draft.value)) return
  const correct = resultFor(q, draft.value)
  const entry = { answer: draft.value, submitted: true, correct }
  session.value.records[q.id] = entry
}
function move(offset) {
  const next = session.value.index + offset
  if (next < 0 || next >= session.value.ids.length) return
  focusAfterMove = session.value.ids[next]
  session.value.index = next
}
watch(question, async q => {
  if (!q || q.id !== focusAfterMove) return
  await nextTick()
  if (question.value?.id !== q.id || focusAfterMove !== q.id) return
  focusAfterMove = null
  const panel = document.querySelector('.cpa-practice .question')
  panel?.focus({ preventScroll: true })
  panel?.scrollIntoView({ block: 'start' })
})
function favorite() {
  if (question.value) toggleFavorite(question.value.id)
}
const letter = i => String.fromCharCode(65 + i)
function correctText(q) {
  if (q.type === 'essay') return q.answer || '暂无参考答案'
  if (q.type === 'multi') return q.answer.map(i => letter(i) + '. ' + q.options[i]).join('\n')
  if (q.type === 'judge') return q.options[q.answer]
  if (q.type === 'fill') return [].concat(q.answer || []).join(' / ')
  return letter(q.answer) + '. ' + q.options[q.answer]
}
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// 纯文字题不下载 KaTeX；有实际可见公式时才加载，解析仍仅在交卷后读取。
const formulaPattern = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/
const needsMath = computed(() => {
  const q = question.value
  if (!q) return false
  const visibleTexts = [q.question, ...(q.options || [])]
  if (submitted.value) visibleTexts.push(correctText(q), q.explanation)
  return visibleTexts.some(value => formulaPattern.test(String(value)))
})
const renderer = shallowRef(null)
const mathStatus = ref('idle')
let mathRequest
function loadMath() {
  if (renderer.value || mathRequest) return
  mathStatus.value = 'loading'
  mathRequest = import('./cpa-math.js').then(({ renderCpaMath }) => {
    renderer.value = renderCpaMath
    mathStatus.value = 'ready'
  }).catch(() => {
    mathStatus.value = 'failed'
  }).finally(() => { mathRequest = null })
}
watch(needsMath, value => { if (value) loadMath() }, {immediate:true})
function mathText(value) {
  // 等待期间保留完整原文；只有公式引擎可用时才插入受限的 KaTeX HTML。
  return formulaPattern.test(String(value)) && renderer.value ? renderer.value(value) : escape(value)
}
// 输入答案与收藏只更新控件，题目变化时才重新渲染公式。
const stem = computed(() => mathText(question.value.question))
const options = computed(() => question.value.options.map(mathText))
const answer = computed(() => mathText(correctText(question.value)))
const explanation = computed(() => mathText(question.value.explanation))
</script>

<template>
  <div class="cpa-practice">
    <div v-if="loading" class="muted" role="status"><LoadingIndicator label="正在加载 CPA 题库…" /></div>
    <div v-else-if="error" class="panel" role="alert">{{ error }} <button @click="load">重试</button></div>
    <template v-else>
      <div v-if="storageWarning || unavailable" class="warning" role="status">本地收藏或练习进度保存异常。</div>
      <div class="summary muted">
        <span>当前 {{ pool.length }} 题</span>
        <button class="saved-filter" title="仅保存在此浏览器" :class="{ chosen: session?.kind === 'favorites' }" :aria-pressed="session?.kind === 'favorites'" :disabled="!favoritePool.length" @click="startFavorites()">收藏 ({{ favoritePool.length }})</button>
      </div>
      <div class="panel controls">
        <div class="filters">
          <label class="filter subject-filter" for="cpa-subject">
            <span>科目</span>
            <select id="cpa-subject" v-model="subject" @change="selectSubject">
              <option value="all">全部</option>
              <option v-for="s in subjects" :key="s.questionKey" :value="s.questionKey">{{ subjectName(s.questionKey) }}</option>
            </select>
          </label>
          <label v-if="subject !== 'all'" class="filter chapter-filter" for="cpa-chapter">
            <span>章节</span>
            <select id="cpa-chapter" v-model="chapter" @change="selectChapter">
              <option value="all">全部章节</option>
              <option v-for="[key, count] in chapters" :key="key" :value="key">{{ chapterName(key) }}（{{ count }} 题）</option>
            </select>
          </label>
          <div class="mode" role="group" aria-label="刷题方式">
            <button :class="{ chosen: session?.kind === 'order' }" :aria-pressed="session?.kind === 'order'" :disabled="!pool.length" @click="startOrder()">顺序刷题</button>
            <button :class="{ chosen: session?.kind === 'random' }" :aria-pressed="session?.kind === 'random'" :disabled="!pool.length" @click="drawRandom">随机一题</button>
          </div>
        </div>
      </div>
      <div v-if="questionFailed" class="panel" role="alert">当前科目题库加载失败，请检查网络后重试。 <button @click="loadBatch()">重试</button></div>
      <div v-else-if="questionLoading" class="panel muted" role="status"><LoadingIndicator label="正在加载当前科目题库…" /></div>
      <template v-else-if="question">
        <div class="panel question" tabindex="-1" :key="question.id" @keydown.left.self.prevent="move(-1)" @keydown.right.self.prevent="move(1)">
          <div class="meta">
            <span>{{ session.kind === 'random' ? '随机题' : '第 ' + (session.index + 1) + ' / ' + session.ids.length + ' 题' }} · {{ typeNames[question.type] || question.type }}</span>
            <button class="favorite" :title="favorites.includes(question.id) ? '取消收藏本题' : '收藏本题'" :class="{ chosen: favorites.includes(question.id) }" :aria-pressed="favorites.includes(question.id)" :aria-label="favorites.includes(question.id) ? '取消收藏本题' : '收藏本题'" :disabled="!favoriteReady" @click="favorite">{{ favorites.includes(question.id) ? '★' : '☆' }}</button>
          </div>
          <div class="muted">{{ subjectName(question.note) }} · {{ question.topic }}</div>
          <CpaSource :question="question" />
          <div class="stem" v-html="stem"></div>
          <div v-if="needsMath && mathStatus === 'loading'" class="muted" role="status">公式加载中…</div>
          <div v-else-if="needsMath && mathStatus === 'failed'" class="muted" role="alert">公式渲染失败，已保留原文。<button @click="loadMath">重试公式</button></div>
          <div v-if="question.type === 'essay' || question.type === 'fill'">
            <textarea :value="draft" :disabled="submitted" :placeholder="question.type === 'essay' ? '写下你的解题思路（提交后自行对照参考答案）' : '输入答案'" @input="choose($event.target.value)" />
          </div>
          <div v-else class="options" role="group" aria-label="选项">
            <label v-for="(option, i) in options" :key="i" :class="{ selected: selected(i), right: submitted && (question.type === 'multi' ? question.answer.includes(i) : question.answer === i), wrong: submitted && selected(i) && !(question.type === 'multi' ? question.answer.includes(i) : question.answer === i) }">
              <input :type="question.type === 'multi' ? 'checkbox' : 'radio'" :name="'cpa-' + question.id" :checked="selected(i)" :disabled="submitted" @change="toggle(i)" />
              <span>{{ letter(i) }}.</span><span class="option-text" v-html="option"></span>
            </label>
          </div>
          <button v-if="!submitted" class="primary submit-answer" :disabled="!hasAnswer(question, draft)" @click="submit">提交答案</button>
          <template v-else>
            <div class="result" :class="{ bad: feedbackCorrect === false, good: feedbackCorrect === true }" role="status">
              <strong>{{ feedbackCorrect === null ? '已提交 · 请自行核对' : feedbackCorrect ? '回答正确' : '回答错误' }}</strong>
              <span v-if="question.type !== 'essay'">正确答案：<span v-html="answer"></span></span>
            </div>
            <div class="explanation">
              <template v-if="question.type === 'essay'">
                <strong class="feedback-heading">参考答案</strong>
                <div class="answer" v-html="answer"></div>
              </template>
              <strong class="feedback-heading">解析</strong>
              <div v-html="explanation"></div>
              <QuestionNote :question="question" />
              <CpaSource :question="question" details />
            </div>
          </template>
          <div v-if="session.kind !== 'random'" class="navigation">
            <button :disabled="session.index === 0" @click="move(-1)">上一题</button>
            <button v-if="session.index < session.ids.length - 1" @click="move(1)">下一题</button>
            <button v-else :disabled="session.kind !== 'order' && !favoritePool.length" @click="restartSequence">{{ session.kind !== 'order' && !favoritePool.length ? '本轮完成' : '重新刷题' }}</button>
          </div>
        </div>
      </template>
      <div v-else class="panel muted">当前选题范围暂无题目，请更换科目或章节。</div>
    </template>
  </div>
</template>

<style scoped>
.question {scroll-margin-top:calc(var(--vp-nav-height) + 48px)}
.cpa-practice { margin-top: 4px; width: 100%; max-width: 1040px; color: var(--vp-c-text-1); }
.summary,.muted { color: var(--vp-c-text-2); font-size: 13px; }
.summary { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px; }
.summary .saved-filter { padding: 4px 8px; min-height:36px; }
.panel { padding: 14px 0; margin-bottom: 12px; }
.controls { padding: 0 0 12px; border-bottom: 1px solid var(--vp-c-divider); }
.question { padding: 0; }
.filters { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.filter { display: flex; align-items: center; gap: 7px; min-width: 0; color: var(--vp-c-text-2); font-size: 13px; }
.filter > span { flex-shrink: 0; }
.subject-filter { flex: 1 1 155px; max-width: 255px; }
.chapter-filter { flex: 2 1 225px; max-width: 420px; }
.mode,.meta,.navigation { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.mode { flex-shrink: 0; }
.meta,.navigation { justify-content: space-between; }
.meta { font-size: 14px; font-weight: 550; }
button,select,textarea { border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); border-radius: var(--kb-radius-md); padding: 7px 11px; font-size: 13px; line-height: 1.5; }
button { cursor: pointer; min-height: 34px; white-space: nowrap; }
button:not(:disabled):hover,button.chosen { border-color: var(--vp-c-brand-1); }
button.chosen { background: var(--vp-c-brand-soft); font-weight: 600; }
button.primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: var(--vp-c-on-brand); }
button:disabled { opacity: .5; cursor: not-allowed; }
select { width: 100%; min-width: 0; appearance: auto; min-height: 34px; padding: 6px 8px; }
.favorite, .favorite.chosen { background: transparent; border: 0; font-size: 23px; min-height: 40px; width: 40px; padding: 0; color: var(--vp-c-text-2); }
.favorite.chosen { color: var(--kb-ink); }
.favorite:hover { background: var(--vp-c-bg-soft); }
.submit-answer { margin-top: 12px; min-width: 112px; }
.navigation { border-top: 1px solid var(--vp-c-divider); margin-top: 16px; padding-top: 12px; gap: 8px; }
.stem,.explanation,.option-text { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; }
.stem { font-weight: 500; font-size: 17px; line-height: 1.75; margin: 14px 0; }
.options { display: grid; gap: 7px; }
.options label { padding: 10px 12px; display: flex; align-items: flex-start; gap: 9px; cursor: pointer; border: 1px solid var(--vp-c-divider); border-radius: var(--kb-radius-md); background: var(--vp-c-bg); font-size: 15px; line-height: 1.65; }
.options input { margin-top: 5px; accent-color: var(--vp-c-brand-1); flex-shrink: 0; appearance: auto; }
.options label.selected { border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.options label.right { border-color: var(--vp-c-green-1); }
.options label.wrong { border-color: var(--vp-c-red-1); }
textarea { resize: vertical; width: 100%; min-height: 110px; font-size: 14px; }
.result { white-space: pre-wrap; overflow-wrap: anywhere; margin-top: 16px; padding: 8px 0; border-radius: var(--kb-radius-md); background: var(--vp-c-bg); display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 14px; }
.result.good strong { color: var(--vp-c-green-1); }
.result.bad strong,.warning { color: var(--vp-c-red-1); }
.warning { margin-bottom: 10px; font-size: 13px; }
.feedback-heading { display: block; margin-bottom: 5px; }
.explanation { margin-top: 10px; border-top: 1px solid var(--vp-c-divider); padding-top: 10px; line-height: 1.8; font-size: 15px; color: var(--vp-c-text-1); }
.explanation a { display: inline-block; margin-top: 10px; margin-right: 12px; }
.answer { padding-bottom: 12px; }
@media(max-width:600px) {
  .cpa-practice { margin-top: 4px; }

  .controls { padding: 2px 0 12px; }
  .filters { gap: 7px; }
  .subject-filter,.chapter-filter { max-width: none; flex: 1 1 100%; }
  .filter > span { width: 28px; }
  .mode { width: 100%; }
  .mode button { flex: 1; }
  .stem { font-size: 16px; }
  .options label { font-size: 14px; }
  .navigation button { padding: 7px 9px; }
}
</style>
