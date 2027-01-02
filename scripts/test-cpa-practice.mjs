import assert from 'node:assert/strict'
import fs from 'node:fs'
import katex from 'katex'
import { cpaSourceInfo, safeSourceUrl } from '../docs/.vitepress/theme/cpa-source.js'
import { cpaBank, chapterOf, poolFor, sessionIds, drawQuestionId, sessionScope, restoreOrderedSession, hasAnswer, resultFor, restoreSession } from '../docs/.vitepress/theme/cpa-practice.js'
import { generalQuizOptions, generalQuizBank } from '../docs/.vitepress/theme/quiz-grade.js'
const read = file => JSON.parse(fs.readFileSync(new URL('../docs/public/data/' + file + '.json', import.meta.url)))
const subjects = read('subjects')
const allQuestions = read('questions')
const bank = cpaBank(allQuestions, subjects)
const ordinaryOptions = generalQuizOptions(subjects)
const ordinary = generalQuizBank(allQuestions, [{key: 'all'}, ...ordinaryOptions])
const cpaIds = new Set(bank.map(q => q.id))
const cpaKeys = new Set(bank.map(q => q.note))
assert.ok(ordinaryOptions.every(s => !cpaKeys.has(s.key)))
assert.ok(ordinary.every(q => !cpaIds.has(q.id) && !cpaKeys.has(q.note)))
assert.equal(ordinary.length + bank.length, allQuestions.length)
assert.deepEqual(generalQuizBank(allQuestions, [{key: 'all'}]), [])
console.log('普通习题与 CPA 题库完全分离：普通 ' + ordinary.length + ' 题，CPA ' + bank.length + ' 题')
assert.equal(new Set(bank.map(q => q.note)).size, 6)
assert.equal(new Set(bank.map(q => q.id)).size, bank.length)
for (const q of bank) {
  assert.ok(typeof q.explanation === 'string' && q.explanation.trim().length > 0, q.id + ': 缺少解析')
  assert.doesNotMatch(q.explanation, /^(?:暂无解析|本题为计算分析题[，,].*(?:参考答案|结论|计算过程).*)$/u, q.id + ': 占位解析')
  for (const content of [q.question, ...(q.options || []), q.explanation, ...(q.type === 'essay' ? [q.answer] : [])]) {
    for (const match of content.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) {
      katex.renderToString(match[1] ?? match[2], { throwOnError: true, strict: 'ignore' })
    }
  }
  assert.ok(hasAnswer(q, q.answer), q.id)
  assert.equal(resultFor(q, q.answer), q.type === 'essay' ? null : true, q.id)
  assert.equal(hasAnswer(q, null), false, q.id)
  if (q.type === 'multi') assert.equal(resultFor(q, [...q.answer].reverse()), true, q.id)
}
// 已修订的旧题：校验判分与计算结果，避免之后重新导题覆盖。
const byQuestionId = new Map(bank.map(q => [q.id, q]))
assert.deepEqual(byQuestionId.get('tax388').answer, [1, 2, 3])
assert.equal(byQuestionId.get('tax514').options[byQuestionId.get('tax514').answer], '18400')
assert.match(byQuestionId.get('tax185').answer, /20×0\.025=9\.59/)
assert.match(byQuestionId.get('tax326').answer, /300×2%=6 万元/)
assert.match(byQuestionId.get('acc262').answer, /原材料入账=137×20\/100=27\.4/)
// 2026-12-29 定向复核：记录本次核验依据，不冒充原题来源。
assert.deepEqual(byQuestionId.get('tax095').answer, [1, 3])
assert.match(byQuestionId.get('tax095').options[1], new RegExp((9200 / 1.03 * .02).toFixed(2)))
assert.match(byQuestionId.get('tax095').options[3], new RegExp((20000 / 1.13 * .13).toFixed(2)))
assert.equal(byQuestionId.get('tax087').options[byQuestionId.get('tax087').answer], ((1650 + 45) / 1.03 * .03).toFixed(2))
assert.match(byQuestionId.get('tax087').question, /清包工.*1650.*45.*简易计税/)
assert.deepEqual(byQuestionId.get('tax008').answer, [1, 2, 3])
assert.match(byQuestionId.get('elq128').explanation, /LPR/)
assert.match(byQuestionId.get('tax106').explanation, /修理修配/)
for (const q of bank.filter(q => q.review)) {
  assert.match(q.review.date, /^\d{4}-\d{2}-\d{2}$/, q.id)
  assert.ok(q.review.scope && q.review.authorityUrl.startsWith('https://'), q.id)
}
console.log('CPA 全题库解析非空、无旧占位解析、公式可渲染，关键修订题回归通过')
// 2027-01-02 CPA 会计题库核对：防止旧答案、单位与拼接题污染重新导入。
for (const [id, answer] of Object.entries({
  acc050: [1, 3], acc087: [0, 2], acc134: [0, 1, 2], acc179: [0, 2, 3],
  acc222: [1, 3], acc281: [0, 2], acc291: [0, 2, 3], acc298: [0, 1, 2],
  acc372: 3, acc376: [0, 1, 2, 3],
})) assert.deepEqual(byQuestionId.get(id).answer, answer, id)
assert.equal(byQuestionId.get('acc373').options[1], '业务活动表')
assert.match(byQuestionId.get('acc212').options[0], new RegExp((70000 - 50000 / 1.13 * .13).toFixed(2) + '元'))
assert.match(byQuestionId.get('acc214').options[1], /220万元/)
assert.match(byQuestionId.get('acc103').explanation, /1106.61万元/)
assert.match(byQuestionId.get('acc298').explanation, /递延所得税资产60×25%=15万元/)
assert.ok(byQuestionId.get('acc353').options.every(option => !option.includes('[计算问答题]')))
// 2027-01-02：财管公式、计算题及关键适用条件复算。
assert.equal(byQuestionId.get('fcm28').answer, 1)
assert.match(byQuestionId.get('fcm28').options[1], /净现值/)
assert.match(byQuestionId.get('fcm70').question, /交互分配前.*交互后的费用/)
assert.match(byQuestionId.get('fcm119').question, /绝对价值增量/)
assert.match(byQuestionId.get('fcm46').question, /有税MM/)
assert.match(byQuestionId.get('fcm158').explanation, /目标净利润.*T.*I/)
assert.match(byQuestionId.get('fcm100').explanation, /未摊销部分计入调整后的资本/)
const fcm = (batch, n) => byQuestionId.get(`fcm-mock-202612${batch}-${String(n).padStart(2, '0')}`)
const choiceValue = (batch, n, value, digits = 0, suffix = '') => {
  const q = fcm(batch, n)
  assert.equal(q.options[q.answer], value.toFixed(digits) + suffix, q.id)
}
const essayHas = (batch, n, ...values) => {
  const q = fcm(batch, n)
  for (const value of values) assert.ok(q.answer.includes(String(value)), q.id + ': ' + value)
}
// 逐项按题干数据计算，不依赖原答案索引。
choiceValue(25, 1, (240-30)/(120-30), 2)
choiceValue(25, 2, 3+1.4*(9-3), 1, '%')
choiceValue(25, 3, .4*6*(1-.25)+.6*12, 1, '%')
choiceValue(25, 4, -100+66/1.1+72.6/1.1**2)
choiceValue(25, 5, Math.max(52-40,0)-4)
choiceValue(25, 6, Math.sqrt(2*7200*50/2))
assert.equal(fcm(25, 7).options[fcm(25, 7).answer], `${1200*(11-10)}元不利`)
choiceValue(25, 8, 90000/(120-75))
essayHas(25, 17, (-270+100*.9259+100*.8573+130*.7938).toFixed(2))
essayHas(25, 18, (2.5+1.25*6).toFixed(0), '3.75', '8.125')
essayHas(25, 19, 320000/(80-48), 15000*(80-48)-320000, Math.ceil((320000+160000/(1-.25))/(80-48)))
essayHas(25, 20, 1600*(7.5-8), (1600-500*3)*8)
choiceValue(26, 1, (180-20)/(1200-400)*100, 0, '%')
choiceValue(26, 2, 60*1.7833+1000*.8573, 2)
choiceValue(26, 3, (2*1.05/40+.05)*100, 2, '%')
choiceValue(26, 4, (300-180-40)*(1-.25)+40)
choiceValue(26, 5, 6+45.283-50, 2)
choiceValue(26, 6, 2000+600*.25)
choiceValue(26, 7, (1000-600)/(1000-600-200))
choiceValue(26, 8, 70+45-50)
choiceValue(26, 9, 90000/(800+200*.5)*800)
choiceValue(26, 10, 150-1000*.09)
essayHas(26, 21, (230-80-125)*.75+125, (-540+143.75*3.1699+40*.683).toFixed(2))
essayHas(26, 22, (120/(.09-.03)).toFixed(0), (120/(.09-.03)-500).toFixed(0))
essayHas(26, 23, Math.abs(3200*(7.5-8)), (3200-1000*3)*8)
essayHas(26, 24, 240000/40, 8000*40-240000, 280000/40)
essayHas(26, 25, 5000+1000-800, (5000+1000-800)*2+1500-1200, ((5000+1000-800)*2+1500-1200)*6)
choiceValue(26, 26, 360000/120*30/2000)
choiceValue(26, 27, 9600+12000*.15-1300)
choiceValue(26, 28, 82-500*.12)
assert.equal(fcm(26, 29).options[fcm(26, 29).answer], `${(1700-800*2)*30}元不利`)
choiceValue(26, 30, 860-1200*.6)
assert.equal(fcm(26, 31).options[fcm(26, 31).answer], `增加${60*(66/2-84/3)}元`)
essayHas(26, 36, 80*.35+100*.6, 15-(12+80*.35+100*.6-95))
essayHas(26, 37, '30,000', ((30000-20000)/30000*100).toFixed(2))
choiceValue(26, 38, 6*1.5*2.4, 1, '%')
choiceValue(26, 39, ((1+.08/2)**2-1)*100, 2, '%')
choiceValue(26, 40, 3+1.3*(9-3), 1, '%')
choiceValue(26, 41, Math.max(52-45,0)-4)
choiceValue(26, 42, (500-300)/(500-300-120), 1)
assert.match(fcm(26, 45).options[0], new RegExp((Math.sqrt(2*.5**2*.2**2)*100).toFixed(2)))
assert.match(fcm(26, 45).options[1], /0\.02/)
essayHas(26, 46, (.4*6*.75+.6*12).toFixed(0), (.4*6*.25).toFixed(1))
essayHas(26, 47, (-100+60/1.1+60/1.1**2).toFixed(2))
console.log('CPA财管关键条件与43道数值题复算回归通过')
// 审计准则口径：集体重要性、回函例外、抽样与风险应对、报告。
const au = n => byQuestionId.get('auq'+String(n).padStart(3,'0'))
assert.equal(au(128).answer,0)
assert.match(au(128).explanation,/不要求单独确定组成部分重要性/)
assert.match(au(20).explanation,/连续三年.*第三年发表意见后终止/)
assert.match(au(32).explanation,/控制有效.*同质.*不符率很低/)
assert.match(au(38).explanation,/异常错报.*接近可容忍错报/)
assert.match(au(45).options[2],/经评价明确/)
assert.match(au(63).explanation,/补偿控制.*仅实质性程序不足/)
assert.match(au(95).explanation,/不重要且重大错报风险很低/)
assert.match(au(110).options[0],/作为特别风险/)
assert.match(au(132).options[1],/是否构成特别风险/)
assert.match(au(133).options[2],/截至审计报告日发生的事项/)
assert.match(au(138).explanation,/征求意见稿.*尚不是生效准则/)
assert.match(au(145).explanation,/无主动.*但若知悉/)
assert.match(au(178).explanation,/业务中止日后60天.*报告日或业务中止日起至少10年/)
assert.match(byQuestionId.get('auq-mock-20261226-46').answer,new RegExp(String(560-480)+'万元'))
console.log('CPA审计关键准则口径和数值示例回归通过')
// Strategy round 29: consistent case classifications and unambiguous questions.
const strategy = n => byQuestionId.get('strq'+String(n).padStart(3,'0'))
const strategyMock = n => byQuestionId.get('strq-mock-20261226-'+String(n).padStart(2,'0'))
assert.equal(strategy(17).answer, 3)
assert.match(strategy(17).options[3], /法定权来自被认可的职权/)
assert.match(strategy(17).explanation, /不能相加/)
assert.equal(strategy(93).answer, 0)
assert.match(strategy(93).question, /同时指出.*优势.*局限/)
assert.equal(strategy(113).answer, 1)
assert.match(strategy(113).options[1], /审议批准利润分配方案/)
assert.match(strategy(123).explanation, /可能性、后果.*优先处理顺序/)
assert.equal(strategy(128).answer, 0)
assert.match(strategy(128).question, /10个交易日.*90%分位点/)
assert.match(strategy(128).explanation, /不超过10%.*不是绝对最大损失/)
assert.equal(strategyMock(10).options[strategyMock(10).answer], '汇率风险（市场风险）')
assert.match(strategyMock(20).explanation, /利率变动属于市场风险/)
assert.match(strategyMock(24).answer, /第139条.*关联董事不得表决/)
assert.match(strategyMock(25).answer, /汇率波动（按CPA五类风险为市场风险）/)

