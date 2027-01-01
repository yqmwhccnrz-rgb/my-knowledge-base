<script setup>
import LoadingIndicator from './LoadingIndicator.vue'
import { useProgress } from './studyProgress.js'
import { readData, useDataLoad } from './useDataLoad.js'
import { englishFilters, englishPosition, restoreEnglishItem } from './english-progress.js'
import { englishWordCount, writingRequirements, writingWordRange, writingPlaceholder } from './writing-requirements.js'
import { ref, reactive, watch, computed, defineAsyncComponent } from 'vue'
const Dictation = defineAsyncComponent(() => import('./Dictation.vue'))

const phrases = ref([])
const readings = ref([])
const writings = ref([])
const translations = ref([])
const phrasebook = ref([])
const longsentences = ref([])

// 题型：phrase=词组填空，reading=短篇阅读，writing=写作练习，translation=翻译练习，phrasebook=词组短语（背诵）；难度：all / CET-4 / CET-6
const mode = ref('phrase')
const level = ref('all')

// 当前练习在对应列表中的下标，用于「换一组」
const idx = ref(0)
// 作答状态：phrase 用 { 空号: 选项字母 }，reading 用 { 题号: 选项下标 }
const answers = reactive({})
const submitted = ref(false)
// 写作/翻译为主观题：草稿文本与「对照参考」开关，不自动判分
const draft = ref('')
const revealed = ref(false)
// 草稿只写入已恢复的题目 ID，切换筛选或异步载入时不串到另一题。
let loadedId = null
// 词组短语背诵：recite=背诵模式（遮住中文与例句），pbRevealed 记录每条已揭晓的短语序号
const recite = ref(false)
const pbRevealed = reactive({})

const { ready, failed, retry: reloadData } = useDataLoad(async (scopeRead = readData, signal) => {
  if (!initialized) {
    const last = englishFilters(read('last', {repair:true}))
    mode.value = last.mode
    level.value = last.level
    save('last', last)
    initialized = true
  }
  if (mode.value === 'dictation') return
  const src = SRC[mode.value]
  if (!src.value.length) {
    const rows = await scopeRead('reading-' + mode.value)
    if (signal?.aborted) return
    src.value = rows
  }
  resume()
}, {reuseStudyData:true, navigationPage:'reading.html'})

let initialized = false
const SRC = { phrase: phrases, reading: readings, writing: writings, translation: translations, phrasebook: phrasebook, longsentence: longsentences }
const list = computed(() => {
  if (mode.value === 'dictation') return []
  const src = (SRC[mode.value] || phrases).value
  return level.value === 'all' ? src : src.filter((x) => x.level === level.value)
})
const current = computed(() => list.value[idx.value] || null)
const writeRequirements = computed(() => writingRequirements(mode.value === 'writing' ? current.value?.prompt : ''))
const writeWordRange = computed(() => writingWordRange(writeRequirements.value))

const { read, save, unavailable } = useProgress('english-v1', true)
const position = () => mode.value + ':' + level.value
function resume() {
  pick(englishPosition(read(position(), {repair:true}), list.value))
}
function persistCurrent() {
  if (loadedId !== null) save(loadedId, {
    draft: draft.value, answers, submitted: submitted.value, revealed: revealed.value
  })
}
watch([draft, answers, submitted, revealed], persistCurrent, { deep: true })

function pick(n) {
  persistCurrent()
  loadedId = null
  const len = list.value.length
  idx.value = len ? ((n % len) + len) % len : 0
  reset()
  if (current.value) {
    save('last', { mode: mode.value, level: level.value })
    save(position(), current.value.id)
    loadedId = current.value.id
    const saved = read(loadedId, {repair:true})
    if (saved !== null) {
      const restored = restoreEnglishItem(saved, mode.value, current.value)
      draft.value = restored.draft
      submitted.value = restored.submitted
      revealed.value = restored.revealed
      Object.assign(answers, restored.answers)
      persistCurrent()
    }
  }
  // 词组短语背诵：切换分组时重置「已揭晓」与统计
  for (const k of Object.keys(pbRevealed)) delete pbRevealed[k]
}
function next() { pick(idx.value + 1) }
function prev() { pick(idx.value - 1) }
// 随机换题：从当前板块 + 当前难度过滤后的题库里随机抽一题；
// 题库多于 1 题时避免抽到当前这一题，抽到后沿用 pick 的逻辑恢复作答。
function randomPick() {
  const len = list.value.length
  if (len < 2) { pick(0); return }
  let n = idx.value
  while (n === idx.value) n = Math.floor(Math.random() * len)
  pick(n)
}

function switchMode(m) {
  if (mode.value === m) return
  persistCurrent()
  loadedId = null
  mode.value = m
  save('last', { mode: m, level: level.value })
  ready.value = false
  reloadData()
}
function onLevel() { resume() }

