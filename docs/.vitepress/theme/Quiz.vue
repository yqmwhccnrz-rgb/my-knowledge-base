<script setup>
import LoadingIndicator from './LoadingIndicator.vue'
import { useData } from 'vitepress'
import { useProgress } from './studyProgress.js'
import { chapterOf } from './cpa-practice.js'
import { discardStudyData, MissingStudyAsset, publishStudyData, readData, useDataLoad } from './useDataLoad.js'
import QuestionNote from './QuestionNote.vue'
import { ref, shallowRef, computed, watch, nextTick, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { explanationParts } from './quiz-explanation.js'
import { fillAnswers, isProgramBlankCorrect, gradeQuestion, generalQuizOptions } from './quiz-grade.js'
import { generalIndex, parseGeneralIndex, validateGeneralRows, verifyGeneralSubject, generalBatches, verifyGeneralBatch } from './question-partitions.js'
import { quizFilters, wantsGeneralIndex, restoreQuizGroup, quizGroupRows, hasQuizAnswer } from './quiz-progress.js'
const QuizFormula = defineAsyncComponent(() => import('./QuizFormula.vue'))
const bank = shallowRef([])
const noteOptions = ref([])
const selectedNote = ref('all')
const chapter = ref(null)
const size = ref(5)
const picked = shallowRef([])
const answers = ref({})
const submitted = ref(false)
const confirmed = ref(new Set()) // 练习模式中已判分、锁定的单题下标
// 练习模式逐题判分；模拟模式仅在整组交卷后显示结果。
const mode = ref('practice')
const typeFilter = ref('all')
const confirmSubmit = ref(false)

// 单题归属的笔记名称（用于卡片上标注）
function noteName(note) {
  const m = noteOptions.value.find((o) => o.key === note)
  return m ? m.label : note
}

// 按所选笔记 + 题型过滤题库；全部模式也只使用非 CPA 题目
const { frontmatter } = useData()
// bank 包含当前课程正文，或“全部”模式的全库轻量索引。一次分组代替每个章节反复扫描。
const courseBank = computed(() => bank.value)
const chapterIndex = computed(() => {
  const index = new Map()
  for (const q of courseBank.value) {
    const key = chapterOf(q)
    if (!index.has(key)) index.set(key, [])
    index.get(key).push(q)
  }
  return index
})
const chapterOptions = computed(() =>
  Object.entries(frontmatter.value.questionLinks[selectedNote.value]?.chapters ?? {})
    .filter(([key]) => /^\d+$/.test(key))
    .map(([key, [, label]]) => ({ key, label, available: chapterIndex.value.has(key) })))
const scope = computed(() => chapter.value ? (chapterIndex.value.get(chapter.value) ?? []) : courseBank.value)
const types = { choice:'单选', multi:'多选', judge:'判断', fill:'填空', program:'程序填空', essay:'主观题（计算/简答）' }
const availableTypes = computed(() => Object.keys(types).filter(t => scope.value.some(q => q.type === t)))
const bankForNote = computed(() => typeFilter.value === 'all' ? scope.value : scope.value.filter(q => q.type === typeFilter.value))
const topicCount = computed(
  () => new Set(bankForNote.value.map((q) => q.topic)).size
)

function shuffle(list) {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function drawRows() {
  const n = Math.min(Number(size.value), bankForNote.value.length)
  // 题库里存在少量「题干相同、选项/考点不同」的变体题。同一组练习若同时抽到，
  // 用户会误以为是重复出错题，这里按题干去重；若去重后不足 n 题，再用剩余题补足。
  const seen = new Set()
  const unique = []
  const rest = []
  for (const item of shuffle(bankForNote.value)) {
    const key = item.stemKey ?? String(item.question || '').trim()
    if (seen.has(key)) rest.push(item)
    else { seen.add(key); unique.push(item) }
    if (unique.length === n) return unique
  }
  return unique.concat(rest).slice(0, n)
}

const { read, save, unavailable } = useProgress('quiz-v1')
const filters = [selectedNote, chapter, size, typeFilter, mode]
// 题库选项重排及判断题修订后，旧组中保存的选项下标不可继续复用。
const groupKey = computed(() => 'v3:' + JSON.stringify(filters.map(item => item.value)))
// 失败重试复用本次选择，不因为网络错误重新抽题或覆盖旧作答。
let pendingGroup = null
let warmGroup = null
let warmTimer = null
let consumedWarm = null

function cancelWarm() {
  clearTimeout(warmTimer)
  warmTimer = null
  warmGroup?.controller.abort()
  warmGroup = null
  consumedWarm?.controller.abort()
  consumedWarm = null
}

// 只预取一组真正按全范围随机选出的题；不改现组、筛选或存储。
// 预取不挤占跨页面缓存，不因预取失败使当前练习报错。
function scheduleWarm() {
  clearTimeout(warmTimer)
  if (!ready.value || selectedNote.value !== 'all' || !bankForNote.value.length || warmGroup || (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType))) return
  warmTimer = setTimeout(() => {
    if (!ready.value || selectedNote.value !== 'all' || warmGroup || (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType))) return
    const plan = { key:groupKey.value, saved:null, rows:drawRows() }
    const controller = new AbortController()
    const warm = { plan, controller, result:null }
    warmGroup = warm
    warm.promise = (async () => {
      try {
        const rows = await hydrateWarmGroup(plan.rows, controller.signal)
        if (!controller.signal.aborted) warm.result = rows
        return warm.result
      } catch { controller.abort(); return null }
    })()
  }, 75)
}

