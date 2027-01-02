import { gradeQuestion } from './quiz-grade.js'

// 2026-12-31 第二轮：部分经济法选项索引和审计判断题语义变更。
// 旧进度保留当前位置及其余题的作答；仅清除受影响的旧记录，防止旧索引误判。
export const CPA_RECORD_REVISION = '20270102-r8'
const r2UpdatedQuestions = new Set(["elq004","elq030","elq112","elq105","elq115","elq053","elq055","elq114","elq-mock-20261225-01","elq032","elq085","elq041","elq026","elq-mock-20261226-28","elq063","elq043","elq120","elq052","elq061","elq151","elq140","elq036","elq-mock-20261226-29","elq082","elq137","elq130","elq088","elq135","elq047","elq108","elq-mock-20261226-08","elq144","auq003","auq036","auq043","auq051","auq056","auq060","auq112","auq163","auq192"])
// 2027-01-02：会计及财管答案索引修订。保留 r2 之后用户重新作答的经济法和审计记录。
const r3UpdatedQuestions = new Set(['acc050','acc087','acc134','acc179','acc222','acc281','acc291','acc298','acc372','acc376','fcm28'])
// 审计第128题与第1401号准则、笔记一致性更正。
const r4UpdatedQuestions = new Set(['auq128'])
// 经济法虚假登记与国资产权登记法定答案更正。
const r5UpdatedQuestions = new Set(['elq079','elq124'])
// 税法第39题：电信附赠终端改为分别核算，多选答案更新。
const r6UpdatedQuestions = new Set(['tax039'])
// 企业所得税：题意、金额或答案索引更正。
const r7UpdatedQuestions = new Set(['tax240','tax243','tax257'])
// 个人所得税：实质题意、选项金额及题型更正。
const r8UpdatedQuestions = new Set(['tax276','tax282','tax284','tax288','tax290','tax300','tax304'])
export function compatibleRecords(saved) {
  const records = saved?.records || {}
  if (saved?.revision === CPA_RECORD_REVISION) return records
  const skipR7 = saved?.revision === '20270102-r7'
  const skipR6 = skipR7 || saved?.revision === '20270102-r6'
  const skipR5 = skipR6 || saved?.revision === '20270102-r5'
  const skipR4 = skipR5 || saved?.revision === '20270102-r4'
  const skipR3 = skipR4 || saved?.revision === '20270102-r3'
  const skipR2 = skipR3 || saved?.revision === '20261231-r2'
  return Object.fromEntries(Object.entries(records).filter(([id]) =>
    !r8UpdatedQuestions.has(id) && (skipR7 || !r7UpdatedQuestions.has(id)) && (skipR6 || !r6UpdatedQuestions.has(id)) && (skipR5 || !r5UpdatedQuestions.has(id)) && (skipR4 || !r4UpdatedQuestions.has(id)) && (skipR3 || !r3UpdatedQuestions.has(id)) && (skipR2 || !r2UpdatedQuestions.has(id))))
}