function submit() { submitted.value = true }
function reset() {
  submitted.value = false
  revealed.value = false
  draft.value = ''
  for (const k of Object.keys(answers)) delete answers[k]
}

// 主观题（写作/翻译）字数统计：写作按英文单词数，翻译按中文字符数加英文单词数
function draftWords() {
  const t = draft.value.trim()
  if (!t) return 0
  const en = englishWordCount(t)
  if (mode.value !== 'translation') return en
  const zh = t.match(/[\u4e00-\u9fff]/g)?.length || 0
  return zh + en
}
const MODE_NAME = { phrase: '词组填空', reading: '短篇阅读', writing: '写作练习', translation: '翻译练习', phrasebook: '词组短语', longsentence: '长难句测试', dictation: '听写训练' }

// ---------- 词组短语（背诵） ----------
// 背诵模式下遮住中文释义与例句；某条揭晓后（pbRevealed[i]）则显示该条完整内容
function pbHidden(i) {
  return recite.value && !pbRevealed[i]
}
function pbToggle(i) {
  if (!recite.value) return
  pbRevealed[i] = !pbRevealed[i]
}
function pbRevealAll() {
  const n = current.value ? current.value.items.length : 0
  for (let i = 0; i < n; i++) pbRevealed[i] = true
}
function pbHideAll() {
  for (const k of Object.keys(pbRevealed)) delete pbRevealed[k]
}
const pbRevealedCount = computed(() => Object.values(pbRevealed).filter(Boolean).length)

// ---------- 词组填空 ----------
const blanks = computed(() => {
  if (!current.value || mode.value !== 'phrase') return []
  return Object.keys(current.value.answers).map(Number).sort((a, b) => a - b)
})
function bankMap(item) {
  const m = {}
  for (const b of item.bank) m[b.key] = b
  return m
}
function blankRight(item, n) {
  return submitted.value && answers[n] === item.answers[n]
}
function phraseAnswered() {
  return blanks.value.every((n) => answers[n] !== undefined)
}
function phraseScore(item) {
  return blanks.value.filter((n) => answers[n] === item.answers[n]).length
}
// 把 passage 里的 {1}{2} 拆成文本段与空格段
function segments(text) {
  return text.split(/(\{\d+\})/).map((s) => {
    const m = /^\{(\d+)\}$/.exec(s)
    return m ? { blank: Number(m[1]) } : { text: s }
  })
}

// ---------- 短篇阅读 ----------
function readingAnswered(item) {
  return item.questions.every((_, j) => answers[j] !== undefined)
}
function readingScore(item) {
  return item.questions.filter((q, j) => answers[j] === q.answer).length
}
function letter(k) { return String.fromCharCode(65 + k) }
const QTYPE = { detail: '细节理解', inference: '推理判断', vocab: '词义猜测', main: '主旨大意', attitude: '观点态度' }
</script>

