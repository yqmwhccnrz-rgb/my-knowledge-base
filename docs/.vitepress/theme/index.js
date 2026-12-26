import DefaultTheme from 'vitepress/theme'
import { h, defineAsyncComponent } from 'vue'
import { useData } from 'vitepress'
import Quiz from './Quiz.vue'
const CpaPractice = defineAsyncComponent(() => import('./CpaPractice.vue'))
import Listening from './Listening.vue'
import Reading from './Reading.vue'
import LogoutButton from './LogoutButton.vue'
import LayoutFix from './LayoutFix.vue'
import ColumnResizer from './ColumnResizer.vue'
import OutlineToggle from './OutlineToggle.vue'
import FavoriteButton from './FavoriteButton.vue'
import ExportPdf from './ExportPdf.vue'
import InstallApp from './InstallApp.vue'
import Favorites from './Favorites.vue'
import StudyShell from './StudyShell.vue'
import HomeWorkbench from './HomeWorkbench.vue'
import Mistakes from './Mistakes.vue'
import KnowledgeGraph from './KnowledgeGraph.vue'
import KnowledgeSearch from './KnowledgeSearch.vue'
import Dashboard from './Dashboard.vue'
import RagQA from './RagQA.vue'
import LearningPath from './LearningPath.vue'
import Projects from './Projects.vue'
import './tokens.css'
import './custom.css'
import './glass.css'
import 'katex/dist/katex.min.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('Quiz', Quiz)
    app.component('CpaPractice', CpaPractice)
    app.component('Listening', Listening)
    app.component('Reading', Reading)
    app.component('Mistakes', Mistakes)
    app.component('KnowledgeGraph', KnowledgeGraph)
    app.component('KnowledgeSearch', KnowledgeSearch)
    app.component('Dashboard', Dashboard)
    app.component('RagQA', RagQA)
    app.component('LearningPath', LearningPath)
    app.component('Projects', Projects)
    app.component('FavoriteButton', FavoriteButton)
    app.component('InstallApp', InstallApp)
    app.component('Favorites', Favorites)
  },
  Layout: () => {
    const { frontmatter, page } = useData()
    return h(DefaultTheme.Layout, null, {
      'home-hero-after': () => h(HomeWorkbench, {cards: frontmatter.value.noteCards}),
      // 收藏与导出共用一个 flex 行，保证两个按钮高度、基线、间距完全一致
      'doc-top': () => h('div', { class: 'kb-doc-actions' }, [h(FavoriteButton), h(ExportPdf)]),
      // 左侧边栏顶部：收藏夹（VitePress 侧边栏槽位名为 sidebar-nav-before）
      'sidebar-nav-before': () => [h('div', {id:'kb-outline-slot'}), h(Favorites)],
      'aside-top': () => page.value.relativePath.startsWith('notes/')
        ? h(OutlineToggle, {key:page.value.relativePath, path:page.value.relativePath}) : null,
      'nav-bar-content-after': () => h(StudyShell),
      'nav-screen-content-after': () => h('div', {class:'kb-mobile-tools'}, [h(InstallApp), h(LogoutButton)]),
      'layout-bottom': () => [h(LayoutFix), h(ColumnResizer)]
    })
  }
}
