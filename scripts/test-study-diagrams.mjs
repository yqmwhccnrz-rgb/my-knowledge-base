// Check the actual SVG coordinates against the models they illustrate, not just the captions.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const fixtures = [
  ['macro','4.3 一般均衡','is-lm'],
  ['macro','7.4 索洛—斯旺模型','solow'],
  ['micro','3.2 序数效用论','indifference'],
  ['math','10.3 重积分换序','integration-order']
]
import { readBuiltNote } from './read-built-note.mjs'
const read = file => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8')
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a-b) <= tolerance, `${a} ≠ ${b}`)
const pairs = d => d.match(/[-+]?(?:\d*\.\d+|\d+)/g).map(Number).reduce((acc,v,i,arr) =>
  i % 2 ? acc : [...acc,[v,arr[i+1]]], [])
function figure(text, key) {
  const re = new RegExp('<figure[^>]*data-study-diagram="' + key + '"[^>]*>([\\s\\S]*?)<\\/figure>', 'g')
  const matches = [...text.matchAll(re)]
  assert.equal(matches.length, 1, key + ': 图示数量')
  return matches[0][1]
}
function geometry(diagrams) {
  function pathData(svg,key) {
    const m=svg.match(new RegExp('<path[^>]*data-curve="' + key + '"[^>]*\\bd="([^"]+)"'))
    assert.ok(m,key+' 缺少曲线')
    return pairs(m[1])
  }
  function point(svg,key) {
    const m=svg.match(new RegExp('<circle[^>]*data-point="' + key + '"[^>]*\\bcx="([^"]+)"[^>]*\\bcy="([^"]+)"'))
    assert.ok(m,key+' 缺少交点')
    return [Number(m[1]),Number(m[2])]
  }

  // IS–LM example: IS0 r=6−Y, IS1 r=8−Y, LM r=Y−2, all in their plotted nonnegative ranges.
  const islm=diagrams['is-lm'], isCoordinates=([x,y])=>[(x-44)/32,(177-y)/19]
  for(const [key,f] of [['is0',Y=>6-Y],['is1',Y=>8-Y],['lm',Y=>Y-2]]){
    for(const p of pathData(islm,key)) {
      const [Y,r]=isCoordinates(p); near(r,f(Y))
    }
  }
  const [Y0,r0]=isCoordinates(point(islm,'e0'))
  const [Y1,r1]=isCoordinates(point(islm,'e1'))
  near(r0,6-Y0); near(r0,Y0-2); near(r1,8-Y1); near(r1,Y1-2)
  assert.ok(Y1>Y0 && r1>r0,'IS右移均衡方向')

  // Solow: f(k)=√k, s=0.3, n+δ=0.1. Quadratic Bezier gives exactly sqrt in plot coordinates.
  const sol=diagrams.solow, toSolow=([x,y])=>[(x-45)/17,(180-y)/100]
  const [a,b,c]=pathData(sol,'saving')
  for (const t of [0,.25,.5,.75,1]) {
    const p=a.map((v,i)=>(1-t)**2*v+2*(1-t)*t*b[i]+t*t*c[i])
    const [k,i]=toSolow(p); near(i,.3*Math.sqrt(k))
  }
  for(const p of pathData(sol,'breakeven')) { const [k,i]=toSolow(p); near(i,.1*k) }
  const [kStar,iStar]=toSolow(point(sol,'steady'))
  near(kStar,9); near(iStar,.3*Math.sqrt(kStar)); near(iStar,.1*kStar)
  assert.ok(.3*Math.sqrt(4)>.1*4 && .3*Math.sqrt(16)<.1*16,'资本收敛方向')

  // Consumer: quantities, budget and three xy-level curves; check actual sample points.
  const consumer=diagrams.indifference, toQuantity=([x,y])=>[(x-43)/5.2,(176-y)/7]
  for(const [key,U] of [['u0',100],['u1',250],['u2',400]]) {
    const curve=pathData(consumer,key)
    assert.ok(curve.length>50,'无差异曲线采样过稀')
    for(const p of curve) {
      const [x,y]=toQuantity(p); near(x*y,U,.006)
    }
  }
  for(const p of pathData(consumer,'budget')){
    const [x,y]=toQuantity(p); near(2*x+5*y,100)
  }
  const [xStar,yStar]=toQuantity(point(consumer,'optimum'))
  near(xStar,25); near(yStar,10); near(xStar*yStar,250)
  near(2*xStar+5*yStar,100); near(yStar/xStar,2/5)
  assert.ok(pathData(consumer,'u1').some(([x,y])=>x===173&&y===106),'无差异曲线必须经过最优点')
  // On the budget line, U=20X−0.4X² ≤250; U2=400 is beyond the feasible set.
  near(20*xStar-.4*xStar*xStar,250)

  // Identical triangle, two different integration orders; endpoint conditions and area.
  const integral=diagrams['integration-order']
  const toRegion=(p,ox)=>[(p[0]-ox)/120,(160-p[1])/120]
  const regions=[...integral.matchAll(/data-region="triangle"[^>]*\bd="([^"]+)"/g)]
  assert.equal(regions.length,2,'换序需展现同一区域两次')
  for(const [i,r] of regions.entries()) {
    const vertices=pairs(r[1]).map(p=>toRegion(p,i===0?28:208))
    assert.deepEqual(vertices,[[0,0],[1,0],[1,1]])
    const area=Math.abs(vertices.reduce((sum,[x,y],j)=>sum+x*vertices[(j+1)%3][1]-y*vertices[(j+1)%3][0],0))/2
    near(area,.5)
  }
  const [lo,hi]=pathData(integral,'vertical-slice').map(p=>toRegion(p,28))
  near(lo[0],hi[0]); near(lo[1],0); near(hi[1],hi[0]); assert.ok(hi[1]>lo[1])
  const [left,right]=pathData(integral,'horizontal-slice').map(p=>toRegion(p,208))
  near(left[1],right[1]); near(left[0],left[1]); near(right[0],1); assert.ok(right[0]>left[0])
}

export function checkStudyDiagrams(built=false) {
  const diagrams={}
  for(const [course,section,key] of fixtures) {
    const source=read('notes/'+course+'.md')
    const src=figure(source,key)
    const sectionStart=source.indexOf('### '+section), marker=source.indexOf('data-study-diagram="'+key+'"')
    const nextSection=source.indexOf('\n### ',sectionStart+1)
    assert.ok(sectionStart>=0 && marker>sectionStart && (nextSection<0||marker<nextSection), key+' 必须紧贴对应小节')
    assert.match(src, /<svg viewBox="0 0 360 \d+" role="img" aria-label="[^"]+"/)
    assert.match(src, /<figcaption>[^<]+<\/figcaption>/)
    assert.doesNotMatch(src, /<(?:script|image)|\b(?:href|src|on\w+)\s*=|https?:/i,key+' 不应依赖网络、脚本或外部图')
    for(const [,paint] of src.matchAll(/\b(?:fill|stroke)="([^"]+)"/g)) assert.ok(['none','currentColor'].includes(paint),key+' 应跟随主题并支持黑白打印')
    diagrams[key]=built ? figure(readBuiltNote(course+'.html'),key) : src
  }
  geometry(diagrams)
  console.log('4 幅难点图解：小节定位、主题安全、可访问性、坐标与公式' + (built?'及构建产物':'') + '校验通过')
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) checkStudyDiagrams(process.argv.includes('--built'))