// Economic law round 30: current statutory conditions and version distinctions.
const law = n => byQuestionId.get('elq'+String(n).padStart(3,'0'))
assert.deepEqual(law(79).answer,[0,1])
assert.match(law(79).explanation,/无法联系或拒不配合.*公示45日/)
assert.equal(law(124).options[law(124).answer],'10 个工作日')
assert.match(law(124).question,/第19条.*工商登记后/)
assert.match(law(102).explanation,/普通债权清偿后有剩余/)
assert.match(law(58).question,/普通合伙企业/)
assert.match(law(133).explanation,/2026年2月1日.*低于5%.*低于1亿元/)
assert.match(law(161).answer,/本人所持本公司股份总数25%/)
assert.doesNotMatch(law(161).answer,/同一种类/)
assert.match(law(144).explanation,/2025年1月1日起.*不予办理/)
assert.match(byQuestionId.get('elq-mock-20261226-36').answer,/合计36万元/)
assert.match(byQuestionId.get('elq-mock-20261226-37').answer,/追偿30万元/)

// 来源和专业核验独立；拒绝把考生回忆改编、编题依据或未登记历史题误标成真题。
for (const q of bank) {
  const info = cpaSourceInfo(q)
  if (!q.source) assert.equal(info.label, '题目来源未核实', q.id)
  else {
    assert.ok(['original-mock', 'recall-inspired'].includes(q.source.kind), q.id)
    assert.ok(q.source.label && safeSourceUrl(q.source.referenceUrl), q.id)
    assert.match(q.source.batch, /^\d{4}-\d{2}-\d{2}$/, q.id)
    if (q.source.authorityUrl) assert.ok(safeSourceUrl(q.source.authorityUrl), q.id)
    if (q.source.kind === 'recall-inspired') assert.match(info.label, /改编.*非原题/, q.id)
    else assert.match(info.label, /原创模拟题/, q.id)
  }
  if (q.review) {
    assert.ok(info.review, q.id)
    const date = new Date(q.review.date + 'T00:00:00Z')
    assert.ok(Number.isFinite(date.getTime()) && date.toISOString().startsWith(q.review.date), q.id)
    if (q.review.date === '2026-12-31') assert.ok(q.review.applicable && q.review.scope, q.id)
  } else {
    assert.equal(info.review, null, q.id)
    if (['Tax','EconLaw'].includes(q.note)) assert.match(info.status, /待核/, q.id)
  }
}
const taxReview = cpaSourceInfo(byQuestionId.get('tax-mock-20261225-17'))
assert.match(taxReview.applicable, /2026-01-01/)
assert.match(taxReview.review.scope, /27万元/)
const companyReview = cpaSourceInfo(byQuestionId.get('elq076'))
assert.equal(companyReview.label, '题目来源未核实')
assert.match(companyReview.applicable, /2024-07-01/)
assert.match(companyReview.review.scope, /第14、15条/)
assert.match(byQuestionId.get('elq076').options[0], /法律规定不得.*应遵守/)
assert.match(byQuestionId.get('elq073').options[1], /本公司股份总数/)
assert.doesNotMatch(byQuestionId.get('elq073').options[1], /同一种类/)
assert.ok(byQuestionId.get('elq078').question.includes('不包括因合并、分立'))
assert.equal(safeSourceUrl('javascript:alert(1)'), null)
assert.equal(safeSourceUrl('https://user:pass@example.org/'), null)
assert.equal(safeSourceUrl('/unverified'), null)
assert.equal(safeSourceUrl('https://example.org/'), 'https://example.org/')
console.log('CPA 来源分类、适用期、核验范围和安全链接校验通过')
// 第五轮逐题法规口径；保留原题号、正确选项索引与题源的不确定性。
for (const [id, answer, scope] of [
  ['tax016', 2, /第9号/],
  ['tax058', 1, /第25号/],
  ['tax172', 3, /第11号/],
  ['tax287', 2, /个人所得税法第6条/],
  ['tax318', [0, 1, 3], /第57号/],
  ['elq157', [0, 1, 2, 3], /第84、160、214条/]
]) {
  const q = byQuestionId.get(id)
  assert.deepEqual(q.answer, answer, id)
  const info = cpaSourceInfo(q)
  assert.equal(info.label, '题目来源未核实', id)
  assert.match(info.review.scope, scope, id)
  assert.match(info.status, /有定向核验记录/, id)
  assert.ok(q.review.applicable, id)
}
assert.match(byQuestionId.get('tax058').review.applicable, /9月1日.*1—8月未处理/)
assert.match(byQuestionId.get('tax318').review.applicable, /2024—2027/)
const taxNotes = fs.readFileSync(new URL('../docs/notes/tax.md', import.meta.url), 'utf8')
assert.match(taxNotes, /同一张发票的金额栏分别注明/)
assert.match(taxNotes, /出口适用增值税退（免）税政策，且为购进或委托加工收回/)
assert.match(taxNotes, /没有综合所得.*60 000 元\/年/)
console.log('六道现行法规题的适用期、答案索引、来源及笔记口径回归通过')


