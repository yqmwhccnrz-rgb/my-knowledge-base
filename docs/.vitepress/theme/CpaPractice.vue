<script setup>
import { computed, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import katex from 'katex'
import { listMistakes, recordMistake, markMastered } from './useMistakes.js'
import { chapterOf, cpaBank, poolFor, sessionIds, drawQuestionId, sessionScope, restoreOrderedSession, hasAnswer, resultFor, restoreSession } from './cpa-practice.js'

const KEY = 'kb_cpa_practice_v1'
const { frontmatter } = useData()
const subjects = ref([])
const bank = ref([])
const loading = ref(true)
const error = ref('')
const storageWarning = ref(false)
const subject = ref('all')
const chapter = ref('all')
const mode = ref('order')
const session = ref(null)
const orderedSessions = ref({})
const explanation = ref(false)
const favorites = ref([])
const history = ref({})
const mistakes = ref([])
const typeNames = { choice: '单选题', multi: '多选题', judge: '判断题', essay: '主观题', fill: '填空题' }
const byId = computed(() => new Map(bank.value.map(q => [q.id, q])))
const chapters = computed(() => {
  const items = new Map()
  for (const q of poolFor(bank.value, subject.value, 'all')) {
    const key = chapterOf(q)
    items.set(key, (items.get(key) || 0) + 1)
  }
  return [...items].sort(([a], [b]) => a === 'other' ? 1 : b === 'other' ? -1 : Number(a) - Number(b))
})
const pool = computed(() => poolFor(bank.value, subject.value, chapter.value))
// 补充题仍属于原科目和章节；单独入口便于已有旧题进度的用户练习最新批次。
const latestBatch = computed(() => bank.value.map(q => q.source?.batch).filter(Boolean).sort().at(-1))
const latestPool = computed(() => pool.value.filter(q => latestBatch.value && q.source?.batch === latestBatch.value))
const question = computed(() => byId.value.get(session.value?.ids[session.value.index]))
const record = computed(() => question.value && session.value?.records[question.value.id])
const draft = computed(() => record.value?.answer ?? (question.value?.type === 'multi' ? [] : question.value?.type === 'essay' ? '' : null))
const submitted = computed(() => record.value?.submitted === true)
const completed = computed(() => Object.values(session.value?.records || {}).filter(r => r.submitted).length)
const stats = computed(() => {
  const results = Object.entries(history.value).filter(([id, r]) => byId.value.has(id) && typeof r.correct === 'boolean')
  const correct = results.filter(([, r]) => r.correct).length
  return { total: results.length, correct, accuracy: results.length ? Math.round(correct / results.length * 100) : 0 }
})
const favoritePool = computed(() => bank.value.filter(q => favorites.value.includes(q.id)))
const mistakePool = computed(() => bank.value.filter(q => mistakes.value.includes(q.id)))
function subjectInfo(key) { return subjects.value.find(s => s.questionKey === key) }
function subjectName(key) { return subjectInfo(key)?.name.replace('笔记（CPA）', '') || key }
function chapterName(key) {
  if (key === 'other') return '综合 / 其他'
  const name = frontmatter.value.cpaChapters?.[subject.value]?.[key] || ''
  return '第 ' + key + ' 章' + (name ? ' ' + name : '')
}
function refreshMistakes() { mistakes.value = listMistakes().map(m => m.id) }
function scopeKey(s, c) { return s + ':' + c }
function rememberOrder() {
  if (session.value?.kind === 'order') {
    const { subject: s, chapter: c } = session.value
    orderedSessions.value[scopeKey(s, c)] = session.value
  }
}
function save() {
  rememberOrder()
  try {
    localStorage.setItem(KEY, JSON.stringify({ subject: subject.value, chapter: chapter.value, mode: mode.value, session: session.value, orderedSessions: orderedSessions.value, favorites: favorites.value, history: history.value }))
  } catch { storageWarning.value = true }
}
async function load() {
  loading.value = true; error.value = ''
  try {
    const [all, registry] = await Promise.all(['questions', 'subjects'].map(async name => {
      const r = await fetch(withBase('/data/' + name + '.json'))
      if (!r.ok) throw new Error('加载失败')
      return r.json()
    }))
    subjects.value = registry.filter(s => s.enabled && s.group === 'cpa' && s.questionKey).sort((a,b) => a.sort-b.sort)
    bank.value = cpaBank(all, registry)
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
      subject.value = subjects.value.some(s => s.questionKey === saved.subject) ? saved.subject : 'all'
      chapter.value = subject.value !== 'all' && chapters.value.some(([key]) => key === saved.chapter) ? saved.chapter : 'all'
      mode.value = saved.mode === 'random' ? 'random' : 'order'
      const savedOrder = saved.orderedSessions
      orderedSessions.value = savedOrder && typeof savedOrder === 'object' && !Array.isArray(savedOrder) ? savedOrder : {}
      session.value = restoreSession(saved.session, bank.value)
      // 兼容之前的整组顺序练习：保留原游标、草稿与已答题，不用当前下拉框覆盖旧进度。
      if (session.value?.kind === 'order') {
        Object.assign(session.value, sessionScope(session.value, bank.value))
        rememberOrder()
      }
      favorites.value = Array.isArray(saved.favorites) ? saved.favorites.filter(id => byId.value.has(id)) : []
      history.value = saved.history && typeof saved.history === 'object' ? saved.history : {}
    } catch { storageWarning.value = true }
    refreshMistakes()
    // 进入页面直接显示一题；旧随机整组会迁移成当前这一个题，历史正确率、收藏和错题仍保留。
    if (session.value?.kind === 'random' && mode.value === 'random' && pool.value.some(q => q.id === question.value?.id)) {
      const id = question.value.id
      const entry = session.value.records[id]
      session.value = { kind: 'random', subject: subject.value, chapter: chapter.value, ids: [id], index: 0, records: entry ? { [id]: entry } : {} }
      save()
    } else if (['latest', 'mistakes', 'favorites'].includes(session.value?.kind)) {
      save()
    } else {
      showFiltered()
    }
  } catch { error.value = '题库加载失败，请检查网络后重试。' }
  finally { loading.value = false }
}
onMounted(load)

