<script setup>
import { useProgress } from './studyProgress.js'
import { readData, useDataLoad } from './useDataLoad.js'
import { useCpaFavorites } from './cpaFavorites.js'
import QuestionNote from './QuestionNote.vue'
import CpaSource from './CpaSource.vue'
import { computed, watch, nextTick, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useData } from 'vitepress'
import katex from 'katex'
import { chapterOf, sessionIds, drawQuestionId, hasAnswer, resultFor, CPA_RECORD_REVISION, compatibleRecords } from './cpa-practice.js'

const { read, save, unavailable } = useProgress('cpa-v1')
const { frontmatter } = useData()
const subjects = ref([])
// 索引包含全库 ID、科目和章节；题干只加载当前题所属科目。
const index = shallowRef([])
const questionBanks = shallowRef(new Map())
const requests = new Map()
const failures = shallowRef(new Set())
const subject = ref('all')
const chapter = ref('all')
const mode = ref('order')
const session = ref(null)
const { favorites, status: favoriteStatus, issueText: favoriteIssueText, account: favoriteAccount, storageWarning, legacyCount, pendingCount, canImport,
  beginFavorites, toggleFavorite, retryFavorites, importLegacy } = useCpaFavorites()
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
const currentSubject = computed(() => byId.value.get(currentId.value)?.note)
const question = computed(() => questionBanks.value.get(currentSubject.value)?.get(currentId.value))
const questionFailed = computed(() => failures.value.has(currentSubject.value))
const questionLoading = computed(() => currentSubject.value && !question.value && !questionFailed.value)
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
})
const loading = computed(() => !indexReady.value && !indexFailed.value)
const error = computed(() => indexFailed.value ? '题库加载失败，请检查网络后重试。' : '')


