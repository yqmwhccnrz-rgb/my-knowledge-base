// 个性化学习路径（P2-2）：纯函数，基于真实先修关系 + 本机错题掌握度生成可解释顺序。
// 不编造数据：无记录时给出「基于先修的默认顺序」并如实说明原因。

// 拓扑排序（课程级 prerequisite：from 是 to 的前置）
export function orderByPrerequisites(subjects, edges) {
  const ids = new Set(subjects.filter((s) => s.enabled && s.questionKey).map((s) => s.id))
  const indeg = new Map([...ids].map((id) => [id, 0]))
  const adj = new Map([...ids].map((id) => [id, []]))
  for (const e of edges) {
    if (e.type !== 'prerequisite' || !ids.has(e.from) || !ids.has(e.to)) continue
    adj.get(e.from).push(e.to)
    indeg.set(e.to, (indeg.get(e.to) || 0) + 1)
  }
  const sortMap = new Map(subjects.map((s) => [s.id, s.sort ?? 999]))
  const queue = [...ids].filter((id) => indeg.get(id) === 0).sort((a, b) => sortMap.get(a) - sortMap.get(b))
  const out = []
  while (queue.length) {
    const id = queue.shift()
    out.push(id)
    for (const next of adj.get(id)) {
      indeg.set(next, indeg.get(next) - 1)
      if (indeg.get(next) === 0) {
        queue.push(next)
        queue.sort((a, b) => sortMap.get(a) - sortMap.get(b))
      }
    }
  }
  // 有环时把剩余节点追加，避免丢失（图谱校验会报告环）
  for (const id of ids) if (!out.includes(id)) out.push(id)
  return out
}

/**
 * 生成推荐路径。
 * @param subjects 课程注册表
 * @param edges 课程级关系
 * @param mistakesBySubject { [subjectId]: { active, mastered, wrong } }
 * @param goalSubjectId 可选：学习目标课程，只返回其先修链 + 自身
 */
export function buildPath(subjects, edges, mistakesBySubject = {}, goalSubjectId = null) {
  const all = orderByPrerequisites(subjects, edges)
  const nameOf = (id) => subjects.find((s) => s.id === id)?.name || id
  let ids = all
  if (goalSubjectId) {
    // 取目标课程的全部前置（递归），按拓扑顺序 + 自身
    const prereq = new Map()
    for (const e of edges) {
      if (e.type !== 'prerequisite') continue
      if (!prereq.has(e.to)) prereq.set(e.to, [])
      prereq.get(e.to).push(e.from)
    }
    const needed = new Set()
    const walk = (id) => {
      for (const p of prereq.get(id) || []) { if (!needed.has(p)) { needed.add(p); walk(p) } }
    }
    walk(goalSubjectId)
    needed.add(goalSubjectId)
    ids = all.filter((id) => needed.has(id))
  }

  return ids.map((id) => {
    const m = mistakesBySubject[id] || {}
    const active = m.active || 0
    const mastered = m.mastered || 0
    const wrong = m.wrong || 0
    let reason, priority = 'normal'
    if (goalSubjectId && id === goalSubjectId) {
      reason = '你的学习目标'
      priority = 'goal'
    } else if (active >= 5) {
      reason = `有 ${active} 道错题待复习，先补牢再往下学`
      priority = 'review'
    } else if (wrong > 0 && mastered === 0 && active === 0) {
      reason = '虽有错题记录但已全部掌握，可快速复习'
      priority = 'refresh'
    } else if (active > 0) {
      reason = `有 ${active} 道错题，建议边学边复习`
    } else {
      reason = '按课程先修顺序推荐'
    }
    return { subjectId: id, name: nameOf(id), reason, priority, active, mastered }
  })
}
