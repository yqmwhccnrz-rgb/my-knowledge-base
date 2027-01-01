<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useData } from 'vitepress'
import { chapterLoader } from './chapter-load.js'

const { page } = useData()
const hint = ref(false)
const preparing = ref(false)
const printError = ref(false)
let hintTimer = null
let savedTitle = ''
let folded = []
let fitted = []
let chapter = null
let excluded = []
let busy = false
let printMQ = null
let printLoader = null
function resumePrintRendering() {
  printLoader?.resumeRendering()
  printLoader = null
}

// 只在「笔记」页显示（docs/notes/*.md），首页/习题/听力页不显示
const isNote = computed(() => (page.value.relativePath || '').startsWith('notes/'))

// 打印时把页面标题换成笔记名：这样「另存为 PDF」默认文件名干净，页眉也显示笔记名
function cleanTitle() {
  if (savedTitle) return
  const root = chapter?.parentElement || document.querySelector('.vp-doc')
  if (!root) return
  printLoader = chapterLoader()
  printLoader?.pauseRendering()
  if (chapter) {
    let include = false
    for (const node of root.children) {
      if (node === chapter) include = true
      else if (include && node.tagName === 'H2') include = false
      if (!include) {
        node.classList.add('kb-print-omit')
        excluded.push(node)
      }
    }
  }
  folded = Array.from(root.querySelectorAll('details:is(.kb-reveal,.kb-index):not([open])'))
  folded = folded.filter(item => !item.closest('.kb-print-omit'))
  for (const item of folded) item.open = true
  // 按 KaTeX 不可拆分单元的 em 宽度计算纸上字号，避免使用手机屏宽。
  const sizes = new Map()
  for (const base of root.querySelectorAll('.katex-html > .katex-base')) {
    if (chapter && base.closest('.kb-print-omit')) continue
    const width = base.getBoundingClientRect().width
    if (width < 320) continue
    const em = width / parseFloat(getComputedStyle(base).fontSize)
    const formula = base.closest('.katex')
    const mm = formula.closest('td,th') ? 105 : formula.closest('li,blockquote,.custom-block,.study-case,.kb-sol') ? 137 : 166
    if (em * 4.5 > mm) sizes.set(formula, Math.min(sizes.get(formula) ?? Infinity, mm / em))
  }
  fitted = [...sizes.keys()]
  for (const [formula, size] of sizes) formula.style.setProperty('--kb-print-size', size + 'mm')
  savedTitle = document.title
  const t = (page.value.title || '笔记').replace(/[\\/:*?"<>|]/g, '').trim()
  document.title = chapter ? t + ' · ' + chapter.innerText.replace(/[★☆​]/g, '').trim() : t
  document.documentElement.style.setProperty('--kb-print-title', JSON.stringify(document.title))
}
function restoreTitle() {
  for (const node of excluded) node.classList.remove('kb-print-omit')
  excluded = []
  chapter = null
  if (!savedTitle) { resumePrintRendering(); return }
  for (const item of folded) item.open = false
  folded = []
  for (const formula of fitted) formula.style.removeProperty('--kb-print-size')
  fitted = []
  document.documentElement.style.removeProperty('--kb-print-title')
  document.title = savedTitle
  savedTitle = ''
  resumePrintRendering()
}
function onPrintChange(e) {
  if (e.matches) cleanTitle()
  else restoreTitle()
}
function showHint(ms = 15000) {
  hint.value = true
  clearTimeout(hintTimer)
  hintTimer = setTimeout(() => { hint.value = false }, ms)
}

// 打印对话框关闭后再提示一次——打印时页面被遮住，用户很可能没看到点击时的提示
function onAfterPrint() {
  restoreTitle()
  showHint(12000)
}

// 打印前确保所有矢量插图已解码，避免 PDF 中出现空白图
async function waitForImages() {
  const imgs = Array.from(document.querySelectorAll('.vp-doc img'))
  await Promise.all(imgs.map((img) => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve()
    if (typeof img.decode === 'function') return img.decode().catch(() => {})
    return new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true })
      img.addEventListener('error', resolve, { once: true })
    })
  }))
}