function start() {
  clearTimeout(warmTimer)
  warmTimer = null
  const warm = warmGroup
  warmGroup = null
  const plan = warm?.plan.key === groupKey.value ? warm.plan : {key:groupKey.value,saved:null,rows:drawRows()}
  if (warm?.plan !== plan) warm?.controller.abort()
  // 已准备好的组或单科题库直接切换，不经过整页 loading 状态。
  const immediate = selectedNote.value !== 'all' ? plan.rows :
    (warm?.plan === plan && warm.result) || cachedGroup(plan.rows)
  if (immediate) {
    warm?.controller.abort()
    applyGroup(plan, immediate, true)
    scheduleWarm()
    return
  }
  pendingGroup = plan
  consumedWarm = warm?.plan === plan ? warm : null
  reloadData()
}
async function resume(requestData, signal) {
  const key = groupKey.value
  if (!pendingGroup || pendingGroup.key !== key) {
    const saved = read(key, { repair:true })
    pendingGroup = {key, saved, rows:quizGroupRows(saved, bankForNote.value, size.value) ?? drawRows()}
  }
  const plan = pendingGroup
  let rows
  if (consumedWarm?.plan === plan) {
    const warm = consumedWarm
    rows = await warm.promise
    if (consumedWarm === warm) consumedWarm = null
  }
  if (signal.aborted || key !== groupKey.value) return
  const prefetched = Boolean(rows)
  rows ??= selectedNote.value === 'all' ? await hydrateGroup(plan.rows, requestData, signal) : plan.rows
  if (signal.aborted || key !== groupKey.value) return
  if (!rows) throw new Error('general question index changed during loading')
  applyGroup(plan, rows, prefetched)
}
function applyGroup(plan, rows, prefetched = false) {
  if (prefetched && selectedNote.value === 'all' && !compatibilityBank) {
    const {byId} = partitions()
    const published = new Set()
    for (const row of rows) {
      const key = cache.has(row.note) ? row.note : byId.get(row.id)
      const verified = cache.get(key) ?? batchCache.get(key)
      if (verified && !published.has(key)) {
        published.add(key)
        publishStudyData('questions-general-' + key, verified)
      }
    }
  }
  const actual = new Map(rows.map(q => [q.id, q]))
  const restored = plan.saved ? restoreQuizGroup(plan.saved, bankForNote.value.map(q => actual.get(q.id) || q), size.value, mode.value) : null
  picked.value = rows
  if (restored) {
    answers.value = restored.answers
    confirmed.value = new Set(restored.confirmed)
    submitted.value = restored.submitted
    confirmSubmit.value = false
  } else retry()
  save('filters' + location.search, filters.map(item => item.value))
  persistGroup()
  pendingGroup = null
}
let initialized = false
const cache = new Map() // 索引及用户明确加载/兼容回退的完整科目
const batchCache = new Map()
const MAX_BATCHES = 24
let partitionIndex, partitionMap
function partitions() {
  const index = cache.get('all')
  if (partitionIndex !== index) {
    partitionIndex = index
    partitionMap = generalBatches(index)
  }
  return partitionMap
}
function rememberBatch(key, rows) {
  batchCache.delete(key)
  batchCache.set(key, rows)
  while (batchCache.size > MAX_BATCHES) batchCache.delete(batchCache.keys().next().value)
}
let compatibilityBank = null
const { ready, failed, retry: reloadData } = useDataLoad(async (requestData, signal) => {
  if (!initialized) {
    const last = read('filters' + location.search, { repair:true })
    const params = new URLSearchParams(location.search)
    const requested = params.get('subject')
    // 明确进入全科时，课程注册表和索引互不依赖，合并两个网络往返。
    // 单科直达、恢复非全科筛选仍只加载实际科目；旧索引缺失走原兼容路径。
    const all = wantsGeneralIndex(last, requested)
    const registry = requestData('subjects')
    if (all) {
      const index = requestData('questions-general-index').then(data => ({data}), error => ({error}))
      const originalRequest = requestData
      requestData = async (name, options) => {
        if (name !== 'questions-general-index') return originalRequest(name, options)
        const result = await index
        if ('error' in result) throw result.error
        return result.data
      }
    }
    const subjects = await registry
    if (signal.aborted) return
    noteOptions.value = [{ key: 'all', label: '全部' }, ...generalQuizOptions(subjects)]
    const restored = quizFilters(last, noteOptions.value.map(s => s.key), params.get('subject'), params.get('chapter'))
    filters.forEach((item, i) => { item.value = restored[i] })
    initialized = true
  }
  const key = selectedNote.value
  const rows = await loadCourse(key, requestData, signal)
  if (signal.aborted) return
  bank.value = rows
  if (chapter.value && !chapterIndex.value.has(chapter.value)) chapter.value = null
  if (typeFilter.value !== 'all' && !availableTypes.value.includes(typeFilter.value)) typeFilter.value = 'all'
  await nextTick() // 初始化/修正筛选器时不触发第二次抽题
  if (signal.aborted) return
  await resume(requestData, signal)
}, {reuseStudyData:true, navigationPage:'quiz.html'})
watch(ready, value => { if (value) scheduleWarm() })
onBeforeUnmount(cancelWarm)
watch(filters, () => {
  if (!ready.value) return
  cancelWarm()
  pendingGroup = null
  reloadData()
})
// 题目数据不可变，只监听 ID 和作答状态，避免深度遍历题干与解析。
function persistGroup() {
  save(groupKey.value, {
    ids: picked.value.map(q => q.id), answers: answers.value,
    confirmed: [...confirmed.value], submitted: submitted.value
  })
}
watch([() => picked.value.map(q => q.id), answers, confirmed, submitted], () => {
  if (!ready.value) return
  if (Object.keys(answers.value).length) save('recent', {name:'课程刷题', title:noteName(selectedNote.value) + (chapter.value ? ' · 第 ' + chapter.value + ' 章' : ''), time:Date.now(), search:location.search})
  persistGroup()
}, { deep: true })

