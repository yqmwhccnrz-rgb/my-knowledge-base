<script setup>
// 学习工作台：只放当前真实可用的入口，不展示未实现功能（PRD 4.1 / 14）。
// 数量为站点内容的固有规模，用文字说明，不伪装成用户学习数据。
const entries = [
  {
    title: '知识中心',
    desc: '26 篇课程笔记，按 408 / 程序 / CPA / 数理经济分类索引',
    link: '/notes/overview.html',
    icon: '◎',
    tag: '阅读'
  },
  {
    title: '习题测试',
    desc: '4220 道题，覆盖 25 个科目、6 种题型，随机组卷即时判分',
    link: '/quiz.html',
    icon: '✓',
    tag: '练习'
  },
  {
    title: '英语练习',
    desc: '词组填空、阅读、写作、翻译、长难句与词组短语六大板块',
    link: '/reading.html',
    icon: '文',
    tag: '训练'
  },
  {
    title: '英语听力',
    desc: '75 段听力材料，逐句高亮对照原文与译文',
    link: '/listening.html',
    icon: '♪',
    tag: '训练'
  },
  {
    title: '知识检索',
    desc: '按关键词检索笔记标题、标签与章节，结果附来源链接',
    link: '/search.html',
    icon: '搜',
    tag: '工具'
  },
  {
    title: '错题本',
    desc: '本机记录答错的题，按科目筛选、标记掌握（不上传）',
    link: '/mistakes.html',
    icon: '✗',
    tag: '复习'
  },
  {
    title: '知识图谱',
    desc: '查看课程间的前置与关联关系，跳转对应笔记',
    link: '/graph.html',
    icon: '◇',
    tag: '工具'
  },
  {
    title: '学习仪表盘',
    desc: '汇总本机错题、复习进度与云端练习记录的真实统计',
    link: '/dashboard.html',
    icon: '▤',
    tag: '统计'
  },
  {
    title: '知识问答',
    desc: '从笔记正文检索原文证据并附来源，不生成、不编造',
    link: '/qa.html',
    icon: '问',
    tag: '工具'
  },
  {
    title: '学习路径',
    desc: '按先修关系与本机错题，生成可解释的学习顺序',
    link: '/path.html',
    icon: '径',
    tag: '规划'
  },
  {
    title: '项目实践',
    desc: '把课程知识转化为可展示成果的项目模板与验收标准',
    link: '/projects.html',
    icon: '践',
    tag: '实践'
  }
]
</script>

<template>
  <section class="kb-workbench" aria-label="学习工作台">
    <div class="kb-workbench-head">
      <h2>学习工作台</h2>
      <p>选择入口，开始今天的学习</p>
    </div>
    <div class="kb-workbench-grid">
      <a v-for="e in entries" :key="e.link" class="kb-wb-card" :href="e.link">
        <span class="kb-wb-icon" aria-hidden="true">{{ e.icon }}</span>
        <span class="kb-wb-tag">{{ e.tag }}</span>
        <strong>{{ e.title }}</strong>
        <span class="kb-wb-desc">{{ e.desc }}</span>
      </a>
    </div>
  </section>
</template>

<style scoped>
.kb-workbench {
  max-width: 880px;
  margin: 8px auto 0;
  padding: 0 24px;
}
.kb-workbench-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 14px;
}
.kb-workbench-head h2 {
  margin: 0;
  font-size: 18px;
  line-height: 1.4;
}
.kb-workbench-head p {
  margin: 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.kb-workbench-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.kb-wb-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 118px;
  padding: 16px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  text-decoration: none;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.kb-wb-card:hover {
  transform: translateY(-2px);
  border-color: var(--vp-c-brand-1);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.06);
}
.kb-wb-card:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
.kb-wb-icon {
  font-size: 20px;
  line-height: 1;
  color: var(--vp-c-brand-1);
}
.kb-wb-tag {
  position: absolute;
  top: 14px;
  right: 12px;
  font-size: 11px;
  color: var(--vp-c-text-3);
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  padding: 1px 7px;
}
.kb-wb-card strong {
  font-size: 15px;
}
.kb-wb-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}
:root.dark .kb-wb-card:hover { box-shadow: 0 6px 18px rgba(0, 0, 0, 0.32); }

@media (max-width: 860px) {
  .kb-workbench-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 520px) {
  .kb-workbench { padding: 0 16px; }
  .kb-workbench-grid { grid-template-columns: 1fr; }
  .kb-wb-card { min-height: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .kb-wb-card { transition: none; }
  .kb-wb-card:hover { transform: none; }
}
</style>