async function exportPdf() {
  if (busy) return
  busy = true
  preparing.value = true
  printError.value = false
  const path = page.value.relativePath
  try {
    const loader = chapterLoader()
    if (loader) {
      const ready = chapter ? await loader.loadId(chapter.id) : await loader.loadAll()
      if (path !== page.value.relativePath) return
      if (!ready) {
        printError.value = true
        return
      }
    }
    if (path !== page.value.relativePath) return
    showHint()
    await waitForImages()
    cleanTitle()
    await document.fonts.ready
    window.print()
  } catch {
    printError.value = true
  } finally {
    // 失败不会打开不完整打印对话框；清理当前章选择，允许明确重试。
    if (printError.value) restoreTitle()
    busy = false
    preparing.value = false
  }
}

function printChapter(event) {
  const button = event.target.closest('.kb-end [data-print-chapter]')
  if (!button || busy) return
  chapter = document.getElementById(button.dataset.printChapter)
  if (chapter) exportPdf()
}

onMounted(() => {
  document.addEventListener('click', printChapter)
  window.addEventListener('beforeprint', cleanTitle)
  window.addEventListener('afterprint', onAfterPrint)
  printMQ = window.matchMedia && window.matchMedia('print')
  if (printMQ && printMQ.addEventListener) printMQ.addEventListener('change', onPrintChange)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', printChapter)
  window.removeEventListener('beforeprint', cleanTitle)
  window.removeEventListener('afterprint', onAfterPrint)
  if (printMQ && printMQ.removeEventListener) printMQ.removeEventListener('change', onPrintChange)
  clearTimeout(hintTimer)
  restoreTitle()
})
// 切到别的笔记时重置标题标记，VitePress 会自行更新 document.title
watch(() => page.value.relativePath, () => {
  resumePrintRendering()
  savedTitle = ''
  folded = []
  fitted = []
  chapter = null
  excluded = []
  if (typeof document !== 'undefined') document.documentElement.style.removeProperty('--kb-print-title')
})
</script>

<template>
  <!-- 多根片段：按钮与提示条直接成为外层 .kb-doc-actions 的 flex 项，
       与「收藏」按钮共享同一基线行，避免嵌套容器导致错位 -->
  <template v-if="isNote">
    <button
      class="kb-export-btn"
      type="button"
      @click="exportPdf"
      :disabled="preparing"
      title="A4 打印讲义或另存为 PDF"
    >
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 9V2h12v7" />
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <rect x="6" y="14" width="12" height="8" rx="1" />
      </svg>
      {{ preparing ? '准备打印…' : '导出 PDF' }}
    </button>
    <span v-if="printError" class="kb-export-hint" role="alert">内容未加载完整，请检查网络后重新打印。</span>
    <span v-else-if="hint" class="kb-export-hint" role="status">
      选择 <b>A4、默认缩放</b>，可另存为 PDF。双面打印选长边翻转。目录和解析自动展开。
    </span>
  </template>
</template>

<style scoped>
.kb-export-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  /* 尺寸交给外层 .kb-doc-actions 统一，与「收藏」按钮完全一致 */
  margin: 0;
  height: 32px;
  box-sizing: border-box;
  padding: 0 14px;
  font-size: 13px;
  line-height: 1;
  color: var(--vp-c-brand-1, #3f403f);
  background: var(--vp-c-default-soft, #f4f4f2);
  border: 1px solid var(--vp-c-brand-1, #3f403f);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}
.kb-export-btn:hover {
  background: var(--vp-c-brand-1, #3f403f);
  color: var(--vp-c-on-brand, #fff);
}
.kb-export-hint {
  /* 提示条占满整行，自动换到按钮下方，不挤歪按钮行 */
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--vp-c-text-2, #626463);
  background: var(--vp-c-bg-soft, #f4f4f2);
  border: 1px solid var(--vp-c-divider, rgba(0,0,0,0.085));
  border-radius: 8px;
  padding: 6px 10px;
}
.kb-export-hint b {
  color: var(--vp-c-brand-1, #3f403f);
}
</style>
