<script setup>
import { favoriteAnonymousUnavailable, favoriteRecovering, recoverAnonymousSession } from './favoritesApi.js'
</script>

<template>
  <p v-if="favoriteAnonymousUnavailable" class="kb-anon-fav-tip" role="status">
    匿名收藏凭证已失效。旧收藏不会删除，但新会话不会继承。
    <button type="button" :disabled="favoriteRecovering" @click="recoverAnonymousSession">建立新匿名会话</button>
  </p>
</template>

<style scoped>
.kb-anon-fav-tip { font-size: 13px; line-height: 1.55; color: var(--vp-c-text-2); margin: 6px 0; }
.kb-anon-fav-tip button { text-decoration: underline; color: var(--vp-c-brand-1); }
.kb-anon-fav-tip button:disabled { opacity: .6; cursor: wait; }
</style>
