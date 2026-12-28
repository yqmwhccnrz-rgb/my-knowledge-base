<script setup>
import { useProgress } from './studyProgress.js'
import { useAudioPlayer } from './useAudioPlayer.js'
import { readData, useDataLoad } from './useDataLoad.js'
import { ref, reactive, computed, watch, nextTick } from 'vue'

const groups = ref([])
const total = computed(() => groups.value.reduce((sum, g) => sum + g.count, 0))
const activeChapter = ref(0)
const activePart = ref(0)
const paraCache = new Map()
const currentChapter = computed(() => groups.value[activeChapter.value])
const parts = computed(() => currentChapter.value?.parts ?? [])
const currentPart = computed(() => parts.value[activePart.value])
const currentItems = ref([])
const opened = ref(null)

function expandRecording(row, i) {
  const number = currentPart.value.start + i + 1
  if (!row.clips.length) return [{ ...row, number }]
  const old = read('time:' + row.id)
  const clips = row.clips.map((clip, n) => {
    const { start, duration, index, next } = clip
    const segs = row.segs.slice(index + 1, next).map(s => ({ ...s, t0: s.t0 - start, t1: s.t1 - start }))
    const resume = old >= start && old < start + duration ? old - start : 0
    return { ...clip, id: row.id + '-' + (n + 1), number: n + 1, segs, resume, group: n === 0 ? row.title : null }
  })
  return [...clips, { ...row, title: '整套播放', full: true }]
}

function openItem(id) {
  stopAll()
  opened.value = opened.value === id ? null : id
  save('open:' + currentPart.value.fileName, opened.value)
}

const { read, save, unavailable } = useProgress('listen', true)

const { ready, failed, retry: reloadData } = useDataLoad(async () => {
  if (!groups.value.length) {
    groups.value = await readData('listening-index')
    const saved = read('filter')
    if (saved && groups.value[saved.c]?.parts[saved.p]) {
      activeChapter.value = saved.c
      activePart.value = saved.p
    }
  }
  currentItems.value = []
  paraCache.clear()
  zhCache.clear()
  const file = currentPart.value.fileName
  const rows = await readData(file)
  currentItems.value = rows.flatMap(expandRecording)
  const saved = read('open:' + file)
  const selected = currentItems.value.find(it => it.id === saved) ??
    currentItems.value.find(it => it.resume > 0) ?? currentItems.value[0]
  opened.value = selected.id
})

const chapterShort = (name) => (name || '').split(' ')[0]

function pickChapter(i) {
  if (i === activeChapter.value) return
  activeChapter.value = i
  activePart.value = 0
}

function pickPart(i) {
  if (i === activePart.value) return
  activePart.value = i
}

watch([activeChapter, activePart], () => {
  if (!ready.value) return
  save('filter', { c: activeChapter.value, p: activePart.value })
  ready.value = false
  reloadData()
})

const { stopAll, loading, loop, playSentence, repeatSentence, playingId, isPlaying, playbackError, states, toggle, seek, onTrackKey, fmt, progress } =
  useAudioPlayer(currentItems, {
    position: { read, save },
    onTime: id => nextTick(() => followActive(id))
  })

// ---------- 题目 / 听力原文 / 中文翻译 显示隐藏 ----------
const qOpen = reactive({}) // id -> bool，默认隐藏
const enOpen = reactive({}) // id -> bool，默认隐藏
const zhOpen = reactive({}) // id -> bool，默认隐藏

const isQOpen = (id) => qOpen[id] === true

const allZhOn = computed(
  () => currentItems.value.length > 0 && currentItems.value.every((it) => zhOpen[it.id])
)

function toggleQ(id) {
  qOpen[id] = !isQOpen(id)
}

function toggleEn(id) {
  if (loop.value?.id === id) loop.value = null
  enOpen[id] = !enOpen[id]
  if (enOpen[id]) nextTick(() => resumeFollow(id))
}

// ---------- 逐句跟读高亮 ----------
function itemById(id) {
  return currentItems.value.find((x) => x.id === id)
}

// 标题只显示，不参与点读。孤立的引号并入上一句。
function paragraphsOf(id) {
  if (paraCache.has(id)) return paraCache.get(id)
  const out = []
  let paragraph
  let label
  let gi = 0
  for (const s of itemById(id).segs) {
    if (s.heading) {
      label = s.text
      continue
    }
    if (s.text.trim() === '"') {
      out.at(-1).at(-1).text += '"'
      continue
    }
    if (!out.length || paragraph !== s.p || label) out.push([])
    paragraph = s.p
    out.at(-1).push({ ...s, label, gi: gi++ })
    label = undefined
  }
  paraCache.set(id, out)
  return out
}

