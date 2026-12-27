// 从最近的方向转折点计距离，小幅抖动不反转状态，慢速滑动也能累积。
export function dockMotion() {
  let anchor = 0
  const clamp = (y, max) => Math.max(0, Math.min(y, max))
  return {
    start(y, max) { anchor = clamp(y, max) },
    move(hidden, y, max) {
      y = clamp(y, max)
      if (y <= 100 || max - y <= 30) {
        anchor = y
        return false
      }
      anchor = hidden ? Math.max(anchor, y) : Math.min(anchor, y)
      if (Math.abs(y - anchor) < (hidden ? 24 : 60)) return hidden
      anchor = y
      return !hidden
    }
  }
}

// 仅在用户纵向滚动及其惯性阶段响应，忽略目录定位、内容展开及路由恢复。
export function trackDock(onMove, onKeyboard) {
  const motion = dockMotion()
  const mobile = window.matchMedia('(max-width:767px)')
  const viewport = window.visualViewport
  const events = new AbortController()
  const options = { passive: true, signal: events.signal }
  const max = () => document.documentElement.scrollHeight - document.documentElement.clientHeight
  let touch, moving = false, keyboard = false, timer
  function stop() {
    moving = false
    touch = null
    clearTimeout(timer)
  }
  function begin() {
    motion.start(window.scrollY, max())
    moving = true
  }
  function idle() {
    clearTimeout(timer)
    timer = setTimeout(stop, 200)
  }
  function scroll() {
    if (!moving || keyboard || !mobile.matches) return
    onMove(motion, window.scrollY, max())
    if (!touch) idle()
  }
  function keyboardChange() {
    const el = document.activeElement
    const editing = el?.isContentEditable || el?.matches('textarea,input:not([type]),input:is([type=text],[type=email],[type=password],[type=search],[type=url],[type=number],[type=tel])')
    const next = mobile.matches && !!editing && (!viewport || window.innerHeight - viewport.height > 100)
    if (keyboard !== next) {
      stop()
      keyboard = next
      onKeyboard(next)
    }
  }
  function focusChange() {
    stop()
    queueMicrotask(keyboardChange)
  }
  window.addEventListener('touchstart', e => {
    stop()
    if (e.touches.length !== 1 || !mobile.matches) return
    const {clientX:x, clientY:y} = e.touches[0]
    touch = {x,y}
    motion.start(window.scrollY, max())
  }, options)
  window.addEventListener('touchmove', e => {
    if (!touch || moving) return
    const point = e.touches[0]
    const dx = Math.abs(point.clientX - touch.x)
    const dy = Math.abs(point.clientY - touch.y)
    if (Math.max(dx,dy) < 8) return
    if (dx >= dy) return stop()
    moving = true
    scroll()
  }, options)
  window.addEventListener('touchend', () => {
    touch = null
    if (moving) idle()
  }, options)
  window.addEventListener('touchcancel', stop, options)
  window.addEventListener('wheel', e => {
    if (!mobile.matches || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return stop()
    if (!moving) begin()
    idle()
  }, options)
  window.addEventListener('scroll', scroll, options)
  window.addEventListener('scrollend', () => { if (!touch) stop() }, options)
  document.addEventListener('click', stop, { ...options, capture:true })
  document.addEventListener('focusin', focusChange, options)
  document.addEventListener('focusout', focusChange, options)
  viewport?.addEventListener('resize', keyboardChange, options)
  mobile.addEventListener('change', focusChange, options)
  return { stop, dispose() { stop(); events.abort() } }
}