function checkSubject(bank, note) {
  try { verifyGeneralSubject(cache.get('all'), bank, note) }
  catch (error) {
    cache.delete(note)
    cache.delete('all')
    batchCache.clear()
    partitionIndex = null
    compatibilityBank = null
    discardStudyData('questions-general-' + note, bank)
    discardStudyData('questions-general-index')
    pendingGroup = null
    throw error
  }
}
async function loadCourse(key, requestData, signal) {
  if (cache.has(key)) return cache.get(key)
  let rows
  if (key === 'all') {
    const subjects = noteOptions.value.filter(o => o.key !== 'all').map(o => o.key)
    try {
      rows = parseGeneralIndex(await requestData('questions-general-index'), subjects)
      if (!signal.aborted) compatibilityBank = null
    } catch (error) {
      if (!(error instanceof MissingStudyAsset) || signal.aborted) throw error
      // 仅新索引文件确实缺失才回退到旧版全集；校验后再发布缓存。
      const full = validateGeneralRows(await requestData('questions-general'), subjects)
      rows = parseGeneralIndex(generalIndex(full), subjects)
      if (!signal.aborted) compatibilityBank = new Map(full.map(q => [q.id, q]))
    }
  } else rows = validateGeneralRows(await requestData('questions-general-' + key), [key])
  if (!signal.aborted && key !== 'all' && cache.has('all')) checkSubject(rows, key)
  if (!signal.aborted) cache.set(key, rows)
  return rows
}
function cachedGroup(rows) {
  const index = cache.get('all')
  if (!index) return null
  if (compatibilityBank) return rows.map(row => compatibilityBank.get(row.id))
  const {byId} = partitions()
  // 完整科目可能在索引之前加载过，先核对再直接使用；异常走正常前台错误/重试。
  try {
    for (const note of new Set(rows.map(q => q.note))) if (cache.has(note)) verifyGeneralSubject(index, cache.get(note), note)
  } catch { return null }
  const result = rows.map(row => (cache.get(row.note) ?? batchCache.get(byId.get(row.id)))?.find(q => q.id === row.id))
  if (!result.every(Boolean)) return null
  for (const key of new Set(rows.map(q => byId.get(q.id)))) if (batchCache.has(key)) rememberBatch(key, batchCache.get(key))
  return result
}
async function hydrateWarmGroup(rows, signal) {
  return hydrateBatchedGroup(rows, (name, options) => readData(name, {...options,signal,priority:'low'}), signal, true)
}
async function hydrateGroup(rows, requestData, signal) {
  return hydrateBatchedGroup(rows, requestData, signal, false)
}
async function hydrateBatchedGroup(rows, requestData, signal, speculative) {
  if (compatibilityBank) return rows.map(row => {
    const actual = compatibilityBank.get(row.id)
    if (!actual) throw new Error('general question missing from fallback bank')
    return actual
  })
  const index = cache.get('all')
  const {byId,batches} = partitions()
  const selected = new Map()
  for (const q of rows) {
    const key = byId.get(q.id)
    if (!key) throw new Error('general question missing from index')
    if (!selected.has(q.note)) selected.set(q.note, new Set())
    selected.get(q.note).add(key)
  }
  // 同科多批并行；只有确实缺失的分片才回退整科，不掩盖权限、503、超时或正文错误。
  const loaded = await Promise.all([...selected].map(async ([note, keys]) => {
    let full = cache.get(note)
    let parts = []
    if (!full) {
      parts = await Promise.all([...keys].map(async key => {
        let bank = batchCache.get(key)
        try {
          bank ??= validateGeneralRows(await requestData('questions-general-' + key), [note])
        } catch (error) {
          if (error instanceof MissingStudyAsset && !signal.aborted) return null
          throw error
        }
        if (signal.aborted) return null
        try { verifyGeneralBatch(batches.get(key),bank,note) }
        catch(error) {
          if (!speculative) {
            batchCache.delete(key)
            discardStudyData('questions-general-' + key,bank)
            // 旧索引失效；重新读取索引时由已保存的合法题组恢复。
            discardStudyData('questions-general-index')
            cache.delete('all')
            batchCache.clear()
            partitionIndex = null
            pendingGroup = null
          }
          throw error
        }
        return [key,bank]
      }))
      if (signal.aborted) return null
      // 一组内同一科的多个缺失批次只回退一次，其他响应均已验证。
      if (parts.some(part => part === null)) {
        full = validateGeneralRows(await requestData('questions-general-' + note), [note])
      }
    }
    if (signal.aborted) return null
    if (full) {
      if (speculative) verifyGeneralSubject(index,full,note)
      else checkSubject(full,note)
      return {note,full,parts:[]}
    }
    return {note,full:null,parts}
  }))
  if (signal.aborted || index !== cache.get('all')) return null
  const actual = new Map()
  for (const {note,full,parts} of loaded) {
    if (full) {
      cache.set(note,full)
      for (const q of full) actual.set(q.id,q)
    } else {
      for (const [key,bank] of parts) {
        rememberBatch(key,bank)
        for (const q of bank) actual.set(q.id,q)
      }
    }
  }
  return rows.map(row => {
    const q = actual.get(row.id)
    if (!q) throw new Error('general question missing from batch')
    return q
  })
}