<template>
  <div class="rd">
    <!-- 筛选栏 -->
    <div v-if="ready || failed" class="rd-bar">
      <!-- 普通按钮组：当前选择用 aria-pressed 表达，避免不完整的 tab 语义 -->
      <div class="rd-tabs">
        <button type="button" :class="{ on: mode === 'phrase' }" :aria-pressed="mode === 'phrase'" @click="switchMode('phrase')">词组填空</button>
        <button type="button" :class="{ on: mode === 'phrasebook' }" :aria-pressed="mode === 'phrasebook'" @click="switchMode('phrasebook')">词组短语</button>
        <button type="button" :class="{ on: mode === 'reading' }" :aria-pressed="mode === 'reading'" @click="switchMode('reading')">短篇阅读</button>
        <button type="button" :class="{ on: mode === 'longsentence' }" :aria-pressed="mode === 'longsentence'" @click="switchMode('longsentence')">长难句测试</button>
        <button type="button" :class="{ on: mode === 'writing' }" :aria-pressed="mode === 'writing'" @click="switchMode('writing')">写作练习</button>
        <button type="button" :class="{ on: mode === 'translation' }" :aria-pressed="mode === 'translation'" @click="switchMode('translation')">翻译练习</button>
        <button type="button" :class="{ on: mode === 'dictation' }" :aria-pressed="mode === 'dictation'" @click="switchMode('dictation')">听写训练</button>
      </div>
      <template v-if="mode !== 'dictation'">
      <label class="rd-level">
        难度
        <select v-model="level" @change="onLevel">
          <option value="all">全部</option>
          <option value="CET-4">英语四级 CET-4</option>
          <option value="CET-6">英语六级 CET-6</option>
        </select>
      </label>
      <div class="rd-nav">
        <button class="rd-btn random" type="button" :disabled="list.length < 2" title="从当前板块随机抽一题" @click="randomPick">随机换题</button>
        <button class="rd-btn" type="button" :disabled="list.length < 2" @click="prev">‹ 上一组</button>
        <span class="rd-pos">{{ list.length ? idx + 1 : 0 }} / {{ list.length }}</span>
        <button class="rd-btn" type="button" :disabled="list.length < 2" @click="next">下一组 ›</button>
      </div>
      </template>
    </div>

    <p v-if="unavailable" role="status">本地存储不可用，请及时复制草稿。</p>
    <Dictation v-if="mode === 'dictation'" />
    <template v-else>
    <p v-if="failed" role="alert">加载失败，请检查网络后<button type="button" @click="reloadData">重试</button></p>
    <p v-else-if="!ready" class="rd-tip" role="status"><LoadingIndicator label="题库加载中，请稍候…" /></p>
    <p v-else-if="!current" class="rd-tip">该难度下暂无题目，请切换难度或题型。</p>

    <template v-else>
      <!-- 说明条 -->
      <p class="rd-tip">
        <strong>{{ MODE_NAME[mode] }}</strong>
        · <span class="rd-badge" :class="current.level === 'CET-6' ? 'c6' : 'c4'">{{ current.level }}</span>
        · {{ current.topic }} · 共 {{ list.length }} {{ mode === 'phrase' ? '段' : mode === 'reading' ? '篇' : mode === 'phrasebook' ? '组' : '题' }}
        <span v-if="mode === 'phrase'"> · 本段 {{ blanks.length }} 空</span>
        <span v-else-if="mode === 'reading'"> · 本篇 {{ current.questions.length }} 题 · 约 {{ current.passage.split(' ').length }} 词</span>
        <span v-else-if="mode === 'phrasebook'"> · 本组 {{ current.items.length }} 个短语</span>
        <template v-else-if="mode === 'writing'">
          <span v-if="writeRequirements.minutes !== null"> · 题目用时 {{ writeRequirements.minutes }} 分钟</span>
          <span v-if="writeWordRange"> · 字数要求 {{ writeWordRange }}</span>
        </template>
        <span v-else> · 建议用时 5 分钟</span>
      </p>

      <!-- ============ 词组填空 ============ -->
      <div v-if="mode === 'phrase'" class="rd-card">
        <h2 class="rd-title">{{ current.title }}</h2>
        <p class="rd-hint">从下方词组库中选择合适的词组填入空格（填字母即可，部分词组可重复使用）。</p>

        <div class="rd-passage">
          <template v-for="(seg, si) in segments(current.passage)" :key="si">
            <span v-if="seg.text !== undefined">{{ seg.text }}</span>
            <select
              v-else
              class="rd-blank"
              :class="{
                ok: submitted && blankRight(current, seg.blank),
                bad: submitted && !blankRight(current, seg.blank)
              }"
              :aria-label="`第 ${seg.blank} 空`"
              :disabled="submitted"
              :value="answers[seg.blank] || ''"
              @change="answers[seg.blank] = $event.target.value || undefined"
            >
              <option value="" disabled>__{{ seg.blank }}__</option>
              <option v-for="b in current.bank" :key="b.key" :value="b.key">{{ b.key }}. {{ b.en }}</option>
            </select>
          </template>
        </div>

        <div class="rd-bank">
          <div class="rd-bank-t">词组库 Word Bank</div>
          <div class="rd-bank-list">
            <span v-for="b in current.bank" :key="b.key" class="rd-bank-item">
              <b>{{ b.key }}.</b> {{ b.en }}
              <em v-if="submitted"> {{ b.zh }}</em>
            </span>
          </div>
          <p v-if="!submitted" class="rd-bank-note">作答时不显示中文释义，提交后统一揭晓。</p>
        </div>

        <div v-if="submitted" class="rd-score">
          本段答对 <strong>{{ phraseScore(current) }}</strong> / {{ blanks.length }} 空
        </div>
        <div v-if="submitted" class="rd-explains">
          <div v-for="n in blanks" :key="n" class="rd-explain" :class="blankRight(current, n) ? 'ok' : 'bad'">
            <span class="rd-ex-no">{{ n }}</span>
            <div>
              <strong>{{ blankRight(current, n) ? '正确' : '答错' }}</strong>
              · 答案 {{ current.answers[n] }}. {{ bankMap(current)[current.answers[n]].en }}
              <span class="rd-zh">{{ bankMap(current)[current.answers[n]].zh }}</span>
              <p>{{ current.explain[n] }}</p>
            </div>
          </div>
        </div>

        <div class="rd-footer">
          <button v-if="!submitted" class="rd-btn primary" type="button" :disabled="!phraseAnswered()" @click="submit">
            提交判分
          </button>
          <template v-else>
            <button class="rd-btn" type="button" @click="reset">重做本段</button>
            <button class="rd-btn primary" type="button" @click="next">下一组 ›</button>
          </template>
          <span v-if="!submitted && !phraseAnswered()" class="rd-foot-hint">请填完所有空格</span>
        </div>
      </div>

      <!-- ============ 词组短语（背诵） ============ -->
      <div v-else-if="mode === 'phrasebook'" class="rd-card">
        <div class="rd-pb-head">
          <div>
            <h2 class="rd-title">{{ current.title }}</h2>
            <p class="rd-hint">看英文 → 想中文与用法 → 点开核对。开启「背诵模式」会遮住中文释义与例句，逐条回想后再揭晓。</p>
          </div>
          <label class="rd-pb-switch">
            <input type="checkbox" v-model="recite" @change="pbHideAll" />
            <span>背诵模式</span>
          </label>
        </div>

        <div class="rd-pb-list">
          <div
            v-for="(it, i) in current.items"
            :key="i"
            class="rd-pb-item"
            :class="{ hidden: pbHidden(i), clickable: recite }"
            @click="pbToggle(i)"
          >
            <div class="rd-pb-main">
              <span class="rd-pb-no">{{ i + 1 }}</span>
              <span class="rd-pb-en">{{ it.en }}</span>
              <span class="rd-pb-zh">{{ it.zh }}</span>
            </div>
            <div class="rd-pb-eg">
              <p class="rd-pb-eg-en">{{ it.eg }}</p>
              <p class="rd-pb-eg-zh">{{ it.egz }}</p>
            </div>
          </div>
        </div>

        <div v-if="recite" class="rd-footer">
          <button class="rd-btn" type="button" @click="pbRevealAll">全部揭晓</button>
          <button class="rd-btn" type="button" @click="pbHideAll">全部遮住</button>
          <span class="rd-foot-hint">已揭晓 {{ pbRevealedCount }} / {{ current.items.length }} · 点击任意短语可单独揭晓或遮住</span>
        </div>
      </div>

      <!-- ============ 短篇阅读 ============ -->
      <div v-else-if="mode === 'reading'" class="rd-card">
        <h2 class="rd-title">{{ current.title }}</h2>
        <p class="rd-hint">先通读短文，再回答后面的选择题。</p>

        <div class="rd-article" lang="en">{{ current.passage }}</div>

        <details v-if="current.glossary && current.glossary.length" class="rd-gloss">
          <summary>生词注释（{{ current.glossary.length }}）</summary>
          <div class="rd-gloss-list">
            <span v-for="(g, gi) in current.glossary" :key="gi"><b>{{ g.en }}</b> {{ g.zh }}</span>
          </div>
        </details>

        <div v-for="(q, j) in current.questions" :key="j" class="rd-q">
          <div class="rd-q-head">
            <span class="rd-no">{{ j + 1 }}</span>
            <span class="rd-qtype">{{ QTYPE[q.type] || '阅读理解' }}</span>
            <p class="rd-q-text">{{ q.q }}</p>
          </div>
          <div class="rd-options">
            <label
              v-for="(opt, k) in q.options"
              :key="k"
              :class="{
                ok: submitted && k === q.answer,
                bad: submitted && answers[j] === k && k !== q.answer,
                dim: submitted && k !== q.answer && answers[j] !== k
              }"
            >
              <input
                type="radio"
                :name="`rd-${current.id}-${j}`"
                :value="k"
                :checked="answers[j] === k"
                :disabled="submitted"
                @change="answers[j] = k"
              />
              <span>{{ letter(k) }}. {{ opt }}</span>
            </label>
          </div>
          <div v-if="submitted" class="rd-q-result" :class="answers[j] === q.answer ? 'ok' : 'bad'">
            <strong>{{ answers[j] === q.answer ? '答对了' : '答错了' }}</strong>
            正确答案 {{ letter(q.answer) }} · {{ q.explain }}
          </div>
        </div>

        <div v-if="submitted" class="rd-score">
          本篇答对 <strong>{{ readingScore(current) }}</strong> / {{ current.questions.length }} 题
        </div>

        <div class="rd-footer">
          <button v-if="!submitted" class="rd-btn primary" type="button" :disabled="!readingAnswered(current)" @click="submit">
            提交判分
          </button>
          <template v-else>
            <button class="rd-btn" type="button" @click="reset">重做本篇</button>
            <button class="rd-btn primary" type="button" @click="next">下一篇 ›</button>
          </template>
          <span v-if="!submitted && !readingAnswered(current)" class="rd-foot-hint">请完成所有题目</span>
        </div>
      </div>

      <!-- ============ 长难句测试 ============ -->
      <div v-else-if="mode === 'longsentence'" class="rd-card">
        <h2 class="rd-title">{{ current.title || current.topic }}</h2>
        <p class="rd-hint">先自己圈出主干、判断从句与修饰成分并口译全句，想好后再点「显示答案」对照。</p>

        <div class="rd-source ls-sentence">{{ current.sentence }}</div>

        <div class="rd-footer">
          <button v-if="!revealed" class="rd-btn primary" type="button" @click="revealed = true">
            显示答案
          </button>
          <template v-else>
            <button class="rd-btn" type="button" @click="revealed = false">收起答案</button>
            <button class="rd-btn primary" type="button" @click="next">下一句 ›</button>
          </template>
        </div>

        <div v-if="revealed" class="rd-ref">
          <div class="rd-ref-t">结构拆解 Structure</div>
          <ol class="rd-outline">
            <li v-for="(s, si) in current.structure" :key="si">{{ s }}</li>
          </ol>
          <div class="rd-ref-t" style="margin-top:12px">语法难点 Key Points</div>
          <ol class="rd-outline">
            <li v-for="(pt, pi) in current.points" :key="pi">{{ pt }}</li>
          </ol>
          <div class="rd-ref-t" style="margin-top:12px">参考译文 Translation</div>
          <div class="rd-article">{{ current.translation }}</div>
        </div>
      </div>

      <!-- ============ 写作练习 ============ -->
      <div v-else-if="mode === 'writing'" class="rd-card">
        <h2 class="rd-title">{{ current.title }}</h2>
        <p class="rd-hint">先审题列提纲，再在下方按题目要求完成写作；写完可对照思路提纲与参考范文自查。</p>

        <div class="rd-prompt">{{ current.prompt }}</div>
        <p v-if="current.promptZh" class="rd-prompt-zh">题意：{{ current.promptZh }}</p>

        <details class="rd-gloss">
          <summary>写作思路提纲（{{ current.outline.length }} 条）</summary>
          <ol class="rd-outline">
            <li v-for="(o, oi) in current.outline" :key="oi">{{ o }}</li>
          </ol>
        </details>

        <div class="rd-write">
          <div class="rd-write-head">
            <span>我的作文</span>
            <span class="rd-count">已写约 {{ draftWords() }} 词</span>
          </div>
          <textarea
            v-model="draft"
            class="rd-textarea"
            rows="10"
            :placeholder="writingPlaceholder(writeRequirements)"
          ></textarea>
        </div>

        <div class="rd-footer">
          <button v-if="!revealed" class="rd-btn primary" type="button" :disabled="!draft.trim()" @click="revealed = true">
            写完，对照参考
          </button>
          <template v-else>
            <button class="rd-btn" type="button" @click="revealed = false">收起参考</button>
            <button class="rd-btn primary" type="button" @click="next">下一题 ›</button>
          </template>
          <span v-if="!revealed && !draft.trim()" class="rd-foot-hint">先写几句再对照参考</span>
        </div>

        <div v-if="revealed" class="rd-ref">
          <div class="rd-ref-t">参考范文 Model Essay</div>
          <div class="rd-article" lang="en">{{ current.model }}</div>
          <div class="rd-bank">
            <div class="rd-bank-t">亮点表达 Expressions</div>
            <div class="rd-bank-list">
              <span v-for="(e, ei) in current.expressions" :key="ei" class="rd-bank-item">
                <b>{{ e.en }}</b> <em>{{ e.zh }}</em>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- ============ 翻译练习 ============ -->
      <div v-else class="rd-card">
        <h2 class="rd-title">{{ current.title }}</h2>
        <p class="rd-hint">将下面的中文段落译成英文（2–3 句）；可先查看关键词组提示，再对照参考译文与考点。</p>

        <div class="rd-source">{{ current.source }}</div>

        <details class="rd-gloss" open>
          <summary>关键词组提示（{{ current.hints.length }}）</summary>
          <div class="rd-gloss-list">
            <span v-for="(h, hi) in current.hints" :key="hi"><b>{{ h.zh }}</b> {{ h.en }}</span>
          </div>
        </details>

        <div class="rd-write">
          <div class="rd-write-head">
            <span>我的译文</span>
            <span class="rd-count">已写约 {{ draftWords() }} 字</span>
          </div>
          <textarea
            v-model="draft"
            class="rd-textarea"
            rows="6"
            placeholder="在这里写下你的英文译文…"
          ></textarea>
        </div>

        <div class="rd-footer">
          <button v-if="!revealed" class="rd-btn primary" type="button" :disabled="!draft.trim()" @click="revealed = true">
            译完，对照参考
          </button>
          <template v-else>
            <button class="rd-btn" type="button" @click="revealed = false">收起参考</button>
            <button class="rd-btn primary" type="button" @click="next">下一题 ›</button>
          </template>
          <span v-if="!revealed && !draft.trim()" class="rd-foot-hint">先译出来再对照参考</span>
        </div>

        <div v-if="revealed" class="rd-ref">
          <div class="rd-ref-t">参考译文 Reference Translation</div>
          <div class="rd-article">{{ current.ref }}</div>
          <div class="rd-bank">
            <div class="rd-bank-t">考点点拨 Key Points</div>
            <ol class="rd-outline">
              <li v-for="(p, pi) in current.points" :key="pi">{{ p }}</li>
            </ol>
          </div>
        </div>
      </div>
    </template>
    </template>
  </div>