// 财管原题仅标注考点，按现有财管笔记的 20 章归类；有章节编号的考点沿用原编号。
const fcmGroups = [
  ['财务管理概述'], ['财务比率分析', '财务预测'], ['货币时间价值', '风险与报酬', '债券股票估值'],
  ['资本成本'], ['项目评价方法', '现金流量估计', '敏感分析'],
  ['期权基础', '期权价值', '期权定价', '实物期权'], ['现金流量折现', '相对价值'],
  ['资本结构理论', '杠杆系数', '资本结构决策'], ['长期债务', '普通股筹资', '混合筹资', '租赁筹资'],
  ['股利政策', '股票分割', '股票回购', '股利理论'], ['营运资本策略', '现金管理', '存货管理', '应收账款', '短期债务'],
  ['成本分类', '成本分解', '成本原则'], ['费用分配', '完工与在产品', '成本计算方法', '联副主品'],
  ['标准成本制定', '差异分析'], ['作业成本法', '生命周期成本法'],
  ['本量利一般关系', '保本分析', '保利分析', '多品种本量利'], ['相关成本', '生产决策', '定价决策'],
  ['预算编制方法', '营业预算', '财务预算'], ['责任中心', '内部转移价格', '责任成本'],
  ['经济增加值', '平衡计分卡', '绩效棱柱', '标杆管理']
]
const fcmChapter = new Map(fcmGroups.flatMap((topics, i) => topics.map(t => [t, String(i + 1)])))
// 仅收录能明确定位到一章的非编号考点，跨章题保留原有科目入口。
const topicGroups = {
  Macro: {
    2: '国民收入核算|计算题·GDP 换算',
    3: '收入-支出模型|计算题·均衡收入|计算题·乘数|简答题·乘数|乘数理论',
    4: 'IS-LM 模型|计算题·货币乘数', 5: 'AD-AS 模型|简答题·AD-AS',
    6: '失业与通货膨胀|失业|简答题·菲利普斯曲线', 7: '经济增长|简答题·经济增长',
    8: '简答题·经济周期', 9: '宏观经济政策', 10: '开放经济|简答题·开放经济'
  },
  Finance: {
    1: '货币与货币制度|货币与信用', 2: '信用', 3: '利息与利息率',
    4: '金融市场|股票及衍生品定价|汇率与汇率制度', 5: '金融机构',
    6: '商业银行', 7: '中央银行制度|中央银行', 8: '货币需求', 9: '货币供给', 11: '货币政策运行|货币政策'
  },
  C: {
    1: '输入输出|注释|换行符', 2: '存储规则|数据类型|整数浮点运算|逻辑类型|运算符|类型转换|逗号运算|sizeof|字符类型',
    3: '综合算法|流程控制|switch|循环|嵌套循环|随机数|循环应用', 4: '函数', 5: '数组', 6: '指针|内存',
    7: '字符串', 8: '枚举', 9: '结构体', 10: '预处理'
  },
  Python: {
    1: '数据分析流程|ndarray 基础|数据类型|ndarray 属性',
    2: '索引|数组创建|索引切片|视图与拷贝|广播|数组运算',
    3: '数组函数|数学函数|统计函数|排序去重|拼接变形',
    4: 'Series', 5: 'DataFrame|loc',
    6: '数据读取|表合并|缺失值|数据透视|重复值|时间序列|分组聚合',
    7: '可视化', 8: '易错点|布尔', 9: '速查'
  },
  Matlab: {
    1: '命令行操作|搜索路径|数据输出格式|MATLAB 概貌|帮助系统',
    2: '预定义变量|变量管理|矩阵元素引用|冒号表达式|算术运算|点运算|数学函数|关系运算|逻辑运算|结构数据与单元数据|补充·隐式扩展|补充·string 类型|数值数据类型|字符串',
    3: '补充·随机数|矩阵求逆与伪逆|特征值|特殊矩阵|矩阵变换|矩阵求值|稀疏矩阵',
    4: 'M文件|选择结构|循环结构|函数参数可调性|特殊形式函数|全局变量|函数文件|程序调试与优化',
    5: '图形辅助操作|补充·现代绘图|二维图形|三维图形|图形修饰处理',
    6: '补充·数据聚合|数据统计分析|多项式计算|数据插值|曲线拟合', 7: '离散傅里叶变换|数值微分|数值积分',
    8: '非线性方程求解|最优化问题求解|常微分方程|补充·优化选项|线性方程组求解',
    9: '符号计算基础|符号微积分|级数|方程符号求解',
    10: '图形对象句柄|修正·句柄类型|图形对象属性|低层绘图操作',
    11: '对话框设计|修正·GUI 工具|修正·菜单属性|菜单设计', 12: 'Simulink 基础|仿真参数|仿真模型|子系统与S函数',
    13: '数据接口|MAT文件|与其他语言接口|修正·Office 集成', 14: '控制系统分析|分形曲线|工程结构分析|综合应用'
  },
  Java: { 9: '编程大题 集合|编程大题 链表', 12: '编程大题 并发|编程大题 线程池', 13: '编程大题 Stream' },
  ML: { 1: '期末速记 · 三接口', 2: '期末速记 · 复杂度方向', 7: '期末速记 · 文本主线' },
  MLTheory: {
    1: '深挖 偏差方差', 2: '深挖 统计优化', 6: '深挖 核与SVM', 7: '深挖 集成学习',
    9: '深挖 深度学习', 10: '深挖 无监督', 11: '深挖 强化学习', 12: '深挖 生成模型'
  }
}
const byTopic = new Map()
for (const [note, chapters] of Object.entries(topicGroups)) {
  for (const [num, topics] of Object.entries(chapters)) {
    for (const topic of topics.split('|')) byTopic.set(note + '/' + topic, num)
  }
}
// 同名的代码题和综合题按题干单独核对。
const questionChapters = {
  mlq062: 6,
  // 数组字节数、本地变量初始化及全书综合标签下的单章题。
  c10: 5, c28: 4, elq155: 12, auq192: 21, auq193: 1,
  cd1: 2, cd2: 2, cd3: 3, cd4: 2, cd5: 1, cd6: 3,
  pg1: 3, pg2: 5, pg3: 3, pg4: 3, pg5: 5,
  ml25: 2, ml63: 5, ml64: 5, ml82: 7,
  mlc1: 2, mlc2: 2, mlc3: 2, mlc4: 6, mlc5: 6, mlc6: 7, mlc7: 2, mlc8: 3,
  mlp1: 4, mlp2: 5, mlp3: 6, mlp4: 6, mlp5: 6,
  macx13: 2, macx14: 4, macx15: 4, macx16: 4,
  econ95: 5, econ96: 1, java184: 12, java189: 4, java190: 9
}
export function chapterOf(q) {
  if (Object.hasOwn(questionChapters, q.id)) return String(questionChapters[q.id])
  if (q.note === 'Java' && /^补[1-8] /.test(q.topic)) return '13'
  return byTopic.get(q.note + '/' + q.topic) || q.topic?.match(/^第\s*(\d+)\s*章/)?.[1] || (q.note === 'FCM' ? fcmChapter.get(q.topic) : null) || 'other'
}
export function cpaBank(questions, subjects) {
  const keys = new Set(subjects.filter(s => s.enabled && s.group === 'cpa').map(s => s.questionKey))
  return questions.filter(q => keys.has(q.note))
}
export function poolFor(bank, subject, chapter) {
  return bank.filter(q => (subject === 'all' || q.note === subject) && (chapter === 'all' || chapterOf(q) === chapter))
}
export function sessionIds(pool, random, rng = Math.random) {
  const ids = [...new Set(pool.map(q => q.id))]
  if (random) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
  }
  return ids
}
// 随机按钮单次只返回一个 ID；当题库不止一题时避免紧接着重复同一题。
export function drawQuestionId(pool, currentId, rng = Math.random) {
  const ids = sessionIds(pool, false)
  if (!ids.length) return null
  const candidates = ids.length > 1 ? ids.filter(id => id !== currentId) : ids
  return candidates[Math.floor(rng() * candidates.length)]
}