function isSelected(q, i, k) {
  const a = answers.value[i]
  return Array.isArray(a) ? a.includes(k) : a === k
}

function answerIncludes(q, k) {
  return Array.isArray(q.answer) && q.answer.includes(k)
}

function isRight(q, i) {
  return gradeQuestion(q, answers.value[i]) === 1
}

function isRevealed(i) {
  return submitted.value || (mode.value === 'practice' && confirmed.value.has(i))
}

function isSingle(q) {
  return !q.type || q.type === 'choice' || q.type === 'judge'
}

function hasAnswer(q, i) {
  return hasQuizAnswer(q, answers.value[i])
}

function selectSingle(i, k) {
  if (isRevealed(i)) return
  answers.value[i] = k
  confirmSubmit.value = false
  if (mode.value === 'practice') confirmQuestion(i)
}

// 多选和文本题在本题确认后才显示解析，避免刚选第一项或打第一个字就泄露答案。
function confirmQuestion(i) {
  const q = picked.value[i]
  if (mode.value !== 'practice' || !q || isRevealed(i) || !hasAnswer(q, i)) return
  confirmed.value.add(i)
  // 最后一题确认后允许重新作答，不再要求整组交卷。
  if (confirmed.value.size === picked.value.length) submitted.value = true
}

function correctText(q) {
  if (q.type === 'fill') {
    const forms = fillAnswers(q)
    // 参考答案优先展示规范写法；大量已核验等价形式无需逐条堆满题卡。
    return forms.length > 4 ? forms[0] + '（亦接受等价写法）' : forms.join(' / ')
  }
  if (q.type === 'program') {
    return (q.blanks || [])
      .map((blk, b) => `空${b + 1}: ${fillAnswers(blk).join(' / ')}`)
      .join('；')
  }
  if (q.type === 'multi') return (q.answer || []).map(letter).join('、')
  if (q.type === 'judge') return q.options[q.answer]
  return letter(q.answer)
}

