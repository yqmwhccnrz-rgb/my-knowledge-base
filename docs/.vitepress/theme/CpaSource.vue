<script setup>
import { computed } from 'vue'
import { cpaSourceInfo } from './cpa-source.js'

const props = defineProps({
  question: { type: Object, required: true },
  details: { type: Boolean, default: false }
})
const info = computed(() => cpaSourceInfo(props.question))
</script>

<template>
  <div v-if="!details" class="cpa-source-caption">
    {{ info.label }} · {{ info.status }}
  </div>
  <div v-else class="cpa-source-details">
    <strong>来源与适用口径</strong>
    <div>题目来源：{{ info.label }}</div>
    <div v-if="info.applicable">适用口径：{{ info.applicable }}</div>
    <div v-if="info.review">核验日期：{{ info.review.date }}（仅限所列范围）</div>
    <div v-if="info.review">
      核验范围：{{ info.review.scope }}
      <a :href="info.review.authorityUrl" target="_blank" rel="noopener noreferrer">查看核验依据 ↗</a>
    </div>
    <div v-else>尚无逐题核验记录<span v-if="info.applicable">，学习时请以所考年度官方资料为准</span>。</div>
    <div v-if="info.referenceUrl">
      <a :href="info.referenceUrl" target="_blank" rel="noopener noreferrer">{{ info.referenceLabel }} ↗</a>
    </div>
    <div v-if="info.referenceAuthorityUrl && info.referenceAuthorityUrl !== info.referenceUrl && info.referenceAuthorityUrl !== info.review?.authorityUrl">
      <a :href="info.referenceAuthorityUrl" target="_blank" rel="noopener noreferrer">编题依据（非核验记录） ↗</a>
    </div>
  </div>
</template>

<style scoped>
.cpa-source-caption,.cpa-source-details {
  font-size: 13px;
  color: var(--vp-c-text-2);
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.cpa-source-details {
  margin: 12px 0 0;
  padding: 9px 0 0;
  border-top: 1px solid var(--vp-c-divider);
}
.cpa-source-details strong { color: var(--vp-c-text-1); }
.cpa-source-details a { white-space: normal; }
</style>
