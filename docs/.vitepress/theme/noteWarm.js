// 只预取当前明确指向的笔记入口，不执行 JS、不解压正文、不持久化私有数据。
// 预取失败不污染 ESM module map；正常导航仍由 VitePress 负责加载和重试。
export function createNoteWarmer({ document, location, navigator, hashMap, withBase }) {
  let timer, pendingLink, disposed = false
  const warmed = new Map()
  const MAX = 12
  const DELAY = 160
  const cancel = () => { clearTimeout(timer); pendingLink = null }
  function resource(link) {
    if (!link || link.origin !== location.origin || link.pathname === location.pathname ||
        link.hasAttribute('download') || link.hasAttribute('target') || link.closest('.vp-raw') ||
        navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)) return null
    const id = link.pathname.match(/^\/notes\/([\w-]+)\.html$/)?.[1]
    if (!id || id === 'overview') return null
    const name = 'notes_' + id + '.md'
    const hash = hashMap()?.[name]
    return typeof hash === 'string' && /^[\w-]+$/.test(hash) ? withBase('/assets/' + name + '.' + hash + '.js') : null
  }
  function warm(url) {
    if (disposed || warmed.has(url)) return
    // 限制同文档试探次数，避免鼠标扫过目录时争抢真正导航的带宽。
    if (warmed.size >= MAX) return
    const link = document.createElement('link')
    if (!link.relList?.supports?.('prefetch')) return // 不支持预取时按正常点击加载，不额外请求
    link.rel = 'prefetch'
    link.as = 'script'
    link.href = url
    link.crossOrigin = 'anonymous'
    if ('fetchPriority' in link) link.fetchPriority = 'low'
    warmed.set(url, link)
    const finish = (ok) => {
      link.remove()
      if (!ok) warmed.delete(url)
    }
    link.addEventListener('load', () => finish(true), { once:true })
    link.addEventListener('error', () => finish(false), { once:true })
    document.head.append(link)
  }
  function intent(event) {
    // 触屏 tap 马上进入真实路由；不在 touch pointerdown/over 另发一次请求。
    const hovering = event.type === 'pointerover'
    if (hovering && !['mouse', 'pen'].includes(event.pointerType)) return cancel()
    const link = event.target?.closest?.('a[href]')
    const selector = hovering ? ':hover' : ':focus-visible'
    // iOS/Android 点击链接后可能留下模拟 :hover；focusin 仅代表实际键盘焦点才预取。
    if (!link?.matches(selector)) return cancel()
    if (link === pendingLink) return
    cancel()
    const url = resource(link)
    if (!url) return
    pendingLink = link
    timer = setTimeout(() => {
      pendingLink = null
      if (link.isConnected && link.matches(selector)) warm(url)
    }, DELAY)
  }
  function dispose() {
    disposed = true
    cancel()
    for (const link of warmed.values()) link.remove()
    warmed.clear()
  }
  return { intent, cancel, dispose }
}