// 多选题：点击勾选 / 取消
function toggleMulti(i, k) {
  if (isRevealed(i)) return
  confirmSubmit.value = false
  const cur = Array.isArray(answers.value[i]) ? [...answers.value[i]] : []
  const pos = cur.indexOf(k)
  if (pos >= 0) cur.splice(pos, 1)
  else cur.push(k)
  answers.value[i] = cur
}

// 程序设计题：把题目中的 __N__ 占位符解析成「文本片段 + 填空位」
const BLANK_RE = /__(\d+)__/g
function segments(q) {
  if (q.type !== 'program') return []
  const out = []
  let last = 0
  let m
  BLANK_RE.lastIndex = 0
  while ((m = BLANK_RE.exec(q.question)) !== null) {
    if (m.index > last) out.push({ text: q.question.slice(last, m.index) })
    out.push({ blank: Number(m[1]) - 1 })
    last = m.index + m[0].length
  }
  if (last < q.question.length) out.push({ text: q.question.slice(last) })
  return out
}

function setBlank(i, b, val) {
  if (isRevealed(i)) return
  confirmSubmit.value = false
  if (!answers.value[i]) answers.value[i] = {}
  answers.value[i][b] = val
}

function blankRight(q, i, b) {
  const a = answers.value[i]
  const val = a && a[b]
  const blk = q.blanks && q.blanks[b]
  return val != null && blk && isProgramBlankCorrect(blk, val)
}

const gradableCount = computed(
  () => picked.value.filter((q) => q.type !== 'essay').length
)
const score = computed(() =>
  picked.value.reduce(
    (total, q, i) => total + (q.type === 'essay' ? 0 : isRight(q, i) ? 1 : 0),
    0
  )
)

const allAnswered = computed(() =>
  picked.value.length > 0 && picked.value.every((q, i) => hasAnswer(q, i))
)

const accuracy = computed(() => {
  if (!gradableCount.value) return 0
  return Math.round((score.value / gradableCount.value) * 100)
})

function letter(n) {
  return String.fromCharCode(65 + n)
}

function submit() {
  if (mode.value !== 'exam' || submitted.value || !allAnswered.value) return
  // 模拟模式：交卷需二次确认，避免误触
  if (!confirmSubmit.value) { confirmSubmit.value = true; return }
  submitted.value = true
  confirmSubmit.value = false
}

// 重新作答：清空已选答案，保留当前这组题，可重新作答
function retry() {
  answers.value = {}
  confirmed.value = new Set()
  submitted.value = false
  confirmSubmit.value = false
}

</script>

