// 课程题库用显式的 \( … \) 标记公式。保留代码、金额和寄存器名中的美元符号。
export function explanationParts(text) {
  return text.split(/(\\\([^\n]*?\\\))/g)
}