// 2027消费税改革：校验历史题期限、新规题来源与独立数值核算。
for (const [id, val, digits] of [
  ['tax152', 500*.56+150*100/10000-100*.30*.70, 1],
  ['tax153', 1003*12*.09, 2],
  ['tax154', 113/1.13*.5*.10, 0],
  ['tax155', 45.2/1.13*.11+1000*200*.005/10000+(45.2+22.6)/1.13*.13-6, 1],
  ['tax156', (50000*1.1+20000*.5)/.8*.2+20000*.5, 0],
  ['tax157', 8000*.05, 0], ['tax158',300*.05+300/1500*100*.05,0],
  ['tax159',100*.10,0], ['tax160',(15000*1.1+1000)/.8*.2+1000,0],
  ['tax161',150*10*(.12+.10),0], ['tax162',70*.10-20*1.14/.9*.10,2],
  ['tax163',100000*.15,0], ['tax164',((100*1.1*1.2)*.9+5+12)/.7*.30,1],
  ['tax165',200*.05-55/.95*.05*.6,2], ['tax166',50*(.13+.20),1],
  ['tax167',100*220,0], ['tax168',0,0], ['tax169',60000/.85*.15,2],
  ['tax-mock-20270102-02',92*(.05+.10),1],
  ['tax-mock-20270102-03',200*.10+100*.15,0],
  ['tax-mock-20270102-04',339/1.13*.15,0],
  ['tax-mock-20270102-05',20*.05,0],
  ['tax-mock-20270102-06',10*1.06/.95*.05,2]
]) {
  const q=byQuestionId.get(id)
  assert.equal(Number(q.options[q.answer]),Number(val.toFixed(digits)),id)
}
for (const n of [138,140,151,171]) {
  const q=byQuestionId.get('tax'+n)
  assert.match(q.question,/2026年/)
  assert.match(q.review.applicable,/历史题/)
}
for (const n of [1,2,3,4,5,6,7]) {
  const q=byQuestionId.get('tax-mock-20270102-0'+n)
  assert.equal(q.source.kind,'original-mock')
  assert.match(q.review.applicable,/2027年1月1日/)
}
assert.match(taxNotes,/现行14个；旧制15个/)
assert.match(taxNotes,/3 月 1 日起按新规征税/)
assert.match(taxNotes,/烟花爆竹.{0,30}10%.*5%/)
console.log('消费税旧制题、新规题及22项计税数值回归通过')

