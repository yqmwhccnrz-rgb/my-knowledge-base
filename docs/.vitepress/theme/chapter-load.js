// 按章静态片段加载：标题始终在 DOM、内容只在靠近视区或明确请求时插入原位置。
// 不持久化任何用户正文。缓存有上限，页面离开后不会更新过期 DOM。
import { inflateSync } from 'fflate'
const cache = new Map()
const controllers = new WeakMap()
const recent = new Map()
const nextFrame = () => new Promise(requestAnimationFrame)
const LIMIT = 48
// 保持每章原子插入，避免同一帧堆叠邻章 DOM 与布局。
function afterPaint() {
  return new Promise(resolve => {
    let frame, timer
    const finish = () => { cancelAnimationFrame(frame); clearTimeout(timer); resolve() }
    frame = requestAnimationFrame(() => { clearTimeout(timer); timer = setTimeout(finish,0) })
    timer = setTimeout(finish,60) // 后台标签页 rAF 可能暂停，仍允许显式完整读取。
  })
}

async function chapterParts(url, slots) {
  if (!/^\/assets\/note-chapters\/[a-f0-9]{24}\.bin$/.test(url)) throw new Error('章节地址异常')
  let request = cache.get(url)
  if (!request) {
    request = (async () => {
      const abort = new AbortController()
      const timer = setTimeout(() => abort.abort(), 30_000)
      try {
        const response = await fetch(url, {signal:abort.signal,credentials:'same-origin'})
        if (!response.ok || response.redirected) throw new Error('章节下载失败')
        const raw = new Uint8Array(await response.arrayBuffer())
        let stream
        try { stream = new DecompressionStream('deflate-raw') } catch { /* 旧浏览器回退 */ }
        const unzipped = stream
          ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(stream)).arrayBuffer())
          : inflateSync(raw)
        const parts = JSON.parse(new TextDecoder().decode(unzipped))
        if (!Array.isArray(parts) || !parts.every(s => typeof s === 'string')) throw new Error('章节内容异常')
        return parts
      } finally { clearTimeout(timer) }
    })()
    cache.set(url, request)
    request.catch(() => { if (cache.get(url) === request) cache.delete(url) })
    if (cache.size > LIMIT) cache.delete(cache.keys().next().value)
  } else {
    cache.delete(url)
    cache.set(url, request)
  }
  const parts = await request
  // 类型正确但少了/多了片段同样是坏数据。不能让已解析的坏正文永久留在缓存，
  // 否则「重试」只会取回同一 Promise。只淘汰本次读取的对象，不干扰较新的请求。
  if (parts.length !== slots.length || slots.some(slot => typeof parts[slot] !== 'string')) {
    if (cache.get(url) === request) cache.delete(url)
    throw new Error('章节不完整')
  }
  return parts
}

export function chapterLoader(root = document.querySelector('.vp-doc')) {
  return root && controllers.get(root)
}

