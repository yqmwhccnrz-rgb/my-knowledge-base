// 来源与专业核验是不同维度。没有来源/核验记录的历史题不推断为真题或现行法规。
// 仅允许 HTTPS 的普通外链，避免不可信题库字段成为可执行链接。
export function safeSourceUrl(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

export function cpaSourceInfo(question) {
  const source = question.source
  const review = question.review
  const recognized = source?.kind === 'original-mock' || source?.kind === 'recall-inspired'
  const label = recognized
    ? (source.label || (source.kind === 'original-mock' ? '原创模拟题' : '回忆考点改编（非原题）'))
    : '题目来源未核实'
  const authorityUrl = safeSourceUrl(review?.authorityUrl)
  const reviewed = Boolean(authorityUrl && review?.date && review?.scope)
  const legal = question.note === 'Tax' || question.note === 'EconLaw'
  return {
    label,
    status: reviewed ? '有定向核验记录' : legal ? '法规口径待核' : '未登记逐题核验',
    applicable: reviewed ? review.applicable || '见核验范围（未单列适用期）' : legal ? '未确认适用期；考纲年份不代表法规适用年份' : null,
    review: reviewed ? { date: review.date, scope: review.scope, authorityUrl } : null,
    referenceUrl: recognized ? safeSourceUrl(source.referenceUrl) : null,
    referenceAuthorityUrl: recognized ? safeSourceUrl(source.authorityUrl) : null,
    referenceLabel: source?.kind === 'recall-inspired' ? '回忆考点参考（非原题出处证明）' : '编题参考（不代表逐题核验）'
  }
}