// 按现有笔记标题核对过的分章修订；跨章题、未编号的导论或附录仍保留在科目入口。
const verifiedChapterIds = {
  1: ['ml6', 'auq193'],
  2: ['c9', 'c11', 'f1', 'ml9', 'ml10', 'ml21', 'ml22'],
  3: ['ml33', 'ml34', 'ml35', 'ml36', 'ml39', 'ml40', 'ml41', 'ml42'],
  4: ['c28', 'ml48', 'ml51', 'ml52'],
  5: ['c10', 'ml57', 'ml61', 'ml62', 'ml66', 'ml67'],
  6: ['ml68', 'ml69', 'ml70', 'ml71', 'ml72', 'ml73', 'ml74', 'ml75', 'ml76', 'ml77', 'ml78', 'ml79', 'macx19'],
  7: ['ml81', 'ml83', 'ml84', 'ml86', 'ml87'],
  8: ['f9', 'ml88', 'ml89', 'ml95'],
  9: ['java186'], 12: ['elq155'], 21: ['auq192']
}
const chapterQuestionById = new Map(allQuestions.map(q => [q.id, q]))
const noteLinks = read('question-links')
for (const [chapter, ids] of Object.entries(verifiedChapterIds)) {
  for (const id of ids) {
    const q = chapterQuestionById.get(id)
    assert.ok(q, id + ': 题目应保留')
    assert.equal(chapterOf(q), chapter, id)
    assert.ok(noteLinks[q.note].chapters[chapter], id + ': 笔记应包含对应章节')
    assert.ok(poolFor(allQuestions, q.note, chapter).some(item => item.id === id), id + ': 应能从按章练习抽到')
  }
}
for (const id of ['fin001', 'cd7', 'cd8', 'pg6', 'elq156', 'auq188', 'econ130', 'db138', 'micro140']) {
  assert.equal(chapterOf(chapterQuestionById.get(id)), 'other', id + ': 不应强行归入单章')
}
console.log('52 道题的章节归类、真实章节与按章抽题回归通过')
assert.ok(bank.filter(q => q.note === 'FCM').every(q => chapterOf(q) !== 'other'))
assert.ok(poolFor(bank, 'Accounting', '1').every(q => q.note === 'Accounting' && chapterOf(q) === '1'))
const ordered = sessionIds(bank, false)
const random = sessionIds(bank, true, () => 0)
assert.equal(random.length, ordered.length)
assert.equal(new Set(random).size, bank.length)
assert.notDeepEqual(random, ordered)
assert.deepEqual([...random].sort(), [...ordered].sort())
const restored = restoreSession({ ids: ['gone', ordered[0], ordered[1]], index: 2, records: { gone: {}, [ordered[1]]: { submitted: true } } }, bank)
assert.equal(restored.index, 1)
assert.equal(restored.ids.length, 2)
assert.equal(restored.records[ordered[1]].submitted, true)
assert.equal(restoreSession({ ids: ['gone'] }, bank), null)
// 随机一题不创建整组题；单题范围可重复，多题范围不会连续抽中当前题。
const accounting = poolFor(bank, 'Accounting', 'all')
const ch1 = poolFor(bank, 'Accounting', '1')
const currentId = ch1[0].id
assert.ok(ch1.some(q => q.id === drawQuestionId(ch1, currentId, () => 0)))
assert.notEqual(drawQuestionId(ch1, currentId, () => 0), currentId)
assert.equal(drawQuestionId([ch1[0]], currentId, () => 0), currentId)
assert.equal(drawQuestionId([], currentId), null)
const legacySession = { kind: 'order', ids: sessionIds(accounting.slice(0, 12), false), index: 4, records: { [accounting[4].id]: { answer: 0, submitted: true, correct: false } } }
const legacyFull = { ...legacySession, ids: sessionIds(accounting, false) }
assert.deepEqual(sessionScope(legacyFull, bank), { subject: 'Accounting', chapter: 'all' })
assert.deepEqual(sessionScope({ ids: sessionIds(ch1, false) }, bank), { subject: 'Accounting', chapter: '1' })
const migrated = restoreOrderedSession(legacySession, accounting, 'Accounting', 'all')
assert.equal(migrated.ids.length, accounting.length)
assert.equal(migrated.ids[migrated.index], accounting[4].id)
assert.deepEqual(migrated.records, legacySession.records)
assert.equal(restoreOrderedSession(null, [], 'Accounting', '1'), null)
console.log('逐题随机、旧版进度范围与顺序练习续刷测试通过')

