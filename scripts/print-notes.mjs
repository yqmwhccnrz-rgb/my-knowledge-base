// 先 npm run build。执行 node scripts/print-notes.mjs 输出目录，整套导出仅依赖本地构建产物。
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { readFileSync, mkdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import assert from 'node:assert/strict'

const out = process.argv[2]
assert(out, '请指定输出目录')
const subjects = JSON.parse(readFileSync('docs/public/data/subjects.json', 'utf8'))
mkdirSync(out, { recursive: true })
const server = await preview({
  configFile: false, root: 'docs', build: { outDir: '.vitepress/dist' },
  preview: { host: '127.0.0.1', port: 0, open: false }
})
let browser
try {
  browser = await chromium.launch()
  for (const {id, notePath, questionKey} of subjects) {
    if (!questionKey) continue
    const page = await browser.newPage({ viewport: {width:669, height:986}, colorScheme:'dark' })
    await page.route('**/api/favorites', route => route.fulfill({json:[]}))
    await page.goto(new URL(notePath+'?full=1', server.resolvedUrls.local[0]).href)
    await page.waitForSelector('.kb-export-btn')
    await page.waitForFunction(() => !document.querySelector('.kb-chapter-gap'), null, {timeout:120_000})
    await page.emulateMedia({media:'print'})
    const overflow = await page.evaluate(async () => {
      window.dispatchEvent(new Event('beforeprint'))
      await document.fonts.ready
      const body = document.querySelector('.vp-doc')
      const { left, right } = body.getBoundingClientRect()
      return [...body.querySelectorAll('table,.katex-base,pre,.note-figure')].filter(el => {
        const box = el.getBoundingClientRect()
        return box.width && (box.left < left - 2 || box.right > right + 2)
      }).map(el => el.textContent.slice(0, 60))
    })
    assert.deepEqual(overflow, [], id + ' 超出纸面')
    await page.pdf({path: join(out, basename(notePath,'.html')+'Notes.pdf'), preferCSSPageSize:true, printBackground:true, outline:true})
    await page.close()
    console.log(id)
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