const playingSentences = computed(() =>
  playingId.value ? paragraphsOf(playingId.value).flat() : [])
const active = computed(() => {
  const id = playingId.value
  if (!id || !states[id]) return null
  const sentences = playingSentences.value
  const sentence = sentences.findLast(s => s.t0 <= states[id].time) ?? sentences[0]
  return sentence && { id, sentence, count: sentences.length }
})
function activeGi(id) {
  return active.value?.id === id ? active.value.sentence.gi : -1
}

function sentenceCls(id, s) {
  const a = activeGi(id)
  if (a < 0) return ''
  if (s.gi === a) return 'sentence-active'
  if (s.gi < a) return 'sentence-done'
  return ''
}

// 中文翻译按句切分，并按英文转写顺序映射到对应时间；
// 让英文原文与中文翻译两块字幕都随播放逐句高亮（原来只有英文有）。
const zhCache = new Map()
function zhLinesOf(id) {
  if (zhCache.has(id)) return zhCache.get(id)
  const it = itemById(id)
  let out = []
  if (it && it.zh) {
    for (const para of it.zh.split(/\n+/).filter((x) => x.trim())) {
      const ss = para.match(/[^。！？!?；;]+[。！？!?；;]?/g) || [para]
      ss.forEach((s, i) => {
        const text = s.trim()
        if (text) out.push({ text: text + (i === ss.length - 1 ? '\n' : ''), gi: out.length })
      })
    }
  }
  zhCache.set(id, out)
  return out
}

function zhCls(id, s) {
  const a = activeGi(id)
  if (a < 0) return ''
  const enCount = active.value.count
  const zhCount = zhLinesOf(id).length
  if (!enCount || !zhCount) return ''
  const zi = Math.min(zhCount - 1, Math.floor((a * zhCount) / enCount))
  if (s.gi === zi) return 'sentence-active'
  if (s.gi < zi) return 'sentence-done'
  return ''
}

// ---------- 长文本限高后的可视区跟随 ----------
// 中文翻译 / 英文原文 / 题目都改成固定高度的内部滚动区，避免整段撑满屏幕。
// 当前句尽量居中；手动滚动立即打断跟随，6 秒内不抢回位置。
const textBoxes = new Map()       // key -> DOM
const manualScrollAt = {}         // key -> 时间戳
const lastFollowed = new Map()
function setTextBox(key, el) {
  if (el) {
    textBoxes.set(key, el)
    nextTick(() => updateScrollHint(el))
  } else {
    textBoxes.delete(key)
    lastFollowed.delete(key)
  }
}
function markManual(key) {
  manualScrollAt[key] = Date.now()
  lastFollowed.delete(key)
}
// 内容不足一屏或已滚到底时去掉底部渐隐，避免文字发灰或产生"还有内容"的误导
function updateScrollHint(el) {
  const noScroll = el.scrollHeight <= el.clientHeight + 2
  const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2
  el.classList.toggle('is-bottom', noScroll || atBottom)
}
function resumeFollow(id, immediate = true) {
  for (const key of [id, 'zh:' + id]) {
    delete manualScrollAt[key]
    lastFollowed.delete(key)
    if (immediate) followOne(key)
  }
}

function readSentence(id, sentence) {
  playSentence(id, sentence)
  resumeFollow(id, false)
}

