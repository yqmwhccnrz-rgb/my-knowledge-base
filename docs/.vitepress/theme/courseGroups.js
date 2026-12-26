// 用数组固定标签顺序，避免数字键 408 排到 CPA 前面。
export const groups = [
  { name: 'CPA', ids: ['accounting', 'audit', 'tax', 'econlaw', 'finmgr', 'strategy'] },
  { name: '数学与经济金融', ids: ['math', 'interest', 'econometrics', 'micro', 'macro', 'finance', 'securities'] },
  { name: '408', ids: ['datastructure', 'coa', 'network', 'os'] },
  { name: '编程与数据科学', ids: ['welcome', 'java', 'python', 'matlab', 'database', 'datamining', 'ml', 'mltheory'] }
]
export const entries = [
  ['练习','习题测试','quiz'],
  ['CPA','CPA 刷题','cpa-practice'],
  ['英语','英语练习','reading'],
  ['听力','英语听力','listening']
]

export const descriptions = {
  accounting: ['会计','确认与计量、会计分录、合并财务报表'],
  audit: ['审计','风险评估、审计程序、职业道德'],
  tax: ['税法','各税种计算、税收征管与实务'],
  econlaw: ['经济法','民商法律制度、证券与经济监管'],
  finmgr: ['财务成本管理','企业估值、资本预算与成本管理'],
  strategy: ['公司战略与风险管理','竞争战略、公司治理与风险应对'],
  math: ['高等数学','极限、微积分、微分方程与级数'],
  interest: ['利息理论','年金、债务偿还、债券与利率风险'],
  micro: ['微观经济学','供求、市场结构与博弈'],
  macro: ['宏观经济学','国民收入、经济增长与宏观政策'],
  econometrics: ['计量经济学','回归分析、时间序列与面板数据'],
  finance: ['金融学','货币信用、金融市场与货币政策'],
  securities: ['证券投资学','证券分析、投资组合与资产定价'],
  datastructure: ['数据结构与算法','线性表、树与图、查找与排序'],
  coa: ['计算机组成原理','指令系统、处理器与存储层次'],
  os: ['操作系统','进程调度、内存与文件管理'],
  network: ['计算机网络','网络分层、路由与传输协议'],
  welcome: ['C 语言','函数、数组、指针与结构体'],
  java: ['Java','核心语法与面向对象编程'],
  matlab: ['MATLAB','矩阵运算、绘图与数值仿真'],
  database: ['数据库原理及应用','关系模型、SQL、事务与规范化'],
  python: ['Python 数据分析','数据清洗、分组聚合与可视化'],
  datamining: ['Python 数据挖掘','回归、聚类与主成分分析'],
  ml: ['Python 机器学习','特征工程、训练流程与模型评估'],
  mltheory: ['机器学习原理与方法','偏差与方差、神经网络与生成模型']
}
export const anchors = ['cpa-注册会计师六科','数学与经济金融','_408-统考','编程与数据科学']