// 从旧版进度推断原来选择的科目和章节（旧版没有在 session 内记录筛选条件）。
export function sessionScope(session, bank) {
  if (!session?.ids?.length) return { subject: 'all', chapter: 'all' }
  const byId = new Map(bank.map(q => [q.id, q]))
  const items = session.ids.map(id => byId.get(id)).filter(Boolean)
  if (!items.length) return { subject: 'all', chapter: 'all' }
  if (session.subject && session.chapter &&
      items.every(q => (session.subject === 'all' || q.note === session.subject) &&
        (session.chapter === 'all' || chapterOf(q) === session.chapter))) {
    return { subject: session.subject, chapter: session.chapter }
  }
  const subjects = new Set(items.map(q => q.note))
  const chapters = new Set(items.map(chapterOf))
  const subject = subjects.size === 1 ? items[0].note : 'all'
  return { subject, chapter: subject !== 'all' && chapters.size === 1 ? chapterOf(items[0]) : 'all' }
}

export function restoreOrderedSession(saved, pool, subject, chapter) {
  const restored = restoreSession(saved, pool)
  const ids = sessionIds(pool, false)
  if (!ids.length) return null
  if (!restored) return { kind: 'order', subject, chapter, ids, index: 0, records: {} }
  // 追加新增题；旧题游标和已提交记录不变。
  const seen = new Set(restored.ids)
  return { ...restored, kind: 'order', subject, chapter,
    ids: restored.ids.concat(ids.filter(id => !seen.has(id))) }
}

export function hasAnswer(q, a) {
  if (q.type === 'essay' || q.type === 'fill') return typeof a === 'string' && a.trim().length > 0
  if (q.type === 'multi') return Array.isArray(a) && a.length > 0
  return Number.isInteger(a) && a >= 0 && a < (q.options?.length || 0)
}
export function resultFor(q, a) {
  if (q.type === 'essay') return null
  return gradeQuestion(q, a) === 1
}
export function restoreSession(saved, bank) {
  if (!saved || !Array.isArray(saved.ids)) return null
  const available = new Set(bank.map(q => q.id))
  const ids = [...new Set(saved.ids.filter(id => available.has(id)))]
  if (!ids.length) return null
  const records = Object.fromEntries(Object.entries(saved.records || {}).filter(([id]) => ids.includes(id)))
  const cursor = saved.ids[saved.index]
  return { ...saved, ids, records, index: Math.max(0, ids.indexOf(cursor)) }
}
