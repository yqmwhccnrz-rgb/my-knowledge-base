// 判分规则单元测试（P1-3）：node scripts/test-grade.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fillAnswers, normalize, isFillCorrect, isProgramBlankCorrect, multiStrict, multiPartial, gradeQuestion, matchesDifficulty } from '../docs/.vitepress/theme/quiz-grade.js'

let pass = 0
function test(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++ }
  catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1 }
}

console.log('判分规则测试：')

test('normalize 忽略大小写与首尾空格', () => {
  assert.equal(normalize('  Hello '), 'hello')
})

test('填空多答案任一匹配即正确', () => {
  const blank = { answer: ['现值', 'present value'] }
  assert.equal(isFillCorrect(blank, '现值'), true)
  assert.equal(isFillCorrect(blank, 'PRESENT VALUE'), true)
  assert.equal(isFillCorrect(blank, '终值'), false)
})

test('题库填空答案均可显示和判分，兼容单值与别名', () => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url), 'utf8'))
  for (const q of bank.filter(q => q.type === 'fill')) {
    const values = fillAnswers(q)
    assert.ok(values.join(' / ').length, q.id)
    for (const value of values) assert.equal(gradeQuestion(q, value), 1, q.id)
    assert.equal(gradeQuestion(q, ''), 0, q.id)
  }
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '12；20'), 1)
  assert.equal(gradeQuestion({type:'fill',answer:'n−2'}, 'n - 2'), 1)
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '20;12'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '12, 20'), 1)
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '20,12'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '12,20,0'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'12; 20'}, '12.20'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'f(x,y);g(x,y)',matchCase:true}, 'f(x,y),g(x,y)'), 1)
  assert.equal(gradeQuestion({type:'fill',answer:'f(x,y);g(x,y)',matchCase:true}, 'f(x;y),g(x,y)'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'f(x,y);g(x,y)',matchCase:true}, 'F(x,y),g(x,y)'), 0)
  assert.equal(gradeQuestion({type:'fill',answer:'1,000'}, '1;000'), 0)
  assert.equal(gradeQuestion({type:'program',blanks:[{answer:'a;b'}]}, ['a,b']), 0)
})

test('多选严格匹配：顺序无关', () => {
  assert.equal(multiStrict([0, 2], [2, 0]), true)
  assert.equal(multiStrict([0, 1], [2, 0]), false)
})

test('多选部分得分：全对=1，全错=0', () => {
  assert.equal(multiPartial([0, 2], [0, 2]), 1)
  assert.equal(multiPartial([1, 3], [0, 2]), 0)
})

test('多选部分得分：命中一半且无错选=0.5', () => {
  assert.equal(multiPartial([0], [0, 2]), 0.5)
})

test('多选部分得分：命中但含错选会扣减', () => {
  assert.equal(multiPartial([0, 1], [0, 2]), 0) // 命中1 - 错选1 = 0
})

test('主观题不计分（返回 null）', () => {
  assert.equal(gradeQuestion({ type: 'essay' }, '任意'), null)
})

test('单选严格判分', () => {
  assert.equal(gradeQuestion({ type: 'choice', answer: 1 }, 1), 1)
  assert.equal(gradeQuestion({ type: 'choice', answer: 1 }, 0), 0)
})

test('多选严格/部分两种口径', () => {
  const q = { type: 'multi', answer: [0, 2] }
  assert.equal(gradeQuestion(q, [0], { partialMulti: false }), 0)
  assert.equal(gradeQuestion(q, [0], { partialMulti: true }), 0.5)
})

test('程序填空需全部空正确', () => {
  const q = { type: 'program', blanks: [{ answer: ['a'] }, { answer: ['b'] }] }
  assert.equal(gradeQuestion(q, ['a', 'b']), 1)
  assert.equal(gradeQuestion(q, ['a', 'x']), 0)
})

test('真实程序题区分大小写、保留运算符和字符串', () => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url), 'utf8'))
  const get = id => bank.find(q => q.id === id)
  const programs = bank.filter(q => q.type === 'program')
  for (const q of programs) {
    const sample = q.blanks.map(b => fillAnswers(b)[0])
    assert.equal(gradeQuestion(q, sample), 1, q.id)
    for (const [i, blank] of q.blanks.entries()) {
      for (const answer of fillAnswers(blank)) assert.ok(isProgramBlankCorrect(blank, answer), q.id + ':' + i)
      assert.ok(!isProgramBlankCorrect(blank, ''), q.id + ':' + i)
    }
  }
  assert.equal(gradeQuestion(get('pg3'), ['ISPRIME = 0', 'ISPRIME']), 0)
  assert.equal(gradeQuestion(get('pg3'), ['isPrime = 0', 'isPrime']), 1)
  assert.equal(gradeQuestion(get('pg2'), ['a [ 0 ]', 'a[i]>mx']), 1)
  assert.equal(gradeQuestion(get('pg5'), ['df["SCORE"] > 70', 'len(passed)']), 0)
  assert.equal(gradeQuestion(get('mlp2'), ['. *', 'plot']), 0)
  assert.equal(gradeQuestion(get('mlp2'), ['.*', 'Plot']), 0)
  assert.equal(gradeQuestion(get('java128'), ['Reader']), 0)
  assert.equal(isProgramBlankCorrect({answer: 'x**2'}, 'x * * 2'), false)
  assert.equal(isProgramBlankCorrect({answer: 'a++'}, 'a + +'), false)
  assert.equal(isProgramBlankCorrect({answer: 'isPrime'}, 'is Prime'), false)
})