function showFiltered() {
  if (mode.value === 'random') drawRandom()
  else startOrder()
}
function selectSubject() { chapter.value = 'all'; showFiltered() }
function selectChapter() { showFiltered() }
function setSession(next) {
  rememberOrder()
  session.value = next
  explanation.value = false
  save()
}
function startOrder(restart = false) {
  rememberOrder()
  mode.value = 'order'
  const key = scopeKey(subject.value, chapter.value)
  // 再次按顺序刷题恢复对应科目/章节，不会被随机抽题清掉原有练习。
  const next = restoreOrderedSession(restart ? null : orderedSessions.value[key], pool.value, subject.value, chapter.value)
  setSession(next)
}
function drawRandom() {
  const id = drawQuestionId(pool.value, question.value?.id)
  mode.value = 'random'
  setSession(id ? { kind: 'random', subject: subject.value, chapter: chapter.value, ids: [id], index: 0, records: {} } : null)
}
function specialPool(kind) {
  return kind === 'mistakes' ? mistakePool.value : kind === 'favorites' ? favoritePool.value : latestPool.value
}
function startSpecial(kind, restart = false) {
  const items = specialPool(kind)
  if (!items.length || (!restart && session.value?.kind === kind)) return
  setSession({ kind, ids: sessionIds(items, false), index: 0, records: {} })
}
function restartSequence() {
  if (session.value?.kind === 'order') startOrder(true)
  else if (session.value) startSpecial(session.value.kind, true)
}
function choose(a) {
  if (!question.value || submitted.value) return
  session.value.records[question.value.id] = { answer: a, submitted: false }
  save()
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
  history.value[q.id] = { correct }
  if (correct === false && !recordMistake(q, entry.answer)) storageWarning.value = true
  if (correct === true && session.value.kind === 'mistakes' && mistakes.value.includes(q.id) && !markMastered(q.id)) storageWarning.value = true
  refreshMistakes(); save()
}
function move(offset) {
  const next = session.value.index + offset
  if (next < 0 || next >= session.value.ids.length) return
  session.value.index = next; explanation.value = false; save()
}
function nextUnanswered() {
  const next = session.value.ids.findIndex(id => !session.value.records[id]?.submitted)
  if (next !== -1) { session.value.index = next; explanation.value = false; save() }
  else restartSequence()
}
function favorite() {
  const id = question.value.id
  favorites.value = favorites.value.includes(id) ? favorites.value.filter(x => x !== id) : [...favorites.value, id]
  save()
}
const letter = i => String.fromCharCode(65 + i)
function correctText(q) {
  if (q.type === 'essay') return q.answer || '暂无参考答案'
  if (q.type === 'multi') return q.answer.map(letter).join('、')
  if (q.type === 'judge') return q.options[q.answer]
  if (q.type === 'fill') return [].concat(q.answer || []).join(' / ')
  return letter(q.answer)
}
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// 用户题库是纯文本 + LaTeX。仅允许 KaTeX 生成的 HTML，其余内容一律转义。
function mathText(value) {
  const s = String(value ?? '')
  const re = /(\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$)/g
  let result = '', last = 0
  for (const m of s.matchAll(re)) {
    result += escape(s.slice(last, m.index))
    result += katex.renderToString(m[2] ?? m[3], { displayMode: m[2] !== undefined, throwOnError: false, trust: false, strict: false })
    last = m.index + m[0].length
  }
  return result + escape(s.slice(last))
}
</script>

