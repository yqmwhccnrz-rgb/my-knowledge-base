// 仅真实导航选择的页面才会执行。存储只读，不修复、不保存，不推测未明确选择的单科。
import { englishFilters } from './english-progress.js'
import { wantsGeneralIndex } from './quiz-progress.js'

function stored(storage, key) {
  try { return JSON.parse(storage().getItem(key)) }
  catch { return null }
}
export function initialNavigationData(url, withBase) {
  if (url.pathname === withBase('/quiz.html')) {
    const last = stored(() => sessionStorage, 'quiz-v1:filters' + url.search)
    return wantsGeneralIndex(last, url.searchParams.get('subject'))
      ? ['subjects', 'questions-general-index'] : ['subjects']
  }
  if (url.pathname === withBase('/cpa-practice.html')) return ['subjects','questions-cpa-index']
  if (url.pathname === withBase('/listening.html')) return ['listening-index']
  if (url.pathname === withBase('/reading.html')) {
    const {mode} = englishFilters(stored(() => localStorage, 'english-v1:last'))
    return [mode === 'dictation' ? 'dictation' : 'reading-' + mode]
  }
  return []
}
