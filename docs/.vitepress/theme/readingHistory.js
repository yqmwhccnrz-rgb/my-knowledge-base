const KEY = 'kb-reading-history-v1'
const RESUME = 'kb-resume-location'

export function recentNotes() {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (Array.isArray(rows) && rows.length) return rows.filter(r => typeof r?.path === 'string').slice(0, 5)
    const last = localStorage.getItem('kb-last-note')
    return last ? [{ path: last }] : []
  } catch { return [] }
}

export function saveReading(row) {
  if (row.path === 'notes/overview.md') return
  try {
    const rows = [row, ...recentNotes().filter(r => r.path !== row.path)]
    localStorage.setItem(KEY, JSON.stringify(rows.slice(0, 5)))
    localStorage.setItem('kb-last-note', row.path)
  } catch { /* 浏览器禁用存储时仍允许正常阅读 */ }
}

// 只有从最近阅读进入才定位，普通链接与浏览器前进后退仍由 VitePress 处理。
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
