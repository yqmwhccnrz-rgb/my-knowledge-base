import { ref, reactive, watch, onBeforeUnmount } from 'vue'

export function useAudioPlayer(items, { onTime, position } = {}) {
  const playingId = ref(null)
  const isPlaying = ref(false)
  const playbackError = ref(false)
  const states = reactive({})
  const audios = new Map()
  const loading = ref(false)
  const sources = new Map()
  let attempt = 0
  const loop = ref(null)
  function playSentence(id, sentence) {
    const repeat = loop.value?.id === id
    play(id, false, sentence.t0)
    if (repeat) loop.value = { id, ...sentence }
  }
  function repeatSentence(id, sentence) {
    if (loop.value?.id === id) loop.value = null
    else if (sentence) {
      playSentence(id, sentence)
      loop.value = { id, ...sentence }
    }
  }

  function stopAll(keepId) {
    const source = sources.get(playingId.value)
    if (source && loading.value && !source.url && keepId !== playingId.value) {
      source.controller.abort()
      source.controller = new AbortController()
      source.ready = null
    }
    loop.value = null
    attempt++
    loading.value = false
    audios.forEach(a => a.pause())
    playingId.value = null
    isPlaying.value = false
    playbackError.value = false
  }

  function release() {
    stopAll()
    for (const [id, a] of audios) {
      a.onloadedmetadata = a.ontimeupdate = a.onended = a.onerror = null
      const source = sources.get(id)
      source?.controller.abort()
      if (source?.url) URL.revokeObjectURL(source.url)
      a.removeAttribute('src')
      a.load()
      delete states[id]
    }
    sources.clear()
    audios.clear()
  }

  watch(items, rows => {
    release()
    for (const { id, audio, duration, resume } of rows) {
      const a = new Audio()
      audios.set(id, a)
      states[id] = { time: 0, dur: 0 }
      const key = 'time:' + id
      let second = position?.read(key) ?? resume
      if (duration) {
        states[id].dur = duration
        if (second > 0 && second < duration) states[id].time = second
        sources.set(id, { audio, controller: new AbortController() })
      }
      a.preload = 'metadata'
      a.onloadedmetadata = () => {
        states[id].dur = a.duration
      }
      a.ontimeupdate = () => {
        if (duration && (a.seeking || loading.value || playingId.value !== id)) return
        if (loop.value?.id === id && a.currentTime >= loop.value.t1 && !a.paused) {
          a.currentTime = loop.value.t0
        }
        states[id].time = a.currentTime
        if (position && second !== Math.floor(a.currentTime)) {
          second = Math.floor(a.currentTime)
          position.save(key, second)
        }
        onTime?.(id)
      }
      a.onended = () => {
        if (loop.value?.id === id) {
          playSentence(id, loop.value)
          return
        }
        second = 0
        position?.save(key, 0)
        if (playingId.value === id) isPlaying.value = false
      }
      a.onerror = () => {
        if (playingId.value === id && !loading.value) {
          stopAll()
          playbackError.value = true
        }
      }
      if (!duration) a.src = audio
    }
  })
  onBeforeUnmount(release)

  // 只下载当前选中的一篇。Blob 支持本地定位，不依赖服务器是否响应 Range。
  async function loadSource(source, a) {
    const { signal } = source.controller
    const response = await fetch(source.audio, { signal })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const blob = await response.blob()
    signal.throwIfAborted()
    source.url = URL.createObjectURL(blob)
    a.src = source.url
    await waitForMedia(a, 'loadedmetadata', signal)
  }

  function waitForMedia(a, event, signal) {
    return new Promise((resolve, reject) => {
      function finish(e) {
        a.removeEventListener(event, finish)
        a.removeEventListener('error', finish)
        signal.removeEventListener('abort', finish)
        if (e.type === event) resolve()
        else reject(a.error ?? signal.reason)
      }
      a.addEventListener(event, finish)
      a.addEventListener('error', finish)
      signal.addEventListener('abort', finish)
    })
  }

  async function play(id, restart, target = states[id].time) {
    stopAll(id)
    const token = attempt
    const a = audios.get(id)
    const source = sources.get(id)
    playingId.value = id
    loading.value = true
    try {
      if (source) {
        source.ready ??= loadSource(source, a)
        await source.ready
        if (token !== attempt) return
        if (target >= a.duration) target = 0
        if (a.currentTime !== target || a.seeking) {
          a.currentTime = target
          if (a.seeking) await waitForMedia(a, 'seeked', source.controller.signal)
          if (token !== attempt) return
          if (Math.abs(a.currentTime - target) > 0.15) throw new Error('定位失败')
        }
        states[id].time = target
        position.save('time:' + id, target)
      } else {
        if (a.error) a.load()
        if (restart) a.currentTime = 0
      }
      await a.play()
      if (token === attempt) {
        isPlaying.value = !a.paused
        onTime?.(id)
      }
    } catch {
      if (token !== attempt) return
      if (source && (!source.url || a.error)) {
        if (source.url) URL.revokeObjectURL(source.url)
        source.url = source.ready = null
      }
      playbackError.value = true
    } finally {
      if (token === attempt) loading.value = false
    }
  }

  function toggle({ id }) {
    if (playingId.value === id && loading.value) stopAll()
    else if (playingId.value === id && isPlaying.value) {
      loop.value = null
      audios.get(id).pause()
      isPlaying.value = false
    } else play(id, false)
  }

  function move(id, time) {
    loop.value = null
    if (sources.has(id)) {
      if (playingId.value === id && (isPlaying.value || loading.value)) return play(id, false, time)
      position.save('time:' + id, time)
    } else audios.get(id).currentTime = time
    states[id].time = time
  }

  function seek(it, ev) {
    const r = ev.currentTarget.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width))
    if (states[it.id].dur) move(it.id, p * states[it.id].dur)
  }

  function onTrackKey({ id }, ev) {
    const { dur, time } = states[id]
    if (!dur) return
    const step = ev.shiftKey ? 10 : 5
    const times = { ArrowRight: Math.min(dur, time + step), ArrowLeft: Math.max(0, time - step), Home: 0, End: dur }
    if (!Object.hasOwn(times, ev.key)) return
    ev.preventDefault()
    move(id, times[ev.key])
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

  return { stopAll, loading, loop, playSentence, repeatSentence, playingId, isPlaying, playbackError, states, toggle, replay: it => play(it.id, true),
    seek, onTrackKey, fmt, progress }
}
