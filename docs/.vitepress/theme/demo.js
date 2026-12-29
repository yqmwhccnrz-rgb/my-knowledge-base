import { demos, picture } from '../demos.mjs'

export function toggleDemo(button) {
  const figure = button.closest('[data-demo]')
  if (!figure || !button.isConnected) return
  const key = figure.dataset.demo
  const demo = demos[key]
  const old = figure.querySelector('.demo-live')
  button.setAttribute('aria-expanded', String(!old))
  if (old) {
    old.remove()
    button.textContent = button.dataset.label
    return
  }
  button.dataset.label = button.textContent
  button.textContent = '收起演示'
  const live = document.createElement('div')
  live.className = 'demo-live'
  const graph = document.createElement('div')
  graph.setAttribute('aria-live', 'polite')
  live.append(graph)
  button.before(live)
  const values = demo.steps ? [0] : demo.inputs.map((v) => v.value)
  function render() {
    graph.innerHTML = picture(demo, values)
  }
  if (demo.steps) {
    live.insertAdjacentHTML(
      'beforeend',
      '<div class="demo-steps"><button type="button">上一步</button><output></output><button type="button">下一步</button></div>'
    )
    const [back, next] = live.querySelectorAll('button')
    function step(i) {
      values[0] = i
      back.disabled = i === 0
      next.textContent = i === demo.steps - 1 ? '重来' : '下一步'
      live.querySelector('output').textContent = `${i + 1} / ${demo.steps}`
      render()
    }
    back.onclick = () => step(values[0] - 1)
    next.onclick = () => step((values[0] + 1) % demo.steps)
    step(0)
  } else {
    demo.inputs.forEach(({ name, min, max, step, value }, index) => {
      const label = document.createElement('label')
      label.innerHTML = `${name}<input aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output>${value}</output>`
      live.append(label)
      const input = label.querySelector('input')
      input.oninput = () => {
        values[index] = input.valueAsNumber
        label.querySelector('output').value = input.value
        render()
      }
      if (key === 'tangent') {
        graph.className = 'demo-drag'
        function move(e) {
          const rect = graph.querySelector('svg').getBoundingClientRect()
          input.value = (((e.clientX - rect.left) * 360) / rect.width - 180) / 45
          input.oninput()
        }
        graph.onpointerdown = (e) => {
          if (!e.target.closest('svg')) return
          graph.setPointerCapture(e.pointerId)
          move(e)
        }
        graph.onpointermove = (e) => {
          if (graph.hasPointerCapture(e.pointerId)) move(e)
        }
      }
    })
    render()
  }
}