<template>
  <div class="cpa-practice">
    <div v-if="loading" class="muted">正在加载 CPA 题库…</div>
    <div v-else-if="error" class="panel" role="alert">{{ error }} <button @click="load">重试</button></div>
    <template v-else>
      <div v-if="storageWarning" class="warning" role="status">浏览器本地存储不可用或记录受损，部分进度可能无法保留。</div>
      <div class="summary muted">{{ bank.length }} 道题 · 已答客观题 {{ stats.total }} 道 <span v-if="stats.total">· 正确率 {{ stats.accuracy }}%</span></div>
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
        <div class="quick">
          <button v-if="latestBatch" :class="{ chosen: session?.kind === 'latest' }" :aria-pressed="session?.kind === 'latest'" :disabled="!latestPool.length" @click="startSpecial('latest')">最新补充题（{{ latestPool.length }}）</button>
          <button :class="{ chosen: session?.kind === 'mistakes' }" :aria-pressed="session?.kind === 'mistakes'" :disabled="!mistakePool.length" @click="startSpecial('mistakes')">错题重做（{{ mistakePool.length }}）</button>
          <button :class="{ chosen: session?.kind === 'favorites' }" :aria-pressed="session?.kind === 'favorites'" :disabled="!favoritePool.length" @click="startSpecial('favorites')">收藏题目（{{ favoritePool.length }}）</button>
          <span class="muted range-count">当前范围 {{ pool.length }} 题</span>
        </div>
      </div>
      <template v-if="question">
        <div class="panel question" :key="question.id">
          <div class="meta">
            <span>{{ session.kind === 'random' ? '随机题' : '第 ' + (session.index + 1) + ' / ' + session.ids.length + ' 题' }} · {{ typeNames[question.type] || question.type }}</span>
            <button class="favorite" :class="{ chosen: favorites.includes(question.id) }" :aria-pressed="favorites.includes(question.id)" :aria-label="favorites.includes(question.id) ? '取消收藏本题' : '收藏本题'" @click="favorite">{{ favorites.includes(question.id) ? '★ 已收藏' : '☆ 收藏' }}</button>
          </div>
          <div class="muted">{{ subjectName(question.note) }} · {{ question.topic }}<span v-if="question.source?.label"> · {{ question.source.label }}</span></div>
          <div class="stem" v-html="mathText(question.question)"></div>
          <div v-if="question.type === 'essay' || question.type === 'fill'">
            <textarea :value="draft" :disabled="submitted" :placeholder="question.type === 'essay' ? '写下你的解题思路（提交后自行对照参考答案）' : '输入答案'" @input="choose($event.target.value)" />
          </div>
          <div v-else class="options" role="group" aria-label="选项">
            <label v-for="(option, i) in question.options" :key="i" :class="{ selected: selected(i), right: submitted && (question.type === 'multi' ? question.answer.includes(i) : question.answer === i), wrong: submitted && selected(i) && !(question.type === 'multi' ? question.answer.includes(i) : question.answer === i) }">
              <input :type="question.type === 'multi' ? 'checkbox' : 'radio'" :name="'cpa-' + question.id" :checked="selected(i)" :disabled="submitted" @change="toggle(i)" />
              <span>{{ letter(i) }}.</span><span class="option-text" v-html="mathText(option)"></span>
            </label>
          </div>
          <button v-if="!submitted" class="primary submit-answer" :disabled="!hasAnswer(question, draft)" @click="submit">提交答案</button>
          <template v-else>
            <div class="result" :class="{ bad: record.correct === false, good: record.correct === true }" role="status">
              <strong>{{ record.correct === null ? '已提交 · 请自行核对' : record.correct ? '回答正确' : '回答错误' }}</strong>
              <span v-if="record.correct !== null">正确答案：<span v-html="mathText(correctText(question))"></span></span>
            </div>
            <button class="explain" :aria-expanded="explanation" @click="explanation = !explanation">{{ explanation ? '收起解析' : question.type === 'essay' ? '查看参考答案与解析' : '查看解析' }}</button>
            <div v-if="explanation" class="explanation">
              <div v-if="question.type === 'essay'" class="answer" v-html="mathText(correctText(question))"></div>
              <div v-html="mathText(question.explanation || '暂无解析')"></div>
              <a v-if="subjectInfo(question.note)?.notePath" :href="withBase(subjectInfo(question.note).notePath)">查看原笔记 →</a>
              <a v-if="question.source?.referenceUrl" :href="question.source.referenceUrl" target="_blank" rel="noopener noreferrer">查看参考资料 →</a>
              <a v-if="question.source?.authorityUrl" :href="question.source.authorityUrl" target="_blank" rel="noopener noreferrer">查看官方依据 →</a>
            </div>
          </template>
          <div v-if="session.kind !== 'random'" class="navigation">
            <button :disabled="session.index === 0" @click="move(-1)">上一题</button>
            <div class="nav-progress">
              <span class="muted">已完成 {{ completed }} / {{ session.ids.length }} 题</span>
              <div class="progress" role="progressbar" :aria-valuenow="completed" :aria-valuemax="session.ids.length" aria-valuemin="0" aria-label="已答进度"><div :style="{ width: (completed/session.ids.length*100) + '%' }"></div></div>
            </div>
            <button v-if="session.index < session.ids.length - 1" @click="move(1)">下一题</button>
            <button v-else-if="completed < session.ids.length" @click="nextUnanswered">继续未答题</button>
            <button v-else :disabled="session.kind !== 'order' && !specialPool(session.kind).length" @click="restartSequence">{{ session.kind !== 'order' && !specialPool(session.kind).length ? '本轮完成' : '重新刷题' }}</button>
          </div>
        </div>
      </template>
      <div v-else class="panel muted">当前选题范围暂无题目，请更换科目或章节。</div>
      <div class="muted storage-note">进度与收藏保存在当前浏览器；错题与站内错题本共用。</div>
    </template>
  </div>
