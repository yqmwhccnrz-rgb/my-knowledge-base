<script setup>
import AnonymousFavoriteRecovery from './AnonymousFavoriteRecovery.vue'
import { computed, onMounted, watch } from 'vue'
import { useData } from 'vitepress'
import { getFavorites, toggleNoteFavorite, favoriteIds, favoriteReady, favoriteWriting, favoriteAuthExpired, syncFailed, favoriteIssueText } from './favoritesApi.js'

const { page } = useData()
const noteId = computed(() => {
  const path = page.value.relativePath || ''
  return path.startsWith('notes/') ? path.replace(/^notes\//, '').replace(/\.(md|html)$/, '') : ''
})
const favorited = computed(() => favoriteIds.value.includes(noteId.value))
const loading = favoriteWriting
const loaded = favoriteReady
const writeFailed = syncFailed
const authExpired = favoriteAuthExpired
function load() {
  if (noteId.value) return getFavorites().catch(() => {})
}
async function toggle() {
  if (!noteId.value || loading.value) return
  try {
    if (!loaded.value) await load()
    else await toggleNoteFavorite(noteId.value)
  } catch { /* 同步层负责清理失效状态并显示重试提示 */ }
}
function relogin() { window.location.reload() }
onMounted(load)
watch(noteId, load)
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
  <AnonymousFavoriteRecovery v-if="noteId" />
  <p v-if="noteId && writeFailed" class="kb-auth-tip" role="alert">收藏同步失败，请点击按钮重试。{{ favoriteIssueText }}</p>
  <p v-if="noteId && authExpired" class="kb-auth-tip">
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
