import { cleanHeading } from './courseGroups.js'

function cleanRow(row) {
  return row.title ? { ...row, title: cleanHeading(row.title) } : row
}

const KEY = 'kb-reading-history-v1'
const RESUME = 'kb-resume-location'

export function recentNotes() {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (Array.isArray(rows) && rows.length) return rows.filter(r => typeof r?.path === 'string').slice(0, 25).map(cleanRow)
    const last = localStorage.getItem('kb-last-note')
    return last ? [{ path: last }] : []
  } catch { return [] }
}

export function saveReading(row) {
  if (row.path === 'notes/overview.md') return
  try {
    const history = recentNotes()
    const previous = history.find(r => r.path === row.path)
    // 打开旧笔记的开篇时保留上次章节、段落和展开状态，但刷新最近阅读顺序。
    const location = previous?.id && (!row.id || row.id === '全书目录') ? previous : row
    const rows = [{...location, time: Date.now()}, ...history.filter(r => r.path !== row.path)]
    localStorage.setItem(KEY, JSON.stringify(rows.slice(0, 25)))
    localStorage.setItem('kb-last-note', row.path)
  } catch { /* 浏览器禁用存储时仍允许正常阅读 */ }
}

// 最近阅读及同页阅读模式切换才传递位置，普通链接与浏览器前进后退仍由 VitePress 处理。
export function requestResume(event, row) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  try { sessionStorage.setItem(RESUME, JSON.stringify({...row, time: Date.now()})) } catch {}
}

export function takeResume(path) {
  try {
    const row = JSON.parse(sessionStorage.getItem(RESUME))
    sessionStorage.removeItem(RESUME)
    if (row?.path === path && Date.now() - row.time < 30000) return row
  } catch {}
}

// 站内收藏接口按整篇笔记存储。章节书签仅保存在当前浏览器，避免同一篇内互相覆盖。
const BOOKMARKS = 'kb-section-bookmarks-v1'
export function sectionBookmarks() {
  try {
    const rows = JSON.parse(localStorage.getItem(BOOKMARKS))
    return Array.isArray(rows) ? rows.filter(r => r?.path && r.id && r.title).map(cleanRow) : []
  } catch { return [] }
}

export function toggleBookmark(row) {
  const rows = sectionBookmarks()
  const index = rows.findIndex(item => item.path === row.path && item.id === row.id)
  if (index < 0) rows.unshift(row)
  else rows.splice(index, 1)
  try {
    localStorage.setItem(BOOKMARKS, JSON.stringify(rows))
    return rows
  } catch { return null }
}
