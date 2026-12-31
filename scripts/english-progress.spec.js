import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
const bank = JSON.parse(readFileSync(new URL('../docs/public/data/reading.json', import.meta.url),'utf8'))

test.beforeEach(async ({ page }) => {
  await page.route('**/api/favorites', route => route.fulfill({ json:{scope:'N'.repeat(43),favorites:[]} }))
})
test.afterEach(async ({ page }) => expect((await page.pageErrors()).map(e=>e.message)).toEqual([]))

async function seed(page, values) {
  await page.addInitScript(values => {
    if (sessionStorage.getItem('english-progress-seeded')) return
    sessionStorage.setItem('english-progress-seeded','1')
    for (const [key,value] of Object.entries(values)) localStorage.setItem(key,JSON.stringify(value))
  },values)
}

test('英语旧写作缺草稿自动恢复，邻题作文和翻译草稿保持独立', async ({page}) => {
  const [first,second]=bank.writing
  const translation=bank.translation[0]
  await seed(page,{
    'english-v1:last':{mode:'writing',level:{}},
    'english-v1:writing:all':first.id,
    ['english-v1:'+first.id]:{answers:{},submitted:true,revealed:true},
    ['english-v1:'+second.id]:{draft:'My existing essay.',revealed:true},
    ['english-v1:'+translation.id]:{draft:'My existing translation.',revealed:false}
  })
  await page.goto('/reading.html')
  const draft=page.locator('.rd-textarea')
  await expect(draft).toHaveValue('')
  await expect(page.locator('.rd-level select')).toHaveValue('all')
  await expect(page.getByRole('button',{name:'写完，对照参考'})).toBeDisabled()
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-v1:'+id)),first.id)).toEqual({draft:'',answers:{},submitted:false,revealed:false})
  await draft.fill('A new draft.')
  await page.locator('.rd-nav button').last().click()
  await expect(draft).toHaveValue('My existing essay.')
  await expect(page.locator('.rd-ref')).toBeVisible()
  await page.getByRole('button',{name:'翻译练习'}).click()
  await expect(draft).toHaveValue('My existing translation.')
  await page.getByRole('button',{name:'写作练习'}).click()
  await expect(draft).toHaveValue('My existing essay.')
  await page.locator('.rd-nav button').nth(1).click()
  await expect(draft).toHaveValue('A new draft.')
  await page.reload()
  await expect(draft).toHaveValue('A new draft.')
})

test('英语阅读和词组保留合法选择，坏答案不能维持已交卷状态', async ({page}) => {
  const reading=bank.reading[0], phrase=bank.phrase[0]
  const keys=Object.keys(phrase.answers)
  const valid=phrase.bank[0].key
  await seed(page,{
    'english-v1:last':{mode:'reading',level:'all'},
    ['english-v1:'+reading.id]:{answers:{0:0,1:'1',99:0},submitted:true},
    ['english-v1:'+phrase.id]:{answers:{[keys[0]]:valid,[keys[1]]:'invalid'},submitted:true}
  })
  await page.goto('/reading.html')
  await expect(page.locator('.rd-q').first().locator('input').first()).toBeChecked()
  await expect(page.locator('.rd-q').nth(1).locator('input:checked')).toHaveCount(0)
  await expect(page.locator('.rd-score')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'提交判分'})).toBeDisabled()
  for (let i=0;i<reading.questions.length;i++) {
    await page.locator('.rd-q').nth(i).locator('input').nth(reading.questions[i].answer).check()
  }
  await page.getByRole('button',{name:'提交判分'}).click()
  await expect(page.locator('.rd-score')).toContainText('本篇答对 '+reading.questions.length+' /')
  await page.getByRole('button',{name:'词组填空'}).click()
  await expect(page.locator('.rd-passage select').first()).toHaveValue(valid)
  await expect(page.locator('.rd-passage select').nth(1)).toHaveValue('')
  await expect(page.locator('.rd-score')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'提交判分'})).toBeDisabled()
  await page.reload()
  await expect(page.locator('.rd-passage select').first()).toHaveValue(valid)
})

test('听写旧草稿和分组独立修复，页面退出及时保存最新合法输入', async ({page}) => {
  await seed(page,{
    'english-v1:last':{mode:'dictation',level:'all'},
    dictation_drafts:{d001:'first retained',d002:{bad:true},d011:'next group retained'},
    dictation_pos:{unit:1,group:999}
  })
  await page.goto('/reading.html')
  const inputs=page.locator('.dict-input')
  await expect(inputs).toHaveCount(10)
  await expect(inputs.first()).toHaveValue('first retained')
  await expect(inputs.nth(1)).toHaveValue('')
  await expect(page.locator('.dict-total')).toContainText('已作答 1 题')
  await inputs.nth(1).fill('A new dictated line')
  await page.reload()
  await expect(inputs.nth(1)).toHaveValue('A new dictated line')
  await page.getByRole('button',{name:'11–20'}).click()
  await expect(inputs.first()).toHaveValue('next group retained')
  await page.evaluate(()=>{
    localStorage.setItem('dictation_drafts','{')
    localStorage.setItem('dictation_pos',JSON.stringify({unit:2,group:3}))
  })
  await page.reload()
  await expect(page.locator('.dict-chip.active')).toHaveCount(2)
  await expect(page.locator('.dict-chip-sm.active')).toHaveText('21–30')
  await expect(inputs.first()).toHaveValue('')
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dictation_pos')))).toEqual({unit:2,group:3})
})

test('听力旧整套位置可迁移，错误速率、视图和最近记录不污染合法进度', async ({page}) => {
  const [row]=JSON.parse(readFileSync(new URL('../docs/public/data/listening-4-3.json',import.meta.url),'utf8'))
  const first=row.clips[0], id=row.id+'-1'
  const unrelated={name:'课程刷题',title:'高数',time:Date.now(),search:'?subject=Math'}
  await seed(page,{
    'listen:filter':{c:4,p:1},
    'listen:open:listening-4-3':{bad:true},
    ['listen:time:'+row.id]:first.start+5,
    ['listen:time:'+id]:'9',
    ['listen:view:'+id]:{en:true,zh:'false'},
    'listen:rate':'1.25',
    'listen:recent':{name:{bad:true},title:'坏记录',time:1,search:''}
  })
  await page.addInitScript(value=>sessionStorage.setItem('quiz-v1:recent',JSON.stringify(value)),unrelated)
  await page.goto('/')
  await expect(page.locator('.study-head')).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('listen:recent'))).toBeNull()
  expect(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('quiz-v1:recent')))).toEqual(unrelated)
  await page.goto('/listening.html?resume=c5-999')
  await expect(page.getByLabel('选择听力分组')).toHaveValue('3')
  const opened=page.locator('.listen-card.expanded')
  await expect(opened.locator('.listen-title')).toHaveText(first.title)
  await expect(opened.locator('.time')).toContainText('0:05 /')
  await expect(opened.getByLabel('播放速度')).toHaveValue('1')
  await expect(opened.getByText('隐藏听力原文')).toBeVisible()
  await expect(opened.getByText('显示中文翻译')).toBeVisible()
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('listen:view:'+id)),id)).toEqual({en:true,zh:false})
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('listen:filter')))).toEqual({c:4,p:3,single:true})
  await opened.locator('.track').press('ArrowRight')
  await expect(opened.locator('.time')).toContainText('0:10 /')
  await opened.getByLabel('播放速度').selectOption('1.25')
  await page.reload()
  await expect(opened.locator('.time')).toContainText('0:10 /')
  await expect(opened.getByLabel('播放速度')).toHaveValue('1.25')
})
