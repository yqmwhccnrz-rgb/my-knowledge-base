<script setup>
defineProps({ label: {type:String, default:'正在加载'}, floating:Boolean })
</script>

<template>
  <span class="kb-loading-indicator" :class="{'kb-loading-floating':floating}">
    <span class="kb-liquid-dots" aria-hidden="true"><i/><i/><i/></span>
    <span>{{ label }}</span>
  </span>
</template>

<style scoped>
.kb-loading-indicator {
  display: inline-flex; align-items: center; justify-content: center;
  gap: 9px; vertical-align: middle; white-space: nowrap;
  font-size: 13px; font-weight: 500; line-height: 20px; color: var(--vp-c-text-2);
}
.kb-loading-floating {
  color: var(--vp-c-text-1); padding: 10px 16px;
  border: 1px solid var(--vp-c-divider); border-radius: var(--kb-radius-pill, 999px);
  background: var(--vp-c-bg-elv); box-shadow: 0 5px 20px rgb(0 0 0 / 12%);
}
.kb-liquid-dots { display: inline-flex; align-items: center; justify-content: center; width: 31px; height: 12px; gap: 3px; flex: none; }
.kb-liquid-dots i {
  display: block; flex: none; width: 8px; height: 8px; border-radius: 50%;
  background: var(--kb-ink, var(--vp-c-brand-1)); animation: kb-liquid-pulse 1.25s ease-in-out infinite;
}
.kb-liquid-dots i:nth-child(2) { animation-delay: -.84s; }
.kb-liquid-dots i:nth-child(3) { animation-delay: -.42s; }
/* 相邻圆点横向拉伸、轻微重叠后回弹。不用模糊滤镜或逐帧布局。 */
@keyframes kb-liquid-pulse {
  0%,100% { transform: scale(1); opacity: .85; }
  38% { transform: scale(1.75,.92); opacity: 1; }
  72% { transform: scale(.85,1); opacity: .65; }
}
@media (prefers-reduced-motion:reduce) {
  .kb-liquid-dots i { animation: none; }
}
@media print { .kb-loading-indicator { display:none!important; } }
</style>