// 每科的请求只发一次；加载完成只写入对应科目缓存，不覆盖正在切换的题目。
async function loadSubject(key = currentSubject.value) {
  if (!key || questionBanks.value.has(key) || requests.has(key)) return
  const nextFailures = new Set(failures.value)
  nextFailures.delete(key)
  failures.value = nextFailures
  const controller = new AbortController()
  const request = { controller }
  requests.set(key, request)
  try {
    const rows = await readData('questions-cpa-' + key, {signal:controller.signal})
    // 请求身份随重试变化，旧响应只能写自己的科目，不能覆盖新代次。
    if (requests.get(key) !== request || controller.signal.aborted) return
    const indexed = index.value.filter(q => q.note === key)
    const loaded = new Map(rows.map(q => [q.id, q]))
    if (rows.length !== indexed.length || loaded.size !== indexed.length ||
        indexed.some(q => !loaded.has(q.id) || loaded.get(q.id).note !== key || chapterOf(loaded.get(q.id)) !== q.chapter)) {
      throw new Error('CPA subject bank does not match index')
    }
    questionBanks.value = new Map(questionBanks.value).set(key, loaded)
  } catch {
    if (requests.get(key) === request && !controller.signal.aborted)
      failures.value = new Set(failures.value).add(key)
  } finally {
    if (requests.get(key) === request) requests.delete(key)
  }
}
watch(currentSubject, key => loadSubject(key))
onBeforeUnmount(() => {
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
watch(() => [session.value?.index, session.value?.records], () => {
  const current = session.value
  if (!current || current.kind === 'favorites') return
  save('filters' + location.search, { subject: subject.value, chapter: chapter.value, mode: mode.value })
  if (current.index || Object.keys(current.records).length) save('recent', {name:'CPA 刷题', title:(subject.value === 'all' ? '综合' : subjectName(subject.value)) + ' · 第 ' + (current.index + 1) + ' 题', time:Date.now(), search:location.search})
  save(sessionKey(), { id: current.ids[current.index], records: current.records, revision: CPA_RECORD_REVISION })
}, { deep: true })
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
function drawRandom() {
  const id = drawQuestionId(pool.value, currentId.value)
  mode.value = 'random'
  setSession(id ? { kind: 'random', subject: subject.value, chapter: chapter.value, ids: [id], index: 0, records: {} } : null)
}
function startFavorites(restart = false) {
  const kind = 'favorites'
  const items = favoritePool.value
  if (!items.length || (!restart && session.value?.kind === kind)) return
  setSession({ kind, ids: sessionIds(items, false), index: 0, records: {} })
}
// 收藏练习是当前账号的快照。登录失效或切换账号时必须退出旧收藏序列。
watch([favoriteAccount, favoriteStatus], ([account, status], [previous]) => {
  if (session.value?.kind === 'favorites' && (account !== previous || ['checking', 'expired', 'changed'].includes(status))) {
    showFiltered()
  }
})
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
function reloginFavorite() { location.reload() }
const letter = i => String.fromCharCode(65 + i)
function correctText(q) {
  if (q.type === 'essay') return q.answer || '暂无参考答案'
  if (q.type === 'multi') return q.answer.map(i => letter(i) + '. ' + q.options[i]).join('\n')
  if (q.type === 'judge') return q.options[q.answer]
  if (q.type === 'fill') return [].concat(q.answer || []).join(' / ')
  return letter(q.answer) + '. ' + q.options[q.answer]
}
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// 用户题库是纯文本 + LaTeX。仅允许 KaTeX 生成的 HTML，其余内容一律转义。
function mathText(value) {
  const s = String(value)
  if (!s.includes('$')) return escape(s)
  const re = /(\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$)/g
  let result = '', last = 0
  for (const m of s.matchAll(re)) {
    result += escape(s.slice(last, m.index))
    result += katex.renderToString(m[2] ?? m[3], { displayMode: m[2] !== undefined, throwOnError: false, trust: false, strict: false })
    last = m.index + m[0].length
  }
  return result + escape(s.slice(last))
}
// 输入答案与收藏只更新控件，题目变化时才重新渲染公式。
const stem = computed(() => mathText(question.value.question))
const options = computed(() => question.value.options.map(mathText))
const answer = computed(() => mathText(correctText(question.value)))
const explanation = computed(() => mathText(question.value.explanation))
</script>

<template>
  <div class="cpa-practice">
    <div v-if="loading" class="muted">正在加载 CPA 题库…</div>
    <div v-else-if="error" class="panel" role="alert">{{ error }} <button @click="load">重试</button></div>
    <template v-else>
      <div v-if="storageWarning || unavailable" class="warning" role="status">本地收藏或练习进度保存异常。</div>
      <div class="summary muted">
        <span>当前 {{ pool.length }} 题</span>
        <button class="saved-filter" :class="{ chosen: session?.kind === 'favorites' }" :aria-pressed="session?.kind === 'favorites'" :disabled="!favoritePool.length" @click="startFavorites()">收藏 ({{ favoritePool.length }})</button>
      </div>
      <div v-if="favoriteStatus !== 'synced' || pendingCount || canImport" class="favorite-sync muted" role="status">
        <span v-if="favoriteStatus === 'checking'">正在连接收藏同步…</span>
        <span v-else-if="favoriteStatus === 'expired'">登录已过期，云端收藏已隐藏。</span>
        <span v-else-if="favoriteStatus === 'changed'">账号已切换，请重新连接。</span>
        <span v-else-if="favoriteStatus === 'local'">收藏同步失败。{{ favoriteIssueText }} 当前收藏仅保存在此浏览器，不会自动上传。</span>
        <span v-else-if="favoriteStatus === 'error'">收藏同步失败，未发送的修改将保留。{{ favoriteIssueText }}</span>
        <span v-else-if="pendingCount">正在同步 {{ pendingCount }} 项收藏…</span>
        <button v-if="favoriteStatus === 'expired'" type="button" @click="reloginFavorite">重新登录</button>
        <button v-else-if="['local','changed','error'].includes(favoriteStatus)" type="button" @click="retryFavorites">重试收藏同步</button>
        <button v-if="canImport" type="button" @click="importLegacy">导入本机旧收藏（{{ legacyCount }}）</button>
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
      <div v-if="questionFailed" class="panel" role="alert">当前科目题库加载失败，请检查网络后重试。 <button @click="loadSubject()">重试</button></div>
      <div v-else-if="questionLoading" class="panel muted" role="status">正在加载当前科目题库…</div>
      <template v-else-if="question">
        <div class="panel question" tabindex="-1" :key="question.id" @keydown.left.self.prevent="move(-1)" @keydown.right.self.prevent="move(1)">
          <div class="meta">
            <span>{{ session.kind === 'random' ? '随机题' : '第 ' + (session.index + 1) + ' / ' + session.ids.length + ' 题' }} · {{ typeNames[question.type] || question.type }}</span>
            <button class="favorite" :title="favorites.includes(question.id) ? '取消收藏本题' : '收藏本题'" :class="{ chosen: favorites.includes(question.id) }" :aria-pressed="favorites.includes(question.id)" :aria-label="favorites.includes(question.id) ? '取消收藏本题' : '收藏本题'" :disabled="['checking','expired','changed'].includes(favoriteStatus)" @click="favorite">{{ favorites.includes(question.id) ? '★' : '☆' }}</button>
          </div>
          <div class="muted">{{ subjectName(question.note) }} · {{ question.topic }}</div>
          <CpaSource :question="question" />
          <div class="stem" v-html="stem"></div>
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
.favorite-sync { display:flex; align-items:center; gap:6px 10px; flex-wrap:wrap; margin-bottom:8px; }
.favorite-sync button { font-size: 13px; text-decoration:underline; }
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
.explanation { margin-top: 10px; border-top: 1px solid var(--vp-c-divider); padding-top: 10px; line-height: 1.8; font-size: 14px; }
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
