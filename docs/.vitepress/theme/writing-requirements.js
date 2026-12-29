// 写作练习以每道题的英文题干为准，不按等级推测时长或字数。
export function writingRequirements(prompt = '') {
  const time = prompt.match(/\ballowed\s+(\d+)\s+minutes?\b/i)
  const range = prompt.match(/\b(\d+)\s*[-–—]\s*(\d+)\s+words\b/i)
  return {
    minutes: time ? Number(time[1]) : null,
    minWords: range ? Number(range[1]) : null,
    maxWords: range ? Number(range[2]) : null
  }
}

// 与原有草稿计数口径一致：英文单词，用于范文检查。
export function englishWordCount(text = '') {
  return text.match(/[A-Za-z']+/g)?.length || 0
}
export function writingWordRange(requirements) {
  const { minWords, maxWords } = requirements
  return minWords !== null && maxWords !== null ? `${minWords}–${maxWords} 词` : ''
}

export function writingPlaceholder(requirements) {
  const range = writingWordRange(requirements)
  return range ? `在这里写下你的作文（按题目要求 ${range}）…` : '在这里按题目要求完成写作…'
}
