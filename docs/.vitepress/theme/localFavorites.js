import { ref, onBeforeUnmount } from 'vue'

// 本机收藏不使用账号、Cookie 或网络，也不读取任何旧账号待同步队列。
export const NOTE_PREFIX = 'kb_local_note_favorite_v1:'
export const CPA_PREFIX = 'kb_local_cpa_favorite_v1:'
export const CPA_LEGACY_KEY = 'kb_cpa_practice_v1'
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(id)

export function createLocalFavorites({prefix, legacyKey, storage = () => localStorage} = {}) {
  const favorites = ref([])
  const ready = ref(false)
  const storageWarning = ref(false)
  let known = null
  const valid = id => validId(id) && (!known || known.has(id))

  function load() {
    try {
      const store = storage()
      let baseline = []
      if (legacyKey) {
        try {
          const old = JSON.parse(store.getItem(legacyKey) || 'null')
          baseline = Array.isArray(old?.favorites) ? old.favorites : []
        } catch { /* 不删除损坏的历史数据，也不影响新收藏。 */ }
      }
      const result = new Set(baseline.filter(valid))
      // 每题/篇单独保存，避免两标签页更新不同收藏时互相覆盖。
      // 旧 CPA 原始收藏保留；取消时写本机覆盖标记，刷新不会复活。
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i)
        if (!key?.startsWith(prefix)) continue
        const id = key.slice(prefix.length)
        if (!valid(id)) continue
        const state = store.getItem(key)
        if (state === '1') result.add(id)
        else if (state === '0') result.delete(id)
      }
      favorites.value = [...result]
      storageWarning.value = false
      return true
    } catch {
      storageWarning.value = true
      return false
    } finally { ready.value = true }
  }
  function beginFavorites(ids) {
    if (ids) known = new Set(ids)
    return load()
  }
  function toggleFavorite(id) {
    if (!valid(id) || !load()) return false
    const add = !favorites.value.includes(id)
    try {
      storage().setItem(prefix + id, add ? '1' : '0')
      favorites.value = add ? [...favorites.value, id] : favorites.value.filter(item => item !== id)
      storageWarning.value = false
      return true
    } catch {
      storageWarning.value = true
      return false
    }
  }
  function attach() {
    if (typeof window === 'undefined') return () => {}
    const change = event => {
      if (event.key === null || event.key === legacyKey || event.key?.startsWith(prefix)) load()
    }
    const visible = () => { if (document.visibilityState === 'visible') load() }
    window.addEventListener('storage', change)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('storage', change)
      document.removeEventListener('visibilitychange', visible)
    }
  }
  return { favorites, ready, storageWarning, load, beginFavorites, toggleFavorite, attach }
}

const notes = createLocalFavorites({prefix: NOTE_PREFIX})
let attached = false
export const favoriteIds = notes.favorites
export const favoriteReady = notes.ready
export const favoriteStorageWarning = notes.storageWarning
export function getFavorites() {
  if (!attached && typeof window !== 'undefined') {
    attached = true
    notes.attach()
  }
  return notes.load()
}
export function toggleNoteFavorite(id) { return notes.toggleFavorite(id) }

export function useLocalCpaFavorites() {
  const model = createLocalFavorites({prefix:CPA_PREFIX, legacyKey:CPA_LEGACY_KEY})
  const detach = model.attach()
  onBeforeUnmount(detach)
  return model
}
