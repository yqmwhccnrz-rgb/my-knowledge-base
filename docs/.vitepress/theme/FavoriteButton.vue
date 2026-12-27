<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useData } from 'vitepress'
import {
  getFavorites,
  setFavorites,
  currentVisitorId,
  fetchJson,
  notifyAuthExpired,
  LoginExpiredError
} from './favoritesApi.js'

const { page } = useData()
const favorited = ref(false)
const loading = ref(false)
const loaded = ref(false)
const writeFailed = ref(false)
const noteId = ref('')

function currentNoteId() {
  const rp = page.value.relativePath || ''
  if (!rp.startsWith('notes/')) return ''
  return rp
    .replace(/^notes\//, '')
    .replace(/\.md$/, '')
    .replace(/\.html$/, '')
}

// 先同步确定 noteId 让按钮立即出现，再异步取收藏状态（命中共享缓存时几乎无等待）
async function load() {
  const id = currentNoteId()
  noteId.value = id
  loaded.value = false
  writeFailed.value = false
  favorited.value = false
  if (!id) return
  try {
    const list = await getFavorites()
    if (id !== noteId.value) return
    favorited.value = list.includes(id)
    loaded.value = true
  } catch { /* 读取失败时禁止写入，点击可重试 */ }
}

async function toggle() {
  if (!noteId.value || loading.value) return
  if (!loaded.value) {
    await load()
    if (loaded.value) window.dispatchEvent(new Event('kb-fav-changed'))
    return
  }
  writeFailed.value = false
  loading.value = true
  try {
    const res = await fetchJson('/api/favorites', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-visitor-id': currentVisitorId() },
      body: JSON.stringify({ id: noteId.value, action: favorited.value ? 'remove' : 'add' })
    })
    const list = res.favorites
    setFavorites(list)
    favorited.value = list.includes(noteId.value)
    // 更新共享缓存并通知侧边栏；两者都不需要再打后端
    loaded.value = true
    window.dispatchEvent(new Event('kb-fav-changed'))
  } catch (e) {
    writeFailed.value = !(e instanceof LoginExpiredError)
    if (e instanceof LoginExpiredError) {
      notifyAuthExpired()
      authExpired.value = true
    }
  } finally {
    loading.value = false
  }
}

const authExpired = ref(false)
function relogin() {
  window.location.reload()
}
function onAuthExpired() {
  authExpired.value = true
}
onMounted(() => {
  load()
  window.addEventListener('kb-auth-expired', onAuthExpired)
})
onBeforeUnmount(() => window.removeEventListener('kb-auth-expired', onAuthExpired))
watch(() => page.value.relativePath, load)
</script>

<template>
  <button
    v-if="noteId"
    class="kb-fav-btn"
    :class="{ active: favorited }"
    :disabled="loading"
    @click="toggle"
    :title="favorited ? '取消收藏' : '收藏这篇笔记'"
  >
    {{ !loaded ? '读取收藏' : favorited ? '★ 已收藏' : '☆ 收藏' }}
  </button>
  <p v-if="writeFailed" role="alert">收藏未更新，请重试</p>
  <p v-if="authExpired" class="kb-auth-tip">
    登录已过期，<a href="#" @click.prevent="relogin">点此重新登录</a>后可继续收藏
  </p>
</template>

<style scoped>
.kb-fav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  /* 尺寸交给外层 .kb-doc-actions 统一，这里不设 margin，避免与导出按钮基线错位 */
  margin: 0;
  height: 32px;
  box-sizing: border-box;
  padding: 0 14px;
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
  color: var(--vp-c-brand-1, #3f403f);
  background: var(--vp-c-default-soft, #f4f4f2);
  border: 1px solid var(--vp-c-brand-1, #3f403f);
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.kb-fav-btn:hover {
  background: var(--vp-c-brand-1, #3f403f);
  color: var(--vp-c-on-brand, #fff);
}
.kb-fav-btn.active {
  background: var(--vp-c-brand-1, #3f403f);
  color: var(--vp-c-on-brand, #fff);
}
.kb-fav-btn:disabled {
  opacity: 0.6;
  cursor: default;
}
.kb-auth-tip {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--vp-c-text-2, #626463);
}
.kb-auth-tip a {
  color: var(--vp-c-brand-1, #3f403f);
  text-decoration: underline;
}
</style>