</template>

<style scoped>
.cpa-practice { margin-top: 12px; width: 100%; max-width: 1040px; color: var(--vp-c-text-1); }
.summary,.muted { color: var(--vp-c-text-2); font-size: 13px; }
.summary { margin-bottom: 10px; }
.panel { padding: 18px; border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg-soft); border-radius: var(--kb-radius-lg); margin-bottom: 12px; box-shadow: var(--kb-shadow-sm); }
.controls { padding: 10px 14px; }
.question { padding: 22px 24px; }
.filters { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; }
.filter { display: flex; align-items: center; gap: 7px; min-width: 0; color: var(--vp-c-text-2); font-size: 13px; }
.filter > span { flex-shrink: 0; }
.subject-filter { flex: 1 1 155px; max-width: 255px; }
.chapter-filter { flex: 2 1 225px; max-width: 420px; }
.mode,.quick,.meta,.navigation { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.mode { flex-shrink: 0; }
.quick { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--vp-c-divider); }
.range-count { margin-left: auto; white-space: nowrap; }
.meta,.navigation { justify-content: space-between; }
.meta { font-size: 13px; margin-bottom: 6px; }
button,select,textarea { border: 1px solid var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); border-radius: var(--kb-radius-md); padding: 7px 11px; font-size: 13px; line-height: 1.5; }
button { cursor: pointer; min-height: 34px; white-space: nowrap; }
button:not(:disabled):hover,button.chosen { border-color: var(--vp-c-brand-1); }
button.chosen { background: var(--vp-c-brand-soft); font-weight: 600; }
button.primary { background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: var(--vp-c-on-brand); }
button:disabled { opacity: .5; cursor: not-allowed; }
select { width: 100%; min-width: 0; appearance: auto; min-height: 34px; padding: 6px 8px; }
.quick button { min-height: 30px; padding: 4px 9px; font-size: 12px; }
.favorite { min-height: 30px; padding: 4px 9px; }
.submit-answer { margin-top: 12px; min-width: 112px; }
.navigation { border-top: 1px solid var(--vp-c-divider); margin-top: 16px; padding-top: 12px; gap: 8px; }
.nav-progress { flex: 1; min-width: 100px; max-width: 210px; text-align: center; }
.progress { height: 3px; border-radius: 4px; background: var(--vp-c-divider); margin: 4px 0 0; overflow: hidden; }
.progress > div { height: 100%; background: var(--vp-c-brand-1); }
.stem,.explanation,.option-text { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; }
.stem { font-weight: 500; font-size: 17px; line-height: 1.75; margin: 14px 0; }
.options { display: grid; gap: 7px; }
.options label { padding: 10px 12px; display: flex; align-items: flex-start; gap: 9px; cursor: pointer; border: 1px solid var(--vp-c-divider); border-radius: var(--kb-radius-md); background: var(--vp-c-bg); font-size: 15px; line-height: 1.65; }
.options input { margin-top: 5px; accent-color: var(--vp-c-brand-1); flex-shrink: 0; appearance: auto; }
.options label.selected { border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.options label.right { border-color: var(--vp-c-green-1); }
.options label.wrong { border-color: var(--vp-c-red-1); }
textarea { resize: vertical; width: 100%; min-height: 110px; font-size: 14px; }
.result { margin-top: 12px; padding: 10px 12px; border-radius: var(--kb-radius-md); background: var(--vp-c-bg); display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 14px; }
.result.good strong { color: var(--vp-c-green-1); }
.result.bad strong,.warning { color: var(--vp-c-red-1); }
.warning { margin-bottom: 10px; font-size: 13px; }
.explain { margin-top: 10px; }
.explanation { margin-top: 10px; border-top: 1px solid var(--vp-c-divider); padding-top: 10px; line-height: 1.8; font-size: 14px; }
.explanation a { display: inline-block; margin-top: 10px; margin-right: 12px; }
.answer { padding-bottom: 12px; }
.storage-note { font-size: 12px; }
:deep(.katex-display) { overflow-x: auto; overflow-y: hidden; }
@media(max-width:600px) {
  .cpa-practice { margin-top: 12px; }
  .panel { padding: 13px; }
  .controls { padding: 10px; }
  .filters { gap: 7px; }
  .subject-filter,.chapter-filter { max-width: none; flex: 1 1 100%; }
  .filter > span { width: 28px; }
  .mode { width: 100%; }
  .mode button { flex: 1; }
  .quick { gap: 6px; margin-top: 8px; padding-top: 8px; }
  .quick button { padding: 5px 7px; }
  .range-count { margin-left: 0; }
  .stem { font-size: 16px; }
  .options label { font-size: 14px; }
  .navigation button { padding: 7px 9px; }
}
</style>
