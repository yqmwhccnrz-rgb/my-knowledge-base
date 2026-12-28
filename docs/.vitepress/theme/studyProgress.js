import { ref } from 'vue'

// 刷题仅保留当前标签页的进度。英文草稿和听力位置可跨会话恢复。
export function useProgress(prefix, persistent = false) {
  const unavailable = ref(false)
  function storage() {
    return persistent ? localStorage : sessionStorage
  }
  function read(key) {
    try {
      return JSON.parse(storage().getItem(prefix + ':' + key))
    } catch {
      unavailable.value = true
      return null
    }
  }
  function save(key, value) {
    try {
      storage().setItem(prefix + ':' + key, JSON.stringify(value))
    } catch {
      unavailable.value = true
    }
  }
  return { read, save, unavailable }
}