<template>
    <div class="quiz">
      <div v-if="ready" class="quiz-bar">
      <label>
        选择笔记
        <select v-model="selectedNote" @change="chapter = null">
          <option v-for="n in noteOptions" :key="n.key" :value="n.key">
            {{ n.label }}
          </option>
        </select>
      </label>
      <label>
        模式
        <select v-model="mode">
          <option value="practice">练习（立即查看答案）</option>
          <option value="exam">模拟测试（交卷后统一看解析）</option>
        </select>
      </label>
      <label>
        题型
        <select v-model="typeFilter">
          <option value="all">全部</option>
          <option v-for="key in availableTypes" :key="key" :value="key">{{ types[key] }}</option>
        </select>
      </label>
      <label>
        每次抽题
        <select v-model.number="size">
          <option :value="5">5 题</option>
          <option :value="10">10 题</option>
        </select>
      </label>
      <label v-if="chapterOptions.length">
        章节
        <select v-model="chapter">
          <option :value="null">全部章节</option>
          <option v-for="c in chapterOptions" :key="c.key" :value="c.key" :disabled="!c.available">{{ c.label }}{{ c.available ? '' : '（暂无题目）' }}</option>
        </select>
      </label>
      <button class="quiz-btn" type="button" @click="start">换一组题</button>
    </div>

    <p v-if="unavailable" role="status">本地存储不可用，刷新后进度会丢失。</p>
    <p v-if="failed" role="alert">加载失败，请检查网络后<button type="button" @click="reloadData">重试</button></p>
    <p v-else-if="!ready" class="quiz-tip" role="status"><LoadingIndicator label="题库加载中，请稍候…" /></p>
    <p v-else class="quiz-tip">
      <template v-if="chapter">第 {{ chapter }} 章 · <button @click="chapter = null">查看全科</button> · </template>
      {{ bankForNote.length }} 题 ·
      {{ topicCount }} 个知识点 · 本组随机 {{ picked.length }} 题
    </p>

    <div v-for="(q, i) in ready ? picked : []" :key="q.id" class="quiz-card">
      <div class="quiz-q">
        <span class="quiz-no">{{ i + 1 }}</span>
        <span class="quiz-note">{{ noteName(q.note) }}</span>
        <span class="quiz-topic">{{ q.topic }}</span>
        <p
          v-if="q.type !== 'program'"
          class="quiz-text"
          :class="{ 'is-code': q.topic && q.topic.includes('代码') }"
        >
          {{ q.question }}
        </p>
        <div v-else class="quiz-text is-code">
          <template v-for="(seg, si) in segments(q)" :key="si">
            <span v-if="seg.text">{{ seg.text }}</span>
            <input
              v-else
              class="quiz-blank"
              :aria-label="`第 ${seg.blank + 1} 空`"
              :class="{
                'is-wrong': isRevealed(i) && !blankRight(q, i, seg.blank),
                'is-right': isRevealed(i) && blankRight(q, i, seg.blank)
              }"
              :value="(answers[i] && answers[i][seg.blank]) || ''"
              :disabled="isRevealed(i)"
              @input="setBlank(i, seg.blank, $event.target.value)"
            />
          </template>
        </div>
      </div>

      <!-- 单选 / 判断题 -->
      <div
        v-if="isSingle(q)"
        class="quiz-options"
      >
        <label
          v-for="(opt, k) in q.options"
          :key="k"
          :class="{
            'is-right': isRevealed(i) && k === q.answer,
            'is-wrong': isRevealed(i) && answers[i] === k && k !== q.answer,
            'is-empty': !isRevealed(i) && answers[i] === undefined
          }"
        >
          <input
            type="radio"
            :name="`q-${q.id}`"
            :value="k"
            :checked="isSelected(q, i, k)"
            :disabled="isRevealed(i)"
            @change="selectSingle(i, k)"
          />
          <span>{{ letter(k) }}. {{ opt }}</span>
        </label>
      </div>

      <!-- 多选题：可勾选多个选项 -->
      <div v-else-if="q.type === 'multi'" class="quiz-options">
        <label
          v-for="(opt, k) in q.options"
          :key="k"
          :class="{
            'is-right': isRevealed(i) && answerIncludes(q, k),
            'is-wrong': isRevealed(i) && isSelected(q, i, k) && !answerIncludes(q, k),
            'is-empty': !isRevealed(i) && !isSelected(q, i, k)
          }"
        >
          <input
            type="checkbox"
            :checked="isSelected(q, i, k)"
            :disabled="isRevealed(i)"
            @change="toggleMulti(i, k)"
          />
          <span>{{ letter(k) }}. {{ opt }}</span>
        </label>
      </div>

      <!-- 计算分析题：写出解答过程 -->
      <textarea
        v-else-if="q.type === 'essay'"
        class="quiz-essay"
        rows="5"
        aria-label="计算分析题作答区域"
        v-model="answers[i]"
        :disabled="isRevealed(i)"
        @input="confirmSubmit = false"
        placeholder="请写出你的解答过程或要点"
      ></textarea>

      <!-- 填空题：文本输入 -->
      <input
        v-else-if="q.type === 'fill'"
        class="quiz-fill"
        type="text"
        aria-label="填空题答案"
        v-model="answers[i]"
        :disabled="isRevealed(i)"
        @input="confirmSubmit = false"
        placeholder="请输入答案，多空用分号分隔"
      />

      <button
        v-if="mode === 'practice' && !isSingle(q) && !isRevealed(i)"
        class="quiz-btn quiz-confirm"
        type="button"
        :disabled="!hasAnswer(q, i)"
        @click="confirmQuestion(i)"
      >确认本题</button>

      <!-- 自动判分题（单选 / 判断 / 多选 / 填空 / 代码） -->
      <div
        v-if="isRevealed(i) && q.type !== 'essay'"
        class="quiz-result"
        role="status"
        :class="isRight(q, i) ? 'ok' : 'bad'"
      >
        <strong>{{ isRight(q, i) ? '答对了' : '答错了' }}</strong>
        正确答案 {{ correctText(q) }}
        <div class="quiz-explanation">
          <template v-for="(part, index) in explanationParts(q.explanation)" :key="index">
            <QuizFormula v-if="index % 2" :source="part.slice(2,-2)" />
            <template v-else>{{ part }}</template>
          </template>
        </div>
      </div>

      <!-- 计算分析题：展示参考答案（不计分） -->
      <div v-else-if="isRevealed(i) && q.type === 'essay'" class="quiz-result self" role="status">
        <strong>参考答案</strong>
        <div v-if="q.answer" class="quiz-ref">{{ q.answer }}</div>
        <div v-if="q.explanation" class="quiz-ref">{{ q.explanation }}</div>
      </div>

      <template v-else>
        <p v-if="q.type === 'program'" class="quiz-empty-hint">
          请在框内输入答案
        </p>
        <p v-else-if="q.type === 'essay'" class="quiz-empty-hint">
          请在框内写出你的解答
        </p>
        <p
          v-else-if="q.type === 'multi' && (!Array.isArray(answers[i]) || !answers[i].length)"
          class="quiz-empty-hint"
        >
          请选择至少一个选项（可多选）
        </p>
        <p
          v-else-if="q.type === 'fill' && (!answers[i] || !answers[i].trim())"
          class="quiz-empty-hint"
        >
          请填写答案
        </p>
        <p
          v-else-if="isSingle(q) && answers[i] === undefined"
          class="quiz-empty-hint"
        >
          请选择一个答案
        </p>
      </template>
      <QuestionNote v-if="isRevealed(i)" :question="q" />
    </div>

    <div v-if="ready && (submitted || mode === 'exam')" class="quiz-footer">
      <template v-if="!submitted">
        <button
          class="quiz-btn primary"
          type="button"
          :disabled="!allAnswered"
          @click="submit"
        >
          {{ confirmSubmit ? '确认交卷？' : '交卷' }}
        </button>
        <span v-if="!allAnswered" class="quiz-foot-hint">
          还有未作答的题目
        </span>
        <span v-else-if="confirmSubmit" class="quiz-foot-hint">
          再点一次「确认交卷」提交；交卷后统一展示解析
        </span>
      </template>
      <template v-else>
        <div v-if="mode === 'exam'" class="quiz-score">
          <template v-if="gradableCount">
            交卷成绩 <strong>{{ score }} / {{ gradableCount }}</strong>
            <span class="quiz-acc">正确率 {{ accuracy }}%</span>
            <span v-if="picked.length > gradableCount" class="quiz-acc">
              主观题仅展示参考答案，不计分
            </span>
          </template>
          <strong v-else>已交卷，本组均为主观题，请对照参考答案自评。</strong>
        </div>
        <button class="quiz-btn" type="button" @click="retry">
          重新作答
        </button>
      </template>
    </div>


  </div>
