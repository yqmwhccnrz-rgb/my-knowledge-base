import { ref, reactive, watch, onBeforeUnmount } from 'vue'

export function useAudioPlayer(items, { onTime, onDuration } = {}) {
  const playingId = ref(null)
  const isPlaying = ref(false)
  const playbackError = ref(false)
  const states = reactive({})
  const audios = new Map()
  let attempt = 0

  function stopAll() {
    attempt++
    audios.forEach(a => a.pause())
    playingId.value = null
    isPlaying.value = false
    playbackError.value = false
  }

  function release() {
    stopAll()
    for (const [id, a] of audios) {
      a.onloadedmetadata = a.ontimeupdate = a.onended = a.onerror = null
      a.removeAttribute('src')
      a.load()
      delete states[id]
    }
    audios.clear()
  }

  watch(items, rows => {
    release()
    for (const { id, audio } of rows) {
      const a = new Audio()
      audios.set(id, a)
      states[id] = { time: 0, dur: 0 }
      a.preload = 'metadata'
      a.onloadedmetadata = () => {
        states[id].dur = a.duration
        onDuration?.(id)
      }
      a.ontimeupdate = () => {
        states[id].time = a.currentTime
        onTime?.(id)
      }
      a.onended = () => { if (playingId.value === id) isPlaying.value = false }
      a.onerror = () => {
        if (playingId.value === id) {
          stopAll()
          playbackError.value = true
        }
      }
      a.src = audio
    }
  })
  onBeforeUnmount(release)

  async function play(id, restart) {
    stopAll()
    const token = attempt
    const a = audios.get(id)
    playingId.value = id
    try {
      if (a.error) a.load()
      if (restart) a.currentTime = 0
      await a.play()
      if (token === attempt) isPlaying.value = !a.paused
    } catch {
      if (token === attempt) playbackError.value = true
    }
  }

  function toggle({ id }) {
    if (playingId.value === id && isPlaying.value) {
      audios.get(id).pause()
      isPlaying.value = false
    } else play(id, false)
  }

  function seek(it, ev) {
    const a = audios.get(it.id)
    const dur = a.duration || 0
    if (!dur) return
    const r = ev.currentTarget.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width))
    a.currentTime = p * dur
    states[it.id].time = a.currentTime
  }

  // 进度条支持键盘：左右方向键 ±5 秒（按住 Shift 为 ±10 秒），Home/End 跳到首尾
  function onTrackKey(it, ev) {
    const a = audios.get(it.id)
    if (!a.duration) return
    const step = ev.shiftKey ? 10 : 5
    if (ev.key === 'ArrowRight') a.currentTime = Math.min(a.duration, a.currentTime + step)
    else if (ev.key === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - step)
    else if (ev.key === 'Home') a.currentTime = 0
    else if (ev.key === 'End') a.currentTime = a.duration
    else return
    ev.preventDefault()
    states[it.id].time = a.currentTime
  }

  function fmt(s) {
    if (!Number.isFinite(s)) return '0:00'
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${String(sec).padStart(2, '0')}`
  }

  function progress(it) {
    const st = states[it.id]
    if (!st || !st.dur) return 0
    return Math.min(100, (st.time / st.dur) * 100)
  }

  return { playingId, isPlaying, playbackError, states, toggle, replay: it => play(it.id, true),
    seek, onTrackKey, fmt, progress }
}
