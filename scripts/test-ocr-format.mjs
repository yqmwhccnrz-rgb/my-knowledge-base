// Legacy OCR questions: enforce Han-to-Han whitespace cleanup without rewriting
// answer strings, mathematical/technical boundaries, or deliberate separators.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url),'utf8'))
const byId = new Map(bank.map(q=>[q.id,q]))
const hanGap=/(?<=\p{Script=Han})[ \t\u00a0\u3000]+(?=\p{Script=Han})/u
const cleanupScope=/^(?:tax|acc|mac)\d+$/
const separators=new Map([
  ['tax202','万元 应纳税所得额'],
  ['tax238','盈利 选项B']
])
for (const q of bank.filter(q=>cleanupScope.test(q.id))) {
  const text=[q.question,q.explanation,...(q.options||[])]
  for (let s of text) {
    const separator=separators.get(q.id)
    if(separator) s=s.replace(separator,separator.replace(' ',''))
    assert.doesNotMatch(s,hanGap,q.id+' 剩余 OCR 汉字断词')
  }
}
for (const [id,text] of separators) assert.ok(byId.get(id).explanation.includes(text),id+' 说明应保持段间分隔')
const decimals = [
  ['tax090',['1623.76'],(160000+4000)/1.01*.01,'1623.76'],
  ['tax096',['271.43'],1900/(1-.09)*.13,'271.43'],
  ['tax107',['10.2'],15-60*.08,'10.20'],
  ['tax155',['45.2','22.6'],(45.2+22.6)/(1+.13)*.13-6+45.2/(1+.13)*.11+1000*200*.005/10000,'6.30'],
  ['tax165',['2.89'],(50+5)/(1-.05)*.05,'2.89']
]
for (const [id,values,computed,expected] of decimals) {
  const {explanation}=byId.get(id)
  for (const value of values) assert.ok(explanation.includes(value),id+' 小数点后数字未拼合：'+value)
  assert.doesNotMatch(explanation,/\d\.[ \t\u00a0\u3000]+\d/,id+' 存在小数点断裂')
  assert.equal(computed.toFixed(2),expected,id+' 数值复算')
}
// Answers and option-display whitespace with distinct semantic parts intentionally preserved.
assert.ok(byId.get('ds83').answer.includes('贪心选择性质 与 最优子结构'))
assert.ok(byId.get('ds89').answer.includes('最优子结构 与 重叠子问题'))
assert.ok(byId.get('coa29').options.includes('[X]补 + [Y]补 再取反'))
assert.ok(byId.get('os98').options.includes('机密性 与 认证/完整性/不可抵赖'))
console.log('OCR格式检查通过：历史税法、会计、宏观断词，5题6处小数点及有意分隔保留')