// 补充题必须标注来源性质并归入现有章节，且不能与原题重复。
const supplements = bank.filter(q => q.source?.batch)
const legacyStems = new Set(bank.filter(q => !q.source?.batch).map(q => q.question.trim()))
const supplementStems = new Set()
for (const q of supplements) {
  assert.match(q.source.batch, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(['original-mock', 'recall-inspired'].includes(q.source.kind), q.id)
  assert.ok(q.source.label && q.source.referenceUrl.startsWith('https://'), q.id)
  if (q.source.authorityUrl) assert.ok(q.source.authorityUrl.startsWith('https://'), q.id)
  assert.notEqual(chapterOf(q), 'other', q.id)
  assert.ok(!legacyStems.has(q.question.trim()) && !supplementStems.has(q.question.trim()), q.id)
  supplementStems.add(q.question.trim())
}
const firstBatch = supplements.filter(q => q.source.batch === '2026-12-25')
assert.equal(firstBatch.length, 120)
for (const key of cpaKeys) assert.equal(firstBatch.filter(q => q.note === key).length, 20)
const secondBatch = supplements.filter(q => q.source.batch === '2026-12-26')
assert.equal(secondBatch.length, 292)
for (const key of cpaKeys) {
  const subjectBatch = secondBatch.filter(q => q.note === key)
  const extraAccounting = key === 'Accounting'
  assert.equal(subjectBatch.length, extraAccounting ? 57 : 47)
  assert.equal(subjectBatch.filter(q => q.type === 'choice').length, extraAccounting ? 27 : 21)
  assert.equal(subjectBatch.filter(q => q.type === 'multi').length, extraAccounting ? 19 : 17)
  assert.equal(subjectBatch.filter(q => q.type === 'essay').length, extraAccounting ? 11 : 9)
  for (const q of subjectBatch) {
    assert.equal(q.source.kind, 'original-mock', q.id)
    if (q.type !== 'essay') assert.equal(new Set(q.options).size, 4, q.id)
    if (q.type !== 'essay') {
      const keys = q.type === 'multi' ? q.answer : [q.answer]
      if (q.type === 'multi') assert.ok(keys.length >= 2, q.id)
      assert.equal(new Set(keys).size, keys.length, q.id)
      assert.ok(keys.every(k => Number.isInteger(k) && k >= 0 && k < q.options.length), q.id)
    }
    for (const value of [q.question, ...(q.options || []), q.explanation, ...(q.type === 'essay' ? [q.answer] : [])]) {
      const formulas = value.match(/\$[^$]+\$/g) || []
      assert.equal((value.match(/\$/g) || []).length, formulas.length * 2, q.id)
      for (const formula of formulas) katex.renderToString(formula.slice(1, -1), { throwOnError: true, strict: 'ignore' })
    }
  }
}
console.log('新增292题的题型配比、选项唯一性与KaTeX公式校验通过')

console.log('补充题来源、分章与题干去重校验通过：' + supplements.length + ' 题')
console.log('CPA 题库、章节、判分、随机去重与进度恢复测试通过：' + bank.length + ' 题')

// 本轮改动前保存的旧选项索引不可用于新题；其余作答及游标单独保存。
const { CPA_RECORD_REVISION, compatibleRecords } = await import('../docs/.vitepress/theme/cpa-practice.js')
const oldRecords = { elq004: {answer:1,submitted:true}, auq003: {answer:1,submitted:true}, tax001: {answer:0,submitted:true} }
assert.deepEqual(compatibleRecords({records:oldRecords}), {tax001:oldRecords.tax001})
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:oldRecords}),oldRecords)
assert.deepEqual(compatibleRecords({}),{})
const r2Records = {...oldRecords, fcm28:{answer:3,submitted:true}, acc298:{answer:[0,1,2,3],submitted:true}, fcm27:{answer:0,submitted:true}}
const preservedR2 = {...oldRecords, fcm27:r2Records.fcm27}
assert.deepEqual(compatibleRecords({revision:'20261231-r2',records:r2Records}),preservedR2)
assert.deepEqual(compatibleRecords({records:r2Records}),{tax001:oldRecords.tax001,fcm27:r2Records.fcm27})
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r2Records}),r2Records)
const r3Records = {...r2Records, auq128:{answer:1,submitted:true}, auq129:{answer:0,submitted:true}}
const {auq128: discarded128, ...preservedR3} = r3Records
assert.deepEqual(compatibleRecords({revision:'20270102-r3',records:r3Records}),preservedR3)
assert.deepEqual(compatibleRecords({revision:'20261231-r2',records:r3Records}),{...preservedR2,auq129:r3Records.auq129})
assert.deepEqual(compatibleRecords({records:r3Records}),{tax001:oldRecords.tax001,fcm27:r2Records.fcm27,auq129:r3Records.auq129})
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r3Records}),r3Records)
const r4Records = {...r3Records, elq079:{answer:[0,1,2],submitted:true}, elq124:{answer:2,submitted:true}}
assert.deepEqual(compatibleRecords({revision:'20270102-r4',records:r4Records}),r3Records)
assert.deepEqual(compatibleRecords({revision:'20270102-r3',records:r4Records}),preservedR3)
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r4Records}),r4Records)
const vat = bank.find(q => q.id === 'tax039')
assert.equal(vat.type,'multi')
assert.deepEqual(vat.answer,[1,3])
assert.equal(resultFor(vat,[1]),false)
assert.equal(resultFor(vat,[1,3]),true)
assert.match(vat.explanation,/第25号公告第9条/)
const r5Records={...r4Records,tax039:{answer:1,submitted:true}}
assert.deepEqual(compatibleRecords({revision:'20270102-r5',records:r5Records}),r4Records)
assert.deepEqual(compatibleRecords({revision:'20270102-r4',records:r5Records}),r3Records)
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r5Records}),r5Records)