</template>

<style scoped>
.rd { margin-top: 24px; }
.rd-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px;
  padding: 12px 16px; background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider, rgba(0,0,0,.085)); border-radius: 12px;
}
.rd-tabs { display: inline-flex; border: 1px solid var(--vp-c-divider); border-radius: 9px; overflow: hidden; background: var(--vp-c-bg, #fff); }
.rd-tabs button {
  padding: 7px 12px; font-size: 13px; cursor: pointer; border: none;
  background: transparent; color: var(--vp-c-text-2, #626463);
  transition: background .15s, color .15s;
}
.rd-tabs button:hover:not(.on) { color: var(--vp-c-text-1); background: var(--vp-c-bg-soft); }
.rd-tabs button + button { border-left: 1px solid var(--vp-c-divider); }
.rd-tabs button.on { background: var(--vp-c-brand-1, #3f403f); color: var(--vp-c-on-brand, #fff); font-weight: 600; }
@media (max-width: 767px) {
  .rd-bar { padding-inline: 8px; }
  .rd-tabs { display: grid; grid-template-columns: repeat(12, 1fr); width: 100%; }
  .rd-tabs button { grid-column: span 3; padding: 9px 0; white-space: nowrap; font-size: clamp(12px, 3.4vw, 13px); }
  .rd-tabs button:nth-child(n+5) { grid-column: span 4; border-top: 1px solid var(--vp-c-divider); }
  .rd-tabs button:nth-child(5) { border-left: 0; }
}
.rd-level { font-size: 13px; color: var(--vp-c-text-2); }
.rd-level select {
  margin-left: 8px; padding: 6px 10px; font-size: 13px;
  color: var(--vp-c-text-1); background: var(--vp-c-bg, #fff);
  border: 1px solid var(--vp-c-divider); border-radius: 6px;
}
.rd-nav { margin-left: auto; display: flex; align-items: center; gap: 10px; }
.rd-pos { font-size: 13px; color: var(--vp-c-text-2); white-space: nowrap; }
.rd-btn {
  padding: 7px 14px; font-size: 13px; color: var(--vp-c-brand-1, #3f403f);
  background: var(--vp-c-bg, #fff); border: 1px solid var(--vp-c-brand-1, #3f403f);
  border-radius: 7px; cursor: pointer;
  transition: background .15s, color .15s, border-color .15s, opacity .15s;
}
.rd-btn:hover:not(:disabled) { color: var(--vp-c-on-brand, #fff); background: var(--vp-c-brand-1, #3f403f); }
/* 随机换题：强调但不过分抢眼，和顺序翻页按钮区分开 */
.rd-btn.random {
  color: var(--vp-c-brand-1, #3f403f);
  background: var(--vp-c-bg-soft, #f4f4f2);
  border-style: dashed;
}
.rd-btn.random:hover:not(:disabled) { background: var(--vp-c-brand-1, #3f403f); border-style: solid; color: var(--vp-c-on-brand, #fff); }
.rd-btn.primary { color: var(--vp-c-on-brand, #fff); background: var(--vp-c-brand-1, #3f403f); padding: 10px 20px; }
.rd-btn.primary:hover:not(:disabled) { background: var(--vp-c-brand-2, #5d5f5e); border-color: var(--vp-c-brand-2, #5d5f5e); }
.rd-btn:disabled { opacity: .45; cursor: not-allowed; }
.rd-tip { margin: 14px 0 18px; font-size: 13px; color: var(--vp-c-text-2); }
.rd-tip strong { color: var(--vp-c-text-1); }
.rd-badge {
  display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 11px;
  border: 1px solid var(--vp-c-divider);
}
.rd-badge.c4 { color: #2f6b4f; background: rgba(47,107,79,.08); border-color: rgba(47,107,79,.25); }
.rd-badge.c6 { color: #8a5a1f; background: rgba(138,90,31,.08); border-color: rgba(138,90,31,.25); }

.rd-card {
  padding: 20px 22px; background: var(--vp-c-bg, #fff);
  border: 1px solid var(--vp-c-divider); border-radius: 12px;
}
.rd-title { margin: 0 0 4px; font-size: 18px; font-weight: 650; color: var(--vp-c-text-1); }
.rd-hint { margin: 0 0 16px; font-size: 12.5px; color: var(--vp-c-text-3, #8d8f8d); }

.rd-passage {
  font-size: 15px; line-height: 2.15; color: var(--vp-c-text-1);
  padding: 16px 18px; background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider); border-radius: 10px;
}
.rd-blank {
  display: inline-block; margin: 0 3px; padding: 2px 6px; min-width: 92px;
  font-size: 13px; font-family: inherit; line-height: 1.6; vertical-align: baseline;
  color: var(--vp-c-text-1); background: var(--vp-c-bg, #fff);
  border: 1px solid var(--vp-c-brand-1, #3f403f); border-radius: 6px; cursor: pointer;
}
.rd-blank.ok { color: #2f6b4f; background: rgba(47,107,79,.10); border-color: #2f6b4f; }
.rd-blank.bad { color: #b23b3b; background: rgba(178,59,59,.10); border-color: #b23b3b; }
.rd-blank:disabled { cursor: default; opacity: 1; }
.rd-blank:hover:not(:disabled) { border-color: var(--vp-c-brand-2, #5d5f5e); }

.rd-bank { margin-top: 16px; }
.rd-bank-t { font-size: 12px; font-weight: 600; color: var(--vp-c-text-2); margin-bottom: 8px; letter-spacing: .02em; }
.rd-bank-list { display: flex; flex-wrap: wrap; gap: 8px; }
/* 词组库条目做成胶囊芯片：边界清晰、扫读更快，也不再出现大空档折行 */
.rd-bank-item {
  display: inline-flex; align-items: baseline; gap: 5px;
  padding: 4px 11px; font-size: 13px; color: var(--vp-c-text-1);
  background: var(--vp-c-bg, #fff);
  border: 1px solid var(--vp-c-divider); border-radius: 999px;
}
.rd-bank-item b { color: var(--vp-c-brand-1); font-weight: 650; }
.rd-bank-item em { color: var(--vp-c-text-2); font-style: normal; font-size: 12px; }
.rd-bank-note { margin: 8px 0 0; font-size: 11.5px; color: var(--vp-c-text-3); }

.rd-article:lang(en) {max-width:70ch;white-space:pre-line;overflow-wrap:anywhere}
.rd-article {
  font-size: 16px; line-height: 1.8; color: var(--vp-c-text-1);
  padding: 16px 18px; background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider); border-radius: 10px;
}
.rd-prompt {
  font-size: 16px; line-height: 1.8; color: var(--vp-c-text-1);
  padding: 14px 18px; background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider); border-left: 3px solid var(--vp-c-brand-1, #3f403f);
  border-radius: 10px; white-space: pre-line;
}
.rd-prompt-zh { margin: 10px 2px 0; font-size: 12.5px; color: var(--vp-c-text-2); }
.rd-source {
  font-size: 15.5px; line-height: 2.1; color: var(--vp-c-text-1);
  padding: 16px 18px; background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider); border-left: 3px solid var(--vp-c-brand-1, #3f403f);
  border-radius: 10px;
}
.ls-sentence { font-size: 16px; line-height: 2.2; letter-spacing: .01em; }
.rd-outline { margin: 10px 4px 4px; padding-left: 20px; font-size: 13px; line-height: 1.9; color: var(--vp-c-text-1); }
.rd-write { margin-top: 16px; }
.rd-write-head {
  display: flex; justify-content: space-between; align-items: baseline;
  margin-bottom: 8px; font-size: 12.5px; font-weight: 600; color: var(--vp-c-text-2);
}
.rd-count { font-weight: 400; color: var(--vp-c-text-3); }
.rd-textarea {
  width: 100%; padding: 12px 14px; font-size: 16px; line-height: 1.8;
  font-family: inherit; color: var(--vp-c-text-1);
  background: var(--vp-c-bg, #fff); border: 1px solid var(--vp-c-divider);
  border-radius: 10px; resize: vertical; outline: none;
}
.rd-textarea:focus { border-color: var(--vp-c-brand-1, #3f403f); }
.rd-ref { margin-top: 18px; }
.rd-ref-t { margin-bottom: 8px; font-size: 12.5px; font-weight: 600; color: var(--vp-c-brand-1, #3f403f); letter-spacing: .02em; }
.rd-gloss { margin: 12px 0 4px; font-size: 12.5px; color: var(--vp-c-text-2); }
.rd-gloss summary { cursor: pointer; }
.rd-gloss-list { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 0 2px; }
.rd-gloss-list span {
  display: inline-flex; align-items: baseline; gap: 5px;
  padding: 3px 11px; font-size: 12.5px; color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider); border-radius: 999px;
}
.rd-gloss-list b { color: var(--vp-c-text-1); }

.rd-q { margin-top: 22px; }
.rd-q-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
.rd-no {
  display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; border-radius: 50%; font-size: 12px; font-weight: 600;
  color: var(--vp-c-on-brand, #fff); background: var(--vp-c-brand-1, #3f403f); flex: none;
}
.rd-qtype { font-size: 11px; color: var(--vp-c-text-3); border: 1px solid var(--vp-c-divider); border-radius: 999px; padding: 1px 8px; }
.rd-q-text { flex: 1 1 100%; margin: 4px 0 8px; font-size: 14px; font-weight: 500; color: var(--vp-c-text-1); }
.rd-options { display: flex; flex-direction: column; gap: 6px; }
.rd-options label {
  display: flex; align-items: flex-start; gap: 8px; padding: 8px 12px;
  font-size: 13.5px; line-height: 1.6; color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-divider); border-radius: 8px; cursor: pointer;
  transition: background .15s, border-color .15s;
}
.rd-options label:hover { background: var(--vp-c-bg-soft); }
.rd-options input { margin-top: 4px; flex: none; }
.rd-options label.ok { background: rgba(47,107,79,.10); border-color: #2f6b4f; color: #2f6b4f; }
.rd-options label.bad { background: rgba(178,59,59,.10); border-color: #b23b3b; color: #b23b3b; }
.rd-options label.dim { opacity: .6; }
.rd-q-result { margin-top: 8px; padding: 8px 12px; font-size: 15px; line-height: 1.7; border-radius: 8px; }
.rd-q-result.ok { background: rgba(47,107,79,.08); color: #2f6b4f; }
.rd-q-result.bad { background: rgba(178,59,59,.08); color: #b23b3b; }

.rd-explains { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.rd-explain { display: flex; gap: 10px; padding: 10px 12px; font-size: 15px; line-height: 1.7; border-radius: 8px; }
.rd-explain.ok { background: rgba(47,107,79,.07); }
.rd-explain.bad { background: rgba(178,59,59,.07); }
.rd-ex-no { flex: none; width: 20px; height: 20px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; color: #fff; background: var(--vp-c-text-3); }
.rd-explain strong { color: var(--vp-c-text-1); }
.rd-explain p { margin: 2px 0 0; color: var(--vp-c-text-2); }
.rd-zh { color: var(--vp-c-text-2); }

.rd-score {
  margin-top: 18px; padding: 10px 14px; font-size: 14px; color: var(--vp-c-text-1);
  background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); border-radius: 8px;
}
.rd-score strong { color: var(--vp-c-brand-1); font-size: 17px; }
.rd-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 20px; }
.rd-foot-hint { font-size: 12px; color: var(--vp-c-text-3); }

/* ---------- 词组短语（背诵） ---------- */
.rd-pb-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; }
.rd-pb-head > div { flex: 1 1 260px; }
.rd-pb-switch {
  flex: none; display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 12px; font-size: 13px; color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-brand-1, #3f403f); border-radius: 999px;
  cursor: pointer; user-select: none; white-space: nowrap;
}
.rd-pb-switch input { accent-color: var(--vp-c-brand-1, #3f403f); cursor: pointer; }
.rd-pb-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
.rd-pb-item {
  padding: 12px 16px; border: 1px solid var(--vp-c-divider);
  border-radius: 10px; background: var(--vp-c-bg-soft, #f4f4f2);
  transition: background .15s, border-color .15s;
}
.rd-pb-item.clickable { cursor: pointer; }
.rd-pb-item.clickable:hover { border-color: var(--vp-c-brand-1, #3f403f); }
.rd-pb-main { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.rd-pb-no {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 20px; height: 20px; border-radius: 50%; font-size: 11px; font-weight: 600;
  color: #fff; background: var(--vp-c-text-3, #8d8f8d);
}
.rd-pb-en { font-size: 15.5px; font-weight: 650; color: var(--vp-c-brand-1, #3f403f); }
.rd-pb-zh { font-size: 13px; color: var(--vp-c-text-2); }
.rd-pb-eg { margin-top: 8px; }
.rd-pb-eg-en { margin: 0; font-size: 13px; line-height: 1.7; color: var(--vp-c-text-1); }
.rd-pb-eg-zh { margin: 2px 0 0; font-size: 12px; line-height: 1.7; color: var(--vp-c-text-3, #8d8f8d); }
/* 背诵模式：遮住中文释义与例句，用占位提示代替 */
.rd-pb-item.hidden .rd-pb-zh::after {
  content: '点击揭晓释义';
  font-size: 12px; color: var(--vp-c-text-3, #8d8f8d);
  padding: 1px 10px; border: 1px dashed var(--vp-c-divider); border-radius: 999px;
}
.rd-pb-item.hidden .rd-pb-zh { color: transparent; }
.rd-pb-item.hidden .rd-pb-eg { display: none; }

@media (max-width: 640px) {
  .rd-card { padding: 16px 14px; }
  .rd-nav { margin-left: 0; width: 100%; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
  .rd-passage, .rd-article { font-size: 16px; padding: 12px 13px; }
  .rd-blank { min-width: 76px; }
  .rd-pb-item { padding: 10px 12px; }
  .rd-pb-en { font-size: 14.5px; }
  .rd-pb-switch { align-self: flex-start; }
}
@media (max-width: 379px) {
  .rd-nav { gap: 4px; }
  .rd-nav .rd-btn { padding-inline: 4px; font-size: 12px; }
  .rd-pos { font-size: 12px; }
}
</style>