test('真实多空题必须按顺序完整作答，公式和代码名区分大小写', () => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url), 'utf8'))
  const get = id => bank.find(q => q.id === id)
  assert.equal(gradeQuestion(get('int010'), 'iv'), 0)
  assert.equal(gradeQuestion(get('int010'), 'id;iv'), 0)
  assert.equal(gradeQuestion(get('int010'), 'iv；id'), 1)
  assert.equal(gradeQuestion(get('os122'), '12,20'), 1)
  assert.equal(gradeQuestion(get('db122'), '7, 6'), 1)
  assert.equal(gradeQuestion(get('int010'), 'iv, id'), 1)
  assert.equal(gradeQuestion(get('int010'), 'id, iv'), 0)
  assert.equal(gradeQuestion(get('int053'), 'δ'), 0)
  assert.equal(gradeQuestion(get('int053'), 'δ;δ;δ'), 1)
  assert.equal(gradeQuestion(get('ds19'), '数据'), 0)
  assert.equal(gradeQuestion(get('ds19'), '数据；指针'), 1)
  assert.equal(gradeQuestion(get('f9'), 'false'), 0)
  assert.equal(gradeQuestion(get('f9'), 'False'), 1)
  assert.equal(gradeQuestion(get('ml67'), 'MESHGRID'), 0)
})

test('等价答案按题匹配，开放式简答不作机械判分', () => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url), 'utf8'))
  const get = id => bank.find(q => q.id === id)
  for (const [id, value] of [
    ['ds21', '后进先出'], ['ds21', 'LIFO'], ['ds22', '先进先出'],
    ['ds22', 'FIFO'], ['ds48', '先序和中序'], ['ds48', '中序和后序'],
    ['ds73', 'LR、RL、RR、LL'], ['ds73', 'RL型；LL型；RR型；LR型'],
    ['int092', '1-t'], ['int141', 'Dᴹ/(1+y/m)；Dᴹ/(1+y)'],
    ['int141', 'D^M/(1+y/m);D^M/(1+i)'],
    ['int033', '(1-v^n)/i; (1-v^n)/d']
  ]) assert.equal(gradeQuestion(get(id), value), 1, id + ' ' + value)
  for (const [id, value] of [
    ['ds21', 'FIFO'], ['ds22', '后进先出'], ['ds48', '先序和后序'],
    ['ds73', 'LL；RR；LR；LR'], ['ds73', 'LL；RR；LR'],
    ['int092', '1+t'], ['int141', 'D^M/(1+y/m)'],
    ['int141', 'D^M/(1+y);D^M/(1+y/m)'],
    ['int033', '(1-v^n)/d; (1-v^n)/i']
  ]) assert.equal(gradeQuestion(get(id), value), 0, id + ' ' + value)
  for (const id of ['ds14','ds29','ds37','ds44','ds75','ds88']) {
    assert.equal(get(id).type, 'essay')
    assert.equal(gradeQuestion(get(id), '按自身理解作答'), null)
  }
  assert.equal(get('sec054').options[get('sec054').answer], '股票市场价格与每股收益之比')
})

test('难度筛选：all 或空不过滤', () => {
  assert.equal(matchesDifficulty({ difficulty: 3 }, 'all'), true)
  assert.equal(matchesDifficulty({ difficulty: 3 }, ''), true)
})

test('难度筛选：精确匹配', () => {
  assert.equal(matchesDifficulty({ difficulty: 3 }, 3), true)
  assert.equal(matchesDifficulty({}, 3), false)
})


test('仅明确数值填空接受十进制等值，不放宽精度、单位、代码语法', () => {
  const bank = JSON.parse(readFileSync(new URL('../docs/public/data/questions.json', import.meta.url), 'utf8'))
  const get = id => bank.find(q => q.id === id)
  for (const [id, a] of [['os125','4.170'], ['dm126','0.100'], ['mlt173','−1.38630'], ['finx05','4.850%'], ['math120','0.500']]) {
    assert.equal(gradeQuestion(get(id), a), 1, id)
  }
  for (const [id, a] of [['os125','4.171'], ['dm126','0.10000000000000001'], ['dm126','10%'], ['math120','0.51'], ['finx05','4.85'], ['mlt173','1.3863'], ['f3','0.0'], ['java171','3.0']]) {
    assert.equal(gradeQuestion(get(id), a), 0, id)
  }
  for (const dim of ['1','2']) for (const f of ['max','mean','min','median','mode','unique']) assert.equal(gradeQuestion(get('mlp5'), [dim,f]), 1)
  assert.equal(gradeQuestion(get('mlp5'), ['3','max']), 0)
  assert.equal(gradeQuestion(get('mlp5'), ['1','sum']), 0)
})

console.log(`\n通过 ${pass} 项测试`)