// 企业所得税：独立计算、限定条件、答卷版本迁移。
for (const [id,value] of [
 ['tax201',240],['tax202',500+5.5-5],['tax206',400*2*.04],
 ['tax213',(1500-1000-1000*.3)*.25],['tax230',80000-10000-15000+72000/0.9*.1+8000*.09],
 ['tax233',(6000-3000)*.06],['tax237',(8-6)*1000*.7],
 ['tax240',(8-7)*1000*.6],['tax243',(200-50-2)*.25*.20],
 ['tax244',(1000-100*.7)*.25],['tax248',300/.95*.05*.25],
 ['tax251',0],['tax252',(1000-500-100)*.25],['tax253',100*.85*.25],
 ['tax254',500*.25*.25],['tax255',(500+70-500*.12)*.25-30*.1],
 ['tax256',(50+6.5)*.25],['tax257',(500-400)*.25*.20]
]) {
 const q=byQuestionId.get(id)
 const option=q.options[q.answer]
 assert.ok(Math.abs(Number(option.match(/[0-9.]+/)[0])-value)<0.011,id)
}
assert.equal(byQuestionId.get('tax257').answer,1)
assert.match(byQuestionId.get('tax240').explanation,/低于85%/)
assert.match(byQuestionId.get('tax241').options[2],/原计税基础/)
assert.match(byQuestionId.get('tax273').answer,/149.32/)
assert.match(byQuestionId.get('tax271').answer,/95万元/)
assert.match(taxNotes,/被收购企业的亏损并不直接转到收购方/)
assert.match(taxNotes,/2026年第13号公告/)
const r6Records={...r5Records,tax240:{answer:2,submitted:true},tax243:{answer:0,submitted:true},tax257:{answer:0,submitted:true}}
assert.deepEqual(compatibleRecords({revision:'20270102-r6',records:r6Records}),r5Records)
assert.deepEqual(compatibleRecords({revision:'20270102-r5',records:r6Records}),r4Records)
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r6Records}),r6Records)