</template>

<style scoped>
.quiz-bar label {min-width:0;max-width:100%}
.quiz-bar select {max-width:100%}
.quiz {
  margin-top: 24px;
}
.quiz-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
}
.quiz-bar label {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.quiz-bar select {
  margin-left: 8px;
  padding: 6px 10px;
  font-size: 13px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
}
.quiz-btn {
  padding: 7px 14px;
  font-size: 13px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  cursor: pointer;
}
.quiz-btn.primary {
  color: var(--vp-c-on-brand, #fff);
  background: var(--vp-c-brand-1);
  padding: 10px 20px;
}
.quiz-confirm {
  margin-top: 12px;
}
.quiz-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.quiz-tip {
  margin: 14px 0 20px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.quiz-tip strong {
  color: var(--vp-c-text-1);
}
/* 与英语听力 / 听力训练页保持同一套卡片观感 */
.quiz-card {
  margin-bottom: 16px;
  padding: 18px 20px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-left: 4px solid var(--vp-c-brand-2);
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.quiz-q {
  margin-bottom: 14px;
}
.quiz-no {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
  font-size: 12px;
  color: var(--vp-c-on-brand, #fff);
  background: var(--vp-c-brand-1);
  border-radius: 6px;
}
.quiz-note {
  margin-right: 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  white-space: nowrap;
}
.quiz-topic {
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.quiz-text {
  margin: 10px 0 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--vp-c-text-1);
  white-space: pre-wrap;
}
.quiz-text.is-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  background: var(--vp-c-bg-alt, #f4f4f2);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 12px 14px;
  overflow-x: auto;
}
.quiz-blank {
  font-family: inherit;
  font-size: 13px;
  padding: 2px 6px;
  margin: 0 2px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 4px;
  width: 110px;
  text-align: center;
}
.quiz-blank.is-wrong {
  border-color: #c0392b;
  background: rgba(192, 57, 43, 0.06);
}
.quiz-blank.is-right {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}
.quiz-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.quiz-options label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 9px 12px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  cursor: pointer;
}
.quiz-options label:not(:has(input:disabled)):hover {
  border-color: var(--vp-c-brand-1);
}
.quiz-options label:has(input:disabled) {
  cursor: default;
}
.quiz-options label.is-right {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}
.quiz-options label.is-wrong {
  border-color: #c0392b;
}
.quiz-options label.is-empty {
  border-style: dashed;
}
.quiz-fill {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  font-size: 15px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}
.quiz-fill:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}
.quiz-result {
  margin-top: 12px;
  padding: 10px 12px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--vp-c-text-1);
  overflow-wrap: anywhere;
  background: var(--vp-c-bg-soft);
  border-radius: 8px;
}
.quiz-result strong { margin-right: 8px; }
.quiz-result.ok strong {
  color: var(--vp-c-brand-1);
}
.quiz-result.bad strong {
  color: var(--vp-c-danger-1);
}
.quiz-explanation {
  margin-top: 6px;
  white-space: pre-wrap;
}
.quiz-empty-hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.quiz-essay {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.7;
  font-family: inherit;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  resize: vertical;
}
.quiz-essay:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}
.quiz-result.self {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}
.quiz-ref {
  margin-top: 8px;
  padding: 10px 12px;
  font-size: inherit;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
  border-radius: 6px;
}
.quiz-footer {
  margin-top: 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.quiz-foot-hint {
  font-size: 12px;
  color: var(--vp-c-text-2);
}
.quiz-score {
  padding: 14px 18px;
  font-size: 15px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
}
.quiz-score strong {
  color: var(--vp-c-brand-1);
  font-size: 20px;
}
.quiz-acc {
  margin-left: 12px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
@media (max-width: 640px) {
  .quiz { margin-top: 16px; }
  .quiz-bar { padding: 12px; gap: 10px; }
  .quiz-bar label { display: inline-flex; align-items: center; white-space: nowrap; max-width: 100%; }
  .quiz-bar select { min-width: 0; }
  .quiz-card { padding: 14px; }
  .quiz-footer { gap: 10px; }
  .quiz-score { width: 100%; box-sizing: border-box; }
  .quiz-acc { display: inline-block; margin: 4px 0 0; }
}
</style>
