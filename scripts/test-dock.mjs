import assert from 'node:assert/strict'
import { dockMotion, trackDock } from '../docs/.vitepress/theme/dock.js'

const m = dockMotion()
m.start(200, 1000)
for (let y = 201; y < 260; y++) assert.equal(m.move(false, y, 1000), false)
assert.equal(m.move(false, 260, 1000), true)
assert.equal(m.move(true, 267, 1000), true)
assert.equal(m.move(true, 244, 1000), true)
assert.equal(m.move(true, 243, 1000), false)
for (const y of [-40, 0, 100, 970, 1020]) assert.equal(m.move(true, y, 1000), false)
assert.equal(m.move(false, 999, 1000), false)

const media = Object.assign(new EventTarget(), {matches:true})
const viewport = Object.assign(new EventTarget(), {height:800})
globalThis.window = Object.assign(new EventTarget(), {
  matchMedia: () => media, visualViewport:viewport, innerHeight:800, scrollY:200
})
globalThis.document = Object.assign(new EventTarget(), {
  documentElement:{scrollHeight:1800,clientHeight:800}
})
let hidden = false, keyboard = false
const tracker = trackDock((motion,y,max) => { hidden = motion.move(hidden,y,max) }, value => { keyboard = value })
function touch(type,x,y) {
  window.dispatchEvent(Object.assign(new Event('touch'+type), {touches:[{clientX:x,clientY:y}]}))
}
function scroll(y) {
  window.scrollY = y
  window.dispatchEvent(new Event('scroll'))
}
scroll(400)
assert.equal(hidden,false)
touch('start',100,100)
touch('move',50,98)
scroll(500)
assert.equal(hidden,false)
touch('start',100,150)
touch('move',100,120)
scroll(530)
touch('end',100,120)
scroll(566)
assert.equal(hidden,true)
document.dispatchEvent(new Event('click'))
scroll(300)
assert.equal(hidden,true)
document.activeElement = {matches:()=>true}
viewport.height = 480
viewport.dispatchEvent(new Event('resize'))
assert.equal(keyboard,true)
scroll(0)
viewport.height = 800
viewport.dispatchEvent(new Event('resize'))
assert.equal(keyboard,false)
assert.equal(hidden,true)
touch('start',100,160)
touch('move',100,200)
scroll(-50)
assert.equal(hidden,false)
tracker.dispose()
console.log('底栏距离、边界回弹、惯性、横滑、程序跳转和键盘恢复测试通过')