// 个人所得税：独立金额计算及题型迁移。
for(const [id,value] of [
 ['tax279',1500],['tax280',100000*.8*.7],['tax282',30000*.8*.3-2000],
 ['tax283',10000*.5*.2+5000*.2],['tax284',(10000-5000-2500-1000)*.03],
 ['tax300',(10000-2000)*.2-1000],['tax304',(3500-60-800-800)*.1],
 ['tax305',(10-8)*10000*.03],['tax308',(400000/5-60000)*.03*5],
 ['tax309',(100000-100000*.3)*.2],['tax310',(180000-50000*3)*.03],
 ['tax311',(900000-660000)*.2-1410],['tax312',Math.min(10000,8000*3)*.04*12],
 ['tax313',0],['tax314',12000*.03]
]) {
 const q=byQuestionId.get(id)
 assert.ok(Math.abs(Number(q.options[q.answer].match(/[0-9.]+/)[0])-value)<.011,id)
}
assert.deepEqual(byQuestionId.get('tax288').answer,[0,2,3])
const r7Records={...r6Records,tax276:{answer:2,submitted:true},tax282:{answer:1,submitted:true},tax284:{answer:1,submitted:true},tax288:{answer:2,submitted:true},tax290:{answer:[1,3],submitted:true},tax300:{answer:3,submitted:true},tax304:{answer:1,submitted:true}}
assert.deepEqual(compatibleRecords({revision:'20270102-r7',records:r7Records}),r6Records)
assert.deepEqual(compatibleRecords({revision:'20270102-r6',records:r7Records}),r5Records)
assert.deepEqual(compatibleRecords({revision:CPA_RECORD_REVISION,records:r7Records}),r7Records)
assert.match(taxNotes,/按月换算的综合所得税率表/)
assert.match(taxNotes,/国发〔2023〕13号/)

