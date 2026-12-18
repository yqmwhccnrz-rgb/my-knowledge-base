#!/usr/bin/env node
// 知识图谱校验：节点/边有效性、孤立节点、前置关系循环。只报告不改写。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = path.join(root, 'docs', 'public', 'data')
const graph = JSON.parse(fs.readFileSync(path.join(dataDir, 'knowledge-graph.json'), 'utf8'))
const subjects = JSON.parse(fs.readFileSync(path.join(dataDir, 'subjects.json'), 'utf8'))
const subjectIds = new Set(subjects.filter((s) => s.questionKey).map((s) => s.id))

const errors = []
const warnings = []
const TYPES = ['prerequisite', 'contains', 'related', 'applies_to', 'contrasts_with']
const nodeIds = new Set()

if (!Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
  console.error('knowledge-graph.json 需要 nodes 与 edges 数组')
  process.exit(1)
}

for (const [i, n] of graph.nodes.entries()) {
  if (!subjectIds.has(n.id)) errors.push(`nodes[${i}]: 节点 ${n.id} 不在课程注册表`)
  if (nodeIds.has(n.id)) errors.push(`nodes[${i}]: 节点 ${n.id} 重复`)
  nodeIds.add(n.id)
  if (!n.label) errors.push(`nodes[${i}]: 缺 label`)
}

const degree = Object.fromEntries([...nodeIds].map((id) => [id, 0]))
for (const [i, e] of graph.edges.entries()) {
  if (!nodeIds.has(e.from)) errors.push(`edges[${i}]: from 节点不存在 ${e.from}`)
  if (!nodeIds.has(e.to)) errors.push(`edges[${i}]: to 节点不存在 ${e.to}`)
  if (!TYPES.includes(e.type)) errors.push(`edges[${i}]: 关系类型非法 ${e.type}`)
  if (e.from === e.to) errors.push(`edges[${i}]: 自环 ${e.from}`)
  degree[e.from] = (degree[e.from] || 0) + 1
  degree[e.to] = (degree[e.to] || 0) + 1
}

// 孤立节点（允许少量，给 WARN）
const isolated = Object.entries(degree).filter(([, d]) => d === 0).map(([id]) => id)
if (isolated.length) warnings.push(`孤立节点 ${isolated.length} 个: ${isolated.join(', ')}`)

// prerequisite 循环检测（DFS）
const adj = {}
for (const e of graph.edges) if (e.type === 'prerequisite') (adj[e.from] ||= []).push(e.to)
const visiting = new Set()
const visited = new Set()
const cycles = []
function dfs(id, stack) {
  if (visiting.has(id)) { cycles.push([...stack.slice(stack.indexOf(id)), id].join(' → ')); return }
  if (visited.has(id)) return
  visiting.add(id)
  for (const next of adj[id] || []) dfs(next, [...stack, id])
  visiting.delete(id)
  visited.add(id)
}
for (const id of Object.keys(adj)) dfs(id, [])

console.log(`知识图谱: ${graph.nodes.length} 节点 / ${graph.edges.length} 条关系`)
const byType = graph.edges.reduce((a, e) => { a[e.type] = (a[e.type] || 0) + 1; return a }, {})
console.log('关系分布:', Object.entries(byType).map(([k, v]) => `${k}=${v}`).join(' '))
if (warnings.length) warnings.forEach((w) => console.log('WARN ' + w))
if (cycles.length) cycles.forEach((c) => errors.push(`前置关系循环: ${c}`))

// ---------- P1-2 知识点级图谱（文件可选） ----------
const kpFile = path.join(dataDir, 'knowledge-points.json')
let kpStats = null
if (fs.existsSync(kpFile)) {
  const kp = JSON.parse(fs.readFileSync(kpFile, 'utf8'))
  const KP_TYPES = ['prerequisite', 'derived_from', 'application', 'contrast', 'related_to']
  const kpIds = new Set()
  const allNodes = [...(kp.chapters || []), ...(kp.knowledgePoints || [])]
  const allSubjects = new Set(subjects.map((s) => s.id))
  for (const [i, n] of allNodes.entries()) {
    if (!n.id) errors.push(`knowledge-points 节点[${i}]: 缺 id`)
    if (kpIds.has(n.id)) errors.push(`knowledge-points 节点[${i}]: id 重复 ${n.id}`)
    kpIds.add(n.id)
    if (!n.label) errors.push(`knowledge-points 节点[${i}]: 缺 label`)
    if (!allSubjects.has(n.subjectId)) errors.push(`knowledge-points 节点[${i}]: subjectId 未登记 ${n.subjectId}`)
    if (typeof n.notePath !== 'string' || !n.notePath.startsWith('/notes/') || !n.notePath.includes('#')) {
      errors.push(`knowledge-points 节点[${i}]: notePath 缺笔记或锚点 ${n.notePath}`)
    }
  }
  for (const [i, r] of (kp.relations || []).entries()) {
    if (!kpIds.has(r.from)) errors.push(`knowledge-points 关系[${i}]: from 不存在 ${r.from}`)
    if (!kpIds.has(r.to)) errors.push(`knowledge-points 关系[${i}]: to 不存在 ${r.to}`)
    if (!KP_TYPES.includes(r.type)) errors.push(`knowledge-points 关系[${i}]: 类型非法 ${r.type}`)
  }
  kpStats = { chapters: (kp.chapters || []).length, points: (kp.knowledgePoints || []).length, relations: (kp.relations || []).length }
  console.log(`知识点级图谱: ${kpStats.chapters} 章节 / ${kpStats.points} 知识点 / ${kpStats.relations} 关系`)
}

if (errors.length) {
  errors.slice(0, 30).forEach((e) => console.error('ERROR ' + e))
  console.error(`\n校验失败：${errors.length} 个错误`)
  process.exit(1)
}
console.log('校验通过：节点有效、关系合法、无前置循环' + (kpStats ? '、知识点图谱结构有效' : ''))