export function setupChapters(root, pathname, onChange = () => {}) {
  if (!root) return null
  const byUrl = new Map(), byId = new Map()
  for (const gap of root.querySelectorAll('.kb-chapter-gap')) {
    const url = gap.dataset.kbFragment
    if (!byUrl.has(url)) byUrl.set(url,{gaps:[],pending:null,loaded:false,failed:false})
    byUrl.get(url).gaps.push(gap)
    for (const id of JSON.parse(gap.dataset.kbAnchors || '[]')) byId.set(id,url)
  }
  if (!byUrl.size) return null
  let disposed = false
  let observer
  let renderTail = Promise.resolve()
  let printPause = null
  function pauseRendering() {
    if (!printPause) {
      let resume
      const waiting = new Promise(resolve=>{resume=resolve})
      printPause = {waiting,resume}
    }
  }
  function resumeRendering() {
    const paused = printPause
    printPause = null
    paused?.resume()
  }
  // 下载仍并行；DOM 提交分帧串行，避免两章同时触发重排。
  function queueRender(fn) {
    const result = renderTail.then(async () => {
      // 打印快照已锁定时，迟到的邻章不得插入被排除区域。
      while (!disposed && printPause) await printPause.waiting
      return !disposed && root.isConnected && fn()
    })
    renderTail = result.then(afterPaint,()=>{})
    return result
  }
  function renderChapter(group, parts) {
    // 如果正在阅读占位区域，替换后保持在同一小节起点，避免尺寸估算误差跳到别章。
    const line = innerWidth >= 960 ? 90 : 68
    const visible = group.gaps.find(g => {
      const r = g.getBoundingClientRect()
      return r.top <= line && r.bottom > line
    })
    const previous = visible?.previousElementSibling
    const box = root.getBoundingClientRect()
    const point = document.elementFromPoint(box.left+box.width/2,line+5)
    // 邻章在视区上方展开时，以实际可见内容为基准抵消高度差，不依赖占位误差。
    const anchor = !visible && point && root.contains(point) && !point.closest('.kb-chapter-gap')
      ? point.closest('p,li,h1,h2,h3,h4,tr,pre,summary,figure,.katex-display') || point : null
    const anchorTop = anchor?.getBoundingClientRect().top
    for (const gap of group.gaps) {
      observer?.unobserve(gap)
      gap.insertAdjacentHTML('beforebegin',parts[Number(gap.dataset.kbSlot)])
      gap.remove()
    }
    if (previous?.isConnected) {
      const next = previous.nextElementSibling
      if (next) window.scrollBy({top:next.getBoundingClientRect().top-line,behavior:'instant'})
    } else if (anchor?.isConnected && Number.isFinite(anchorTop)) {
      const delta = anchor.getBoundingClientRect().top-anchorTop
      if (Math.abs(delta)>1) window.scrollBy({top:delta,behavior:'instant'})
    }
    return true
  }
  const update = () => onChange([...byUrl.values()].filter(g => g.loaded).length, byUrl.size)
  function setStatus(group, status) {
    for (const gap of group.gaps) {
      const button = gap.querySelector('button')
      if (!button) continue
      button.disabled = status === 'loading'
      button.textContent = status === 'loading' ? '正在加载本章…' : status === 'failed' ? '本章加载失败，点击重试' : '加载本章'
      gap.setAttribute('aria-busy', String(status === 'loading'))
    }
  }
  async function load(url, retry = true) {
    const group = byUrl.get(url)
    if (!group || group.loaded) return true
    if (disposed || group.failed && !retry) return false
    if (group.pending) return group.pending
    group.failed = false
    setStatus(group,'loading')
    group.pending = (async () => {
      try {
        const parts = await chapterParts(url,group.gaps.map(g=>Number(g.dataset.kbSlot)))
        if (!await queueRender(()=>renderChapter(group,parts))) return false
        group.loaded = true
        group.gaps = []
        update()
        return true
      } catch {
        if (!disposed) {
          group.failed = true
          setStatus(group,'failed')
        }
        return false
      } finally { group.pending = null }
    })()
    return group.pending
  }
  function loadId(id) {
    return load(byId.get(id))
  }
  function isLoaded(id) {
    const group = byUrl.get(byId.get(id))
    return !group || group.loaded
  }
  async function loadAll(only = [...byUrl.keys()]) {
    // 两路并发下载，章间让出一帧；不会用 Promise.all 在首屏堆积整本 DOM。
    let cursor = 0
    const results = []
    const worker = async () => {
      while (!disposed && cursor < only.length) {
        const url = only[cursor++]
        results.push(await load(url))
        await nextFrame()
      }
    }
    await Promise.all([worker(),worker()])
    return !disposed && results.length === only.length && results.every(Boolean)
  }
  function click(e) {
    const button = e.target.closest?.('.kb-chapter-retry')
    if (button) load(button.closest('.kb-chapter-gap').dataset.kbFragment)
  }
  root.addEventListener('click',click)
  if ('IntersectionObserver' in window) {
    // 快速滑动时只预取当前附近的两章，不能让多个远处占位同时造成长任务。
    const near = new Map(), active = new Set()
    function pump() {
      if (disposed) return
      const candidates = new Map()
      for (const [gap,distance] of near) {
        if (!gap.isConnected) { near.delete(gap); continue }
        const url = gap.dataset.kbFragment
        const group = byUrl.get(url)
        if (group.loaded || group.failed || group.pending || active.has(url)) continue
        candidates.set(url,Math.min(distance,candidates.get(url) ?? Infinity))
      }
      for (const [url] of [...candidates].sort((a,b)=>a[1]-b[1]).slice(0,Math.max(0,2-active.size))) {
        active.add(url)
        load(url,false).finally(() => { active.delete(url); pump() })
      }
    }
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) near.set(entry.target,Math.max(0,entry.boundingClientRect.top-innerHeight,-entry.boundingClientRect.bottom))
        else near.delete(entry.target)
      }
      pump()
    }, {rootMargin:'600px 0px'})
    for (const group of byUrl.values()) for (const gap of group.gaps) observer.observe(gap)
  }
  const controller = {
    loadId, isLoaded, loadAll, pauseRendering, resumeRendering,
    async restoreHistory() {
      const scroll = history.state?.scrollPosition
      const previously = recent.get(pathname)
      if (!location.hash && Number.isFinite(scroll) && scroll > 0 && previously?.length) {
        if (await loadAll(previously)) window.scrollTo(0,scroll)
      }
    },
    dispose() {
      disposed = true
      resumeRendering()
      root.removeEventListener('click',click)
      observer?.disconnect()
      recent.set(pathname,[...byUrl].filter(([,g]) => g.loaded).map(([url]) => url))
      controllers.delete(root)
    }
  }
  controllers.set(root,controller)
  update()
  return controller
}