// 全库索引不可改变原题顺序、题型、考点、重复题干分组或任何题目所属分批。
{
  const { generalIndex, parseGeneralIndex, validateGeneralRows, verifyGeneralSubject, generalBatches, verifyGeneralBatch, GENERAL_BATCH_SIZE, cpaBatches, CPA_BATCH_SIZE } =
    await import('../docs/.vitepress/theme/question-partitions.js')
  validateGeneralRows(ordinary, ordinaryOptions.map(s=>s.key))
  const raw = generalIndex(ordinary)
  const rows = parseGeneralIndex(raw, ordinaryOptions.map(s=>s.key))
  assert.deepEqual(rows.map(q=>q.id),ordinary.map(q=>q.id))
  const rawStemByGroup=new Map(), groupByRawStem=new Map()
  for(let i=0;i<rows.length;i++){
    const q=rows[i], original=ordinary[i], stem=String(original.question||'').trim()
    if(rawStemByGroup.has(q.stemKey)) assert.equal(rawStemByGroup.get(q.stemKey),stem)
    if(groupByRawStem.has(stem)) assert.equal(groupByRawStem.get(stem),q.stemKey)
    rawStemByGroup.set(q.stemKey,stem)
    groupByRawStem.set(stem,q.stemKey)
  }
  for(const {key} of ordinaryOptions) {
    const subject=ordinary.filter(q=>q.note===key)
    validateGeneralRows(subject,[key])
    verifyGeneralSubject(rows,subject,key)
    if(subject.length) assert.throws(()=>verifyGeneralSubject(rows,subject.slice(1),key))
  }
  const genParts=generalBatches(rows)
  const ordinaryById=new Map(ordinary.map(q=>[q.id,q]))
  assert.equal(genParts.byId.size,ordinary.length)
  for(const [key,expected] of genParts.batches){
    const bank=expected.map(q=>ordinaryById.get(q.id))
    assert.ok(bank.length<=GENERAL_BATCH_SIZE)
    verifyGeneralBatch(expected,bank,expected[0].note)
    assert.throws(()=>verifyGeneralBatch(expected,bank.slice(1),expected[0].note))
    if (bank.length>1) assert.throws(()=>verifyGeneralBatch(expected,[bank[1],bank[0],...bank.slice(2)],expected[0].note))
    assert.ok(expected.every(q=>genParts.byId.get(q.id)===key))
    assert.deepEqual(read('questions-general-'+key),bank)
  }
  assert.throws(()=>parseGeneralIndex([raw[0],raw[0]],ordinaryOptions.map(s=>s.key)))
  assert.throws(()=>parseGeneralIndex([],ordinaryOptions.map(s=>s.key)))
  assert.throws(()=>parseGeneralIndex([[...raw[0].slice(0,2),'invalid',...raw[0].slice(3)]],ordinaryOptions.map(s=>s.key)))
  const example=ordinary.find(q=>q.type==='choice')
  assert.throws(()=>validateGeneralRows([], [example.note]))
  assert.throws(()=>validateGeneralRows([example,example], [example.note]))
  assert.throws(()=>validateGeneralRows([{...example,note:'CPA'}], [example.note]))
  assert.throws(()=>validateGeneralRows([{...example,answer:example.options.length}], [example.note]))
  assert.throws(()=>validateGeneralRows([{...example,question:''}], [example.note]))
  const index=bank.map(q=>({id:q.id,note:q.note,chapter:chapterOf(q)}))
  const {byId,batches}=cpaBatches(index)
  for(const q of index) assert.ok(batches.get(byId.get(q.id)).includes(q))
  for(const note of cpaKeys) {
    const ordered=[...batches.entries()].filter(([key])=>key.startsWith(note+'-b')).flatMap(([,v])=>v)
    assert.deepEqual(ordered,index.filter(q=>q.note===note))
  }
  assert.ok([...batches.values()].every(v=>v.length<=CPA_BATCH_SIZE))
  console.log('全科索引、原题去重关系及 CPA 分批原顺序校验通过')
}
