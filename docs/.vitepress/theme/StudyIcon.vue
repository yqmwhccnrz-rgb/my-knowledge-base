<script setup>
defineProps({name:String})
const paths = {
  书签:'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
  首页:'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
  笔记:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  练习:'M16 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V9M8 12l4 4 10-12',
  CPA:'M3 20h18M5 16v-5M12 16V4M19 16V8',
  英语:'M3 6h11M8 3v3M12 6Q10 14 3 17M5 9l6 6M12 21l5-13 5 13M14 17h6',
  听力:'M3 14v-2a9 9 0 0 1 18 0v2M3 14q0-2 2-2h2v8H5q-2 0-2-2ZM21 14q0-2-2-2h-2v8h2q2 0 2-2Z',
  搜索:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6',
  设置:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  专注:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5'
}
</script>
<template>
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path :d="paths[name]"/></svg>
</template>
