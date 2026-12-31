import assert from 'node:assert/strict'
import katex from 'katex'
import { explanationParts } from '../../docs/.vitepress/theme/quiz-explanation.js'

export function checkExplanation({ id, explanation }) {
  assert.ok(explanation?.trim(), id + ' 解析为空')
  // 允许 2+4+…+100 等序列，只拦截算符后直接跳入中文结论的断式。
  assert.doesNotMatch(explanation, /[×÷+=·]\s*…+\s*\p{Script=Han}/u, id + ' 解析算式疑似中断')
  for (const [i, part] of explanationParts(explanation).entries()) {
    if (i % 2 === 0) {
      assert.doesNotMatch(part, /\\[()]/, id + ' 解析公式定界符未配对')
      continue
    }
    const source = part.slice(2,-2)
    assert.ok(source.trim(), id + ' 解析公式为空')
    assert.doesNotMatch(source, /(?<!\\)[_^]\s*(?:\{\s*\}|\d(?:\d|\.\d))/, id + ' 解析公式上下标异常')
    katex.renderToString(source, { strict:false, trust:false, throwOnError:true })
  }
}
