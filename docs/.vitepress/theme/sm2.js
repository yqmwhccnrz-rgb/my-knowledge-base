// 简化 SM-2 间隔重复算法（P1-1）。纯函数，无副作用，便于单元测试。
// 反馈四档：again(忘记) / hard(困难) / good(一般) / easy(简单)。

export const RATINGS = ['again', 'hard', 'good', 'easy']

// 首次复习间隔（天）
const FIRST = { again: 1, hard: 1, good: 3, easy: 5 }

/**
 * 根据一次复习反馈计算下一次复习状态。
 * @param {object} card 复习卡：{ repetitions, interval, ease, lastReviewedAt }
 * @param {string} rating 反馈档位
 * @param {number|Date} now 当前时间戳（毫秒），可注入以便测试
 * @returns {object} 新的 { repetitions, interval, ease, mastered, lastReviewedAt, nextReviewAt, lapses }
 */
export function review(card = {}, rating = 'good', now = Date.now()) {
  if (!RATINGS.includes(rating)) throw new Error('invalid rating: ' + rating)
  const t = typeof now === 'number' ? now : now.getTime()
  const reps = card.repetitions || 0
  let interval = card.interval || 0
  let ease = card.ease || 2.5
  let lapses = card.lapses || 0
  let nextRep = reps

  if (rating === 'again') {
    nextRep = 0
    interval = 1
    lapses += 1
    ease = Math.max(1.3, ease - 0.2)
  } else {
    nextRep = reps + 1
    if (nextRep === 1) {
      interval = FIRST[rating]
    } else if (nextRep === 2) {
      interval = rating === 'hard' ? 3 : rating === 'easy' ? 8 : 6
    } else {
      const mult = rating === 'hard' ? 1.2 : rating === 'easy' ? ease + 0.3 : ease
      ease = Math.max(1.3, Math.min(3.0, ease + (rating === 'good' ? 0 : rating === 'easy' ? 0.1 : -0.15)))
      interval = Math.max(1, Math.round(interval * mult))
    }
    interval = Math.min(interval, 365)
  }

  const DAY = 86400000
  const nextReviewAt = new Date(t + interval * DAY).toISOString()
  // 连续 3 次正确、间隔已超过 21 天视为掌握
  const mastered = rating !== 'again' && nextRep >= 3 && interval >= 21
  return {
    repetitions: nextRep,
    interval,
    ease: Math.round(ease * 100) / 100,
    lapses,
    mastered,
    lastReviewedAt: new Date(t).toISOString(),
    nextReviewAt
  }
}

/** 是否到期需要复习（无 nextReviewAt 视为到期） */
export function isDue(card, now = Date.now()) {
  if (!card || !card.nextReviewAt) return true
  const t = typeof now === 'number' ? now : now.getTime()
  return new Date(card.nextReviewAt).getTime() <= t
}
