import { ref } from 'vue'

// 刷题仅保留当前标签页的进度。英文草稿和听力位置可跨会话恢复。
export function useProgress(prefix, persistent = false) {
  const unavailable = ref(false)
  function storage() {
    return persistent ? localStorage : sessionStorage
  }
  function read(key, { repair = false } = {}) {
    let raw
    try {
      raw = storage().getItem(prefix + ':' + key)
    } catch {
      unavailable.value = true
      return null
    }
    try {
      return JSON.parse(raw)
    } catch {
      // 普通练习调用者主动修复损坏的单条 JSON；不将格式错误误报为存储不可用。
      if (repair) remove(key)
      else unavailable.value = true
      return null
    }
  }
  function remove(key) {
    try {
      storage().removeItem(prefix + ':' + key)
    } catch {
      unavailable.value = true
    }
  }
  function save(key, value) {
    try {
      storage().setItem(prefix + ':' + key, JSON.stringify(value))
    } catch {
      unavailable.value = true
    }
  }
  return { read, save, remove, unavailable }
}
