import { ref } from 'vue'

// 底栏先响应已开始的导航，页面选中状态仍以实际路由为准。
export const pendingPage = ref(null)

// 只在真实学习页导航开始时并行加载目标组件，不等待页面入口下载后才开始。
// 不主动执行未选择的路由，也不触发题库访问；正常异步组件仍负责加载和报错。
export const loadQuiz = () => import('./Quiz.vue')
export const loadCpa = () => import('./CpaPractice.vue')
export const loadReading = () => import('./Reading.vue')
export const loadListening = () => import('./Listening.vue')
const studyModules = {
  '/quiz.html': loadQuiz,
  '/cpa-practice.html': loadCpa,
  '/reading.html': loadReading,
  '/listening.html': loadListening
}
export function beginStudyNavigation(pathname, withBase) {
  const load = Object.entries(studyModules).find(([path]) => withBase(path) === pathname)?.[1]
  // 浏览器模块映射会合并同 URL 的真正 import，正常组件加载器仍独立接收错误。
  if (load) void load().catch(() => {})
}
