import { line } from 'd3-shape'

const blue = 'var(--kb-ink)'
const ink = 'currentColor'
const fmt = (x) => Number(x.toFixed(2))
const path = line()
const stroke = (points, color = ink, dash = false) =>
  `<path d="${path(points)}" fill="none" stroke="${color}" stroke-width="2"${dash ? ' stroke-dasharray="5 4"' : ''}/>`
const dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${blue}"/>`
const text = (x, y, value, color = ink) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="15">${value}</text>`
const curve = (n, f, color = blue) =>
  stroke(
    Array.from({ length: n + 1 }, (_, i) => f(i / n)),
    color
  )
const axes = stroke([
  [32, 14],
  [32, 143],
  [330, 143]
])
const svg = (drawing, label) => `<svg viewBox="0 0 360 170" role="img" aria-label="${label}">${drawing}</svg>`
const range = (name, min, max, step, value) => ({ name, min, max, step, value })

export const demos = {
  tangent: {
    title: '切线斜率',
    inputs: [range('横坐标 x', -3, 3, 0.1, 2)],
    draw(x) {
      const point = (t) => [180 + 45 * t, 138 - 12 * t * t]
      const [cx, cy] = point(x)
      const tangent = (d) => [cx + 45 * d, cy - 24 * x * d]
      return [
        stroke([
          [20, 138],
          [340, 138]
        ]) +
          stroke([
            [180, 12],
            [180, 153]
          ]) +
          curve(48, (t) => point(6 * t - 3), ink) +
          stroke([tangent(-2), tangent(2)], blue) +
          dot(cx, cy, 7) +
          text(337, 157, 'x'),
        `y = x²，在 x = ${x} 处，斜率 2x = ${fmt(2 * x)}。`
      ]
    }
  },
  market: {
    title: '需求移动',
    inputs: [range('需求截距', 30, 70, 5, 50)],
    draw(a) {
      const p = (a + 10) / 5,
        q = 3 * p - 10
      const demand = (n) => [
        [32, 143 - 1.8 * n],
        [32 + 4 * n, 143]
      ]
      return [
        axes +
          stroke(demand(50), ink, true) +
          stroke([
            [32, 131],
            [312, 47]
          ]) +
          stroke(demand(a), blue) +
          dot(32 + 4 * q, 143 - 3.6 * p) +
          text(17, 20, 'P') +
          text(335, 161, 'Q') +
          text(277, 32, '供给') +
          text(88, 160, '需求', blue),
        `需求量 = ${a} − 2P，供给量 = 3P − 10。均衡价格 ${p}，均衡数量 ${q}。`
      ]
    }
  },
  compound: {
    title: '单利与复利',
    inputs: [range('年利率 (%)', 0, 20, 1, 10), range('年数', 1, 10, 1, 2)],
    draw(rate, n) {
      const i = rate / 100,
        end = (1 + i) ** n,
        y = (v) => 143 - (115 * (v - 1)) / Math.max(end - 1, 0.4)
      return [
        axes +
          stroke(
            [
              [32, 143],
              [315, y(1 + i * n)]
            ],
            ink,
            true
          ) +
          curve(n, (t) => [32 + 283 * t, y((1 + i) ** (n * t))]) +
          dot(315, y(end)) +
          text(31, 162, '现在') +
          text(295, 162, `第 ${n} 年`) +
          text(51, 130, '100'),
        `本金 100 元。单利（虚线）${fmt(100 * (1 + n * i))} 元，年复利（实线）${fmt(100 * end)} 元。`
      ]
    }
  },
  multiplier: {
    title: '支出乘数',
    inputs: [range('边际消费倾向', 0, 0.9, 0.1, 0.8)],
    draw(b) {
      const bars = Array.from({ length: 6 }, (_, i) => {
        const x = 58 + i * 48,
          h = 100 * b ** i
        return (
          `<rect x="${x - 14}" y="${143 - h}" width="28" height="${h}" fill="${blue}" rx="3"/>` +
          text(x, 135 - h, fmt(h)) +
          text(x, 162, i + 1)
        )
      })
      return [
        axes + bars.join(''),
        `简单两部门模型。前六轮新增收入如图，初始支出增加 100，最终收入增加 100 ÷ (1 − ${b}) ≈ ${fmt(100 / (1 - b))}。`
      ]
    }
  },
  residual: {
    title: '观察残差',
    inputs: [range('样本 x', 1, 5, 1, 4)],
    draw(x) {
      const data = [2, 4, 5, 7, 9],
        fit = 0.3 + 1.7 * x,
        cx = 38 * x + 12,
        y = data[x - 1]
      return [
        stroke([
          [32, 14],
          [32, 143],
          [220, 143]
        ]) +
          stroke([
            [50, 119],
            [202, 37.4]
          ]) +
          stroke(
            [
              [cx, 143 - y * 12],
              [cx, 143 - fit * 12]
            ],
            blue
          ) +
          data
            .map(
              (v, i) =>
                dot(38 * (i + 1) + 12, 143 - 12 * v, i === x - 1 ? 7 : 3) +
                text(38 * (i + 1) + 12, 162, i + 1)
            )
            .join('') +
          text(112, 24, '拟合值 = 0.3 + 1.7x') +
          text(286, 24, '残差放大') +
          stroke(
            [
              [235, 83],
              [338, 83]
            ],
            ink,
            true
          ) +
          stroke(
            [
              [286, 83],
              [286, 83 - 120 * (y - fit)]
            ],
            blue
          ) +
          dot(286, 83 - 120 * (y - fit)) +
          text(247, 76, '0'),
        `第 ${x} 个点的残差 = ${y} − ${fmt(fit)} = ${fmt(y - fit)}。`
      ]
    }
  },
  risk: {
    title: '分散风险',
    inputs: [range('相关系数 ρ', -1, 1, 0.1, 0)],
    draw(rho) {
      const risk = (w) => Math.sqrt(w * w + (1 - w) ** 2 + 2 * w * (1 - w) * rho)
      return [
        axes +
          curve(60, (w) => [40 + 270 * w, 143 - 112 * risk(w)]) +
          dot(175, 143 - 112 * risk(0.5)) +
          text(52, 18, '20%') +
          text(48, 163, '全投 A') +
          text(175, 163, '各半') +
          text(300, 163, '全投 B'),
        `两项资产的标准差均为 20%。各投一半时，组合标准差为 ${fmt(20 * risk(0.5))}%。`
      ]
    }
  },
  gradient: {
    title: '梯度下降',
    inputs: [range('学习率', 0.1, 1.1, 0.1, 0.1), range('迭代次数', 0, 5, 1, 1)],
    draw(rate, n) {
      const point = (w) => [180 + 28 * (w - 3), 146 - 4.5 * (w - 3) ** 2]
      const w = 3 - 2 * (1 - 2 * rate) ** n
      return [
        curve(60, (t) => point(10 * t - 2), ink) +
          dot(...point(w), 7) +
          text(180, 165, '最小值 w = 3') +
          text(180, 22, '损失 (w − 3)²'),
        `从 w = 1 出发，第 ${n} 步 w ≈ ${fmt(w)}，损失 ≈ ${fmt((w - 3) ** 2)}。`
      ]
    }
  },

  insertion: {
    title: '直接插入排序',
    steps: 5,
    preview: 3,
    draw(i) {
      const a = [5, 2, 4, 1, 3],
        key = a[i]
      const row = (n) => cells(a, 0, n, i)
      const before = row(40)
      for (let j = 1; j <= i; j++) {
        const value = a[j]
        let k = j
        while (k > 0 && a[k - 1] > value) {
          a[k] = a[k - 1]
          k--
        }
        a[k] = value
      }
      return [
        text(180, 21, '初始顺序') +
          before +
          text(180, 102, `前 ${i + 1} 项已排好`) +
          cells(a, 0, 119, a.indexOf(key)),
        i ? `把 ${key} 插入左侧有序区，比它大的元素依次右移。` : '把第一项看作有序区，从第二项开始插入。'
      ]
    }
  },
  traversal: {
    title: '二叉树先序遍历',
    steps: 5,
    preview: 4,
    draw(i) {
      const nodes = [
        [180, 24],
        [107, 78],
        [62, 133],
        [152, 133],
        [253, 78]
      ]
      return [
        [
          [0, 1],
          [1, 2],
          [1, 3],
          [0, 4]
        ]
          .map(([a, b]) => stroke([nodes[a], nodes[b]]))
          .join('') +
          nodes
            .map(
              ([x, y], j) =>
                `<circle cx="${x}" cy="${y}" r="18" fill="${j <= i ? blue : 'var(--vp-c-bg)'}" stroke="${ink}"/>` +
                text(x, y + 5, 'ABDEC'[j], j <= i ? 'var(--vp-c-bg)' : ink)
            )
            .join(''),
        '根 → 左 → 右。访问顺序为 ' + [...'ABDEC'].slice(0, i + 1).join(' → ') + '。'
      ]
    }
  },
  containers: {
    title: '栈与队列',
    steps: 5,
    preview: 3,
    draw(i) {
      const a = [...'ABC'].slice(0, i + 1),
        n = Math.max(i - 2, 0)
      return [
        text(180, 25, '栈 · 右侧进出') +
          cells(a.slice(0, a.length - n), 0, 39) +
          text(180, 107, '队列 · 右进左出') +
          cells(a.slice(n), 0, 120),
        n
          ? `第 ${n} 次取出。栈弹出 ${a[a.length - n]}，队列移出 ${a[n - 1]}。`
          : `将 ${a[i]} 分别放入栈和队列。`
      ]
    }
  },
  schedule: {
    title: 'CPU 调度',
    steps: 3,
    preview: 2,
    draw(i) {
      function gantt(order, y) {
        let start = 0
        return (
          order
            .slice(0, i + 1)
            .map((p) => {
              const x = 28 + 38 * start,
                time = { A: 5, B: 2, C: 1 }[p]
              start += time
              return (
                `<rect x="${x}" y="${y}" width="${time * 38 - 2}" height="31" rx="4" fill="${blue}" opacity=".18"/>` +
                text(x + 19 * time, y + 21, p) +
                text(28 + 38 * start, y + 47, start)
              )
            })
            .join('') + text(28, y + 47, '0')
        )
      }
      return [
        text(180, 21, '先来先服务') +
          gantt(['A', 'B', 'C'], 30) +
          text(180, 105, '短作业优先') +
          gantt(['C', 'B', 'A'], 114),
        '三者同时就绪，按 A、B、C 入队，耗时分别为 5、2、1。非抢占，忽略切换开销。'
      ]
    }
  },
  paging: {
    title: '页面置换',
    steps: 4,
    preview: 3,
    draw(i) {
      const slots = [
        ['A', '—'],
        ['A', 'B'],
        ['A', 'B'],
        ['C', 'B']
      ]
      return [
        text(180, 21, '访问顺序') +
          cells([...'ABAC'], 0, 34, i) +
          text(90, 105, 'FIFO') +
          text(270, 105, 'LRU') +
          cells(slots[i], -90, 119) +
          cells(i === 3 ? ['A', 'C'] : slots[i], 90, 119),
        [
          '访问 A，缺页。',
          '访问 B，两个页框已满。',
          '再次访问 A，命中。FIFO 不改变入队次序。',
          '访问 C。FIFO 淘汰先来的 A，LRU 淘汰更久未访问的 B。'
        ][i]
      ]
    }
  },
  cache: {
    title: '直接映射',
    inputs: [range('主存块号', 0, 15, 1, 9)],
    draw(n) {
      return [
        text(180, 28, `主存第 ${n} 块`) +
          stroke(
            [
              [180, 38],
              [180, 57],
              [96 + 56 * (n % 4), 102]
            ],
            blue
          ) +
          cells([0, 1, 2, 3], 0, 105, n % 4) +
          text(180, 161, 'Cache 行号'),
        `块号除以 4，余数 ${n % 4} 是行号，商 ${Math.floor(n / 4)} 是标记。`
      ]
    }
  },
  tcp: {
    title: 'TCP 握手与挥手',
    steps: 7,
    preview: 2,
    draw(i) {
      const close = i >= 3,
        step = close ? i - 3 : i
      const rows = close
        ? ['FIN   seq=u', 'ACK   ack=u+1', 'FIN   seq=w', 'ACK   ack=w+1']
        : ['SYN   seq=x', 'SYN + ACK   seq=y, ack=x+1', 'ACK   ack=y+1']
      return [
        text(38, 17, '客户端') +
          text(321, 17, '服务端') +
          stroke([
            [38, 26],
            [38, 164]
          ]) +
          stroke([
            [321, 26],
            [321, 164]
          ]) +
          rows
            .slice(0, step + 1)
            .map((s, j) => {
              const back = j === 1 || (close && j === 2),
                x = back ? 38 : 321,
                y = 54 + 35 * j,
                c = j === step ? blue : ink
              return (
                stroke(
                  [
                    [359 - x, y],
                    [x, y]
                  ],
                  c
                ) +
                stroke(
                  [
                    [x + (back ? 9 : -9), y - 5],
                    [x, y],
                    [x + (back ? 9 : -9), y + 5]
                  ],
                  c
                ) +
                text(180, y - 7, s, c)
              )
            })
            .join(''),
        [
          '客户端发起连接。',
          '服务端确认 x，同时发送自己的初始序号 y。',
          '客户端确认 y，服务端收到后连接建立。',
          '以客户端主动关闭为例，客户端发送 FIN。',
          '服务端确认，仍可发送剩余数据。',
          '服务端发送完毕，也发出 FIN。',
          '客户端发回确认，进入 TIME_WAIT。'
        ][i]
      ]
    }
  }
}

function cells(values, offset, y, active = -1) {
  return values
    .map((v, i) => {
      const x = 180 + offset + 56 * (i - (values.length - 1) / 2)
      return (
        `<rect x="${x - 24}" y="${y}" width="48" height="34" rx="5" stroke="${i === active ? blue : ink}" fill="${blue}" fill-opacity="${i === active ? 0.22 : 0.04}"/>` +
        text(x, y + 23, v)
      )
    })
    .join('')
}

export function picture(demo, values) {
  const [drawing, caption] = demo.draw(...values)
  return svg(drawing, demo.title) + `<div class="demo-caption">${caption}</div>`
}

export function staticDemo(key, original) {
  const demo = demos[key]
  const values = demo.steps ? [demo.preview] : demo.inputs.map((v) => v.value)
  return `<figure class="note-figure demo" data-demo="${key}"><div class="demo-paper">${original || picture(demo, values)}</div><button type="button" class="demo-toggle" aria-expanded="false">${demo.title} · ${demo.steps ? '逐步演示' : '调节参数'}</button></figure>`
}