function followOne(key) {
  if (Date.now() - (manualScrollAt[key] || 0) < 6000) return
  const box = textBoxes.get(key)
  if (!box || !box.clientHeight || box.scrollHeight <= box.clientHeight + 4) return
  const cur = box.querySelector('.sentence-active')
  if (!cur || lastFollowed.get(key) === cur) return
  lastFollowed.set(key, cur)
  const cr = cur.getBoundingClientRect()
  const offset = Math.max(10, (box.clientHeight - cr.height) / 2)
  const start = box.scrollTop
  const distance = cr.top - box.getBoundingClientRect().top - offset
  const begin = performance.now()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function step(now) {
    if (lastFollowed.get(key) !== cur) return
    const t = reduced ? 1 : Math.min(1, Math.max(0, now - begin) / 220)
    box.scrollTop = start + distance * (1 - (1 - t) ** 3)
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

function followActive(id) {
  if (playingId.value !== id || !isPlaying.value) return
  followOne(id)          // 英文原文
  followOne('zh:' + id)  // 中文翻译
}

function toggleZh(id) {
  zhOpen[id] = !zhOpen[id]
}

function toggleAllZh() {
  const on = !allZhOn.value
  for (const it of currentItems.value) zhOpen[it.id] = on
  nextTick(refreshAllHints)
}

// v-show 的元素隐藏时高度为 0，重新显示后需再判断一次是否该显示渐隐
function refreshAllHints() {
  textBoxes.forEach((el) => {
    if (el && el.offsetParent !== null) updateScrollHint(el)
  })
}
watch([zhOpen, enOpen, qOpen, currentItems], refreshAllHints, { flush: 'post' })

</script>

<template>
  <div class="listen">
    <p v-if="unavailable" role="status">本地存储不可用，无法记住播放位置。</p>
    <p v-if="playbackError" role="alert">音频播放失败，请重新播放。</p>
    <p v-if="failed" role="alert">加载失败，请检查网络后<button type="button" @click="reloadData">重试</button></p>
    <p v-else-if="!ready" class="listen-tip">听力题库加载中，请稍候…</p>
    <template v-else>
      <div class="listen-bar">
        <span class="listen-total">
          共 {{ total }} 篇 · 当前 {{ currentItems.filter(it => !it.full).length }} 篇
        </span>
        <button class="zh-all-btn" type="button" @click="toggleAllZh">
          {{ allZhOn ? '隐藏中文翻译' : '显示中文翻译' }}
        </button>
      </div>

      <div class="listen-filter">
        <div class="chip-row">
          <button
            v-for="(g, i) in groups"
            :key="g.chapter"
            type="button"
            class="chip"
            :class="{ active: i === activeChapter }"
            :title="g.chapter"
            @click="pickChapter(i)"
          >
            {{ chapterShort(g.chapter) }}
          </button>
        </div>
        <div v-if="parts.length > 1" class="chip-row chip-row-sub">
          <button
            v-for="(p, i) in parts"
            :key="p.label"
            type="button"
            class="chip chip-sub"
            :class="{ active: i === activePart }"
            @click="pickPart(i)"
          >
            {{ p.label }}
          </button>
        </div>
      </div>

      <section v-if="currentChapter" class="listen-group">
        <h2 class="listen-chapter">
          {{ currentChapter.chapter }}
          <span v-if="currentPart" class="listen-range">· {{ currentPart.label }}</span>
        </h2>

        <template v-for="it in currentItems" :key="it.id">
          <h3 v-if="it.group" class="set-title">{{ it.group }}</h3>
          <article class="listen-card" :class="{ expanded: opened === it.id }">
            <button type="button" class="listen-head" :aria-expanded="opened === it.id" @click="openItem(it.id)">
              <span v-if="!it.full" class="listen-no">{{ it.number }}</span>
              <span class="listen-title">{{ it.title }}</span>
              <span class="clip-time">{{ fmt(it.duration) }}</span>
            </button>
            <div v-if="opened === it.id" class="listen-body">
              <div class="listen-player">
                <button
                  class="play-btn"
                  type="button"
                  :class="{ playing: playingId === it.id && isPlaying }"
                  :aria-label="playingId === it.id && loading ? '取消加载' : playingId === it.id && isPlaying ? '暂停' : '播放'"
                  @click="toggle(it)"
                >
                  <svg v-if="!(playingId === it.id && isPlaying)" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
                  <svg v-else viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
                </button>
                <div
                  class="track"
                  role="slider"
                  tabindex="0"
                  aria-label="播放进度"
                  :aria-valuemin="0"
                  :aria-valuemax="100"
                  :aria-valuenow="Math.round(progress(it))"
                  @click="seek(it, $event)"
                  @keydown="onTrackKey(it, $event)"
                >
                  <div class="track-fill" :style="{ width: progress(it) + '%' }"></div>
                </div>
                <span class="time">
                  {{ fmt(states[it.id] && states[it.id].time) }} / {{ fmt(states[it.id] && states[it.id].dur) }}
                </span>
              </div>

              <p v-if="loading && playingId === it.id" role="status" class="listen-tip">音频加载中…</p>
              <div class="listen-actions">
                <button v-if="it.q" class="zh-btn" type="button" @click="toggleQ(it.id)">
                  {{ isQOpen(it.id) ? '隐藏题目' : '显示题目' }}
                </button>
                <button v-if="enOpen[it.id] && active?.id === it.id && isPlaying" class="zh-btn" type="button"
                  :aria-pressed="loop?.id === it.id" @click="repeatSentence(it.id, active.sentence)">
                  {{ loop?.id === it.id ? '停止循环' : '单句循环' }}
                </button>
                <button class="zh-btn" type="button" @click="toggleZh(it.id)">
                  {{ zhOpen[it.id] ? '隐藏中文翻译' : '显示中文翻译' }}
                </button>
                <button class="zh-btn" type="button" @click="toggleEn(it.id)">
                  {{ enOpen[it.id] ? '隐藏听力原文' : '显示听力原文' }}
                </button>
              </div>

              <div v-if="it.q" v-show="isQOpen(it.id)" class="listen-q">
                <div class="q-label">Questions</div>
                <p class="q-body listen-scroll" :ref="el => setTextBox('q:' + it.id, el)" @scroll="updateScrollHint($event.target)" @wheel="markManual('q:' + it.id)" @touchmove="markManual('q:' + it.id)">{{ it.q }}</p>
              </div>
              <p v-show="zhOpen[it.id]" class="zh listen-scroll" :ref="el => setTextBox('zh:' + it.id, el)" @scroll="updateScrollHint($event.target)" @wheel="markManual('zh:' + it.id)" @touchmove="markManual('zh:' + it.id)">
                <template v-if="zhLinesOf(it.id).length">
                  <span v-for="(s, si) in zhLinesOf(it.id)" :key="'z' + si" class="sentence" :class="zhCls(it.id, s)">{{ s.text }}</span>
                </template>
                <template v-else>{{ it.zh }}</template>
              </p>
              <p v-if="enOpen[it.id]" class="en listen-scroll" :ref="el => setTextBox(it.id, el)" @scroll="updateScrollHint($event.target)" @wheel="markManual(it.id)" @touchmove="markManual(it.id)">
                <template v-if="paragraphsOf(it.id).length">
                  <template v-for="(para, pi) in paragraphsOf(it.id)" :key="'p' + pi">
                    <strong v-if="para[0].label" class="section-label">{{ para[0].label }}</strong>
                    <button type="button" v-for="s in para" :key="s.gi" @click="readSentence(it.id, s)"
                      class="sentence" :class="sentenceCls(it.id, s)">{{ s.text }} </button>
                    <br v-if="pi < paragraphsOf(it.id).length - 1" />
                  </template>
                </template>
                <template v-else>{{ it.en }}</template>
              </p>
            </div>
          </article>
        </template>
      </section>
    </template>
  </div>
</template>

<style scoped>
.listen {
  margin-top: 20px;
}
.listen-tip {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.listen-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 18px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
}
.listen-total {
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.zh-all-btn {
  margin-left: auto;
  padding: 6px 14px;
  font-size: 13px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  cursor: pointer;
}
.listen-group {
  margin-bottom: 28px;
}
.listen-filter {
  margin-bottom: 18px;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip-row-sub {
  margin-top: 8px;
}
.chip {
  padding: 6px 14px;
  font-size: 13px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}
.chip:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.chip.active {
  color: var(--vp-c-on-brand, #fff);
  background: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}
.chip-sub {
  padding: 4px 12px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.listen-chapter {
  margin: 0 0 12px;
  padding-left: 10px;
  font-size: 15px;
  color: var(--vp-c-text-1);
  border-left: 3px solid var(--vp-c-brand-1);
}
.listen-range {
  font-weight: 400;
  color: var(--vp-c-text-2);
}
/* 与习题测试 / 听力训练页保持同一套卡片观感 */
.listen-card {
  margin-bottom: 6px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.set-title {font-size:15px;margin:20px 0 8px}
.section-label {display:block;margin-block:8px}
.clip-time {margin-left:auto;color:var(--vp-c-text-2);font-size:13px;font-variant-numeric:tabular-nums}
.listen-head {
  width:100%;text-align:left;padding:12px 16px;
  transition:background-color .18s,scale .18s;
  display: flex;
  align-items: center;
  gap: 8px;
}
.listen-head:hover {background:var(--vp-c-bg-soft)}
.listen-head:active {scale:.99}
.expanded .listen-title {color:var(--vp-c-brand-1)}
.listen-body {padding:0 16px 14px}
@media (prefers-reduced-motion:no-preference) {
  .listen-body {animation:listen-open .18s ease-out}
  @keyframes listen-open {from {opacity:0;transform:translateY(-3px)}}
}
.listen-no {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--vp-c-on-brand, #fff);
  background: var(--vp-c-brand-1);
  border-radius: 6px;
}
.listen-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.listen-player {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.play-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--vp-c-on-brand, #fff);
  background: var(--vp-c-brand-1);
  border: none;
  border-radius: 50%;
  cursor: pointer;
}
.play-btn.playing {
  background: var(--vp-c-brand-2, #5d5f5e);
}
.track {
  flex: 1;
  height: 6px;
  background: var(--vp-c-divider);
  border-radius: 3px;
  cursor: pointer;
  overflow: hidden;
}
.track:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}
.track-fill {
  height: 100%;
  width: 0;
  background: var(--vp-c-brand-1);
  border-radius: 3px;
}
.time {
  flex: none;
  font-size: 12px;
  color: var(--vp-c-text-2);
  font-variant-numeric: tabular-nums;
}
.listen-q {
  margin-top: 14px;
  padding: 12px 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-left: 3px solid var(--vp-c-brand-1);
  border-radius: 8px;
}
.q-label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--vp-c-brand-1);
}
.q-body {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.9;
  color: var(--vp-c-text-1);
  white-space: pre-wrap;
}
.listen-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.en {
  margin: 10px 0 0;
  padding: 10px 12px;
  font-size: 15px;
  line-height: 1.9;
  color: var(--vp-c-text-1);
  white-space: pre-wrap;
  background: var(--vp-c-bg);
  border-left: 3px solid var(--vp-c-divider);
  border-radius: 6px;
}
.en .sentence {
  display:inline;text-align:left;font:inherit;color:inherit;
  transition: color 0.18s ease, background-color 0.18s ease;
  border-radius: 3px;
  padding: 0 1px;
}
.en .sentence:hover,.en .sentence:focus-visible {text-decoration:underline}
.en .sentence-done {
  color: var(--vp-c-text-3);
}
.en .sentence-active {
  color: var(--vp-c-brand-1);
  background: rgba(76, 110, 245, 0.16);
}
/* 中文翻译与英文原文同一套逐句高亮 */
.zh .sentence {
  transition: color 0.18s ease, background-color 0.18s ease;
  border-radius: 3px;
  padding: 0 1px;
}
.zh .sentence-done {
  color: var(--vp-c-text-3);
}
.zh .sentence-active {
  color: var(--vp-c-brand-1);
  background: rgba(76, 110, 245, 0.16);
}
.zh-btn {
  padding: 5px 12px;
  font-size: 12px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  cursor: pointer;
}
.zh {
  margin: 10px 0 0;
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--vp-c-text-1);
  white-space: pre-wrap;
  background: var(--vp-c-bg);
  border-left: 3px solid var(--vp-c-brand-1);
  border-radius: 6px;
}

/* 中文翻译 / 英文原文 / 题目：限制高度，在框内滚动，
   避免一大段文字一次性撑满屏幕。短内容不浪费空间（max-height 而非固定 height）。 */
.listen-scroll {
  max-height: 200px;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* 右侧留一点内边距，避免滚动条压住文字 */
  padding-right: 14px;
  scrollbar-width: thin;
  scrollbar-color: var(--vp-c-text-3, #8d8f8d) transparent;
  /* 底部轻微渐隐，暗示下方还有内容；只在最末 12px 且降到 0.82，
     尽量不牺牲正文可读性 */
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 12px), rgba(0, 0, 0, 0.82));
  mask-image: linear-gradient(to bottom, #000 calc(100% - 12px), rgba(0, 0, 0, 0.82));
}
.listen-scroll::-webkit-scrollbar {
  width: 8px;
}
.listen-scroll::-webkit-scrollbar-track {
  background: var(--vp-c-bg-soft, #f4f4f2);
  border-radius: 4px;
}
.listen-scroll::-webkit-scrollbar-thumb {
  background: var(--vp-c-text-3, #8d8f8d);
  border-radius: 4px;
  opacity: 0.55;
}
/* 滚到底时取消渐隐，避免最后一行发灰 */
.listen-scroll.is-bottom {
  -webkit-mask-image: none;
  mask-image: none;
}
@media screen { .en.listen-scroll { max-height: 260px; } }
/* 手机端稍矮一点，给播放器留出更多空间 */
@media (max-width: 640px) {
  .listen-scroll { max-height: 160px; }
  .en.listen-scroll { max-height: 220px; }
}
/* 打印时展开全文，不截断内容 */
@media print {
  .listen-scroll {
    max-height: none !important;
    overflow: visible !important;
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
}
</style>
