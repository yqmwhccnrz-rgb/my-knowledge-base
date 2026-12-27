import { renderToString } from 'vue/server-renderer'
import { createHash } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { posix } from 'node:path'

const limit = 480_000
const digest = text => createHash('sha256').update(text).digest('hex').slice(0, 20)

export function compact() {
  const payloads = new Map()
  let decoder
  return {
    name: 'kb-static',
    apply: (_, env) => env.command === 'build' && !env.isSsrBuild,
    buildStart() {
      // VitePress 1.x 以首个 .js 入口启动应用，解码器须用独立的 .mjs 入口。
      decoder = this.emitFile({
        type: 'chunk', id: fileURLToPath(new URL('./decode.mjs', import.meta.url)), preserveSignature: 'strict'
      })
    },
    async transform(code, id, options) {
      if (options?.ssr || Buffer.byteLength(code) < limit) return
      if (id === '/@localSearchIndexroot') {
        const json = JSON.parse(code.slice('export default '.length))
        const key = 'kb-data-' + digest(json)
        payloads.set(key, json)
        return 'export default "' + key + '"'
      }
      // 只处理由 Vue 编译的纯静态笔记，含组件和脚本的页面仍走原有流程。
      if (!/\/notes\/(?!overview\.md$)[\w-]+\.md$/.test(id)) return
      const meta = code.match(/^export const __pageData = .+$/m)
      const end = code.indexOf('import _export_sfc')
      if (!meta || end < 0 || !code.includes('const _sfc_main = {name:') || code.includes('_resolveComponent')) return
      const source = code.slice(0, end).replace('from "vue"', 'from "' + import.meta.resolve('vue') + '"')
      const module = await import('data:text/javascript;base64,' +
        Buffer.from(source + '\nexport default _sfc_render').toString('base64'))
      const html = await renderToString(module.default({}, []))
      const key = 'kb-data-' + digest(html)
      payloads.set(key, html)
      // VitePress 在直达页的 lean 模块中自动剥离静态正文，复用服务端 HTML。
      return meta[0] + '\nimport {createStaticVNode} from "vue"\n' +
        'export default {render(){return createStaticVNode("' + key + '", 1)}}'
    },

    // 在精简版生成后才关联正文，避免直接打开笔记时又下载一份正文。
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const marker = chunk.code.match(/["'](kb-data-[a-f0-9]{20})["']/)
        if (!marker) continue
        const [literal, key] = marker
        const data = payloads.get(key)
        if (!data || chunk.fileName.endsWith('.lean.js')) this.error('静态内容关联异常 ' + chunk.fileName)
        const relative = file => './' + posix.relative(posix.dirname(chunk.fileName), file)
        const imports = ['import decode from "' + relative(this.getFileName(decoder)) + '"']
        const encoded = deflateRawSync(data, { level: 9 }).toString('base64')
        const names = []
        for (let offset = 0; offset < encoded.length; offset += limit) {
          const part = encoded.slice(offset, offset + limit)
          const fileName = 'assets/content/' + digest(part) + '.js'
          this.emitFile({ type: 'asset', fileName, source: 'export default "' + part + '"' })
          const name = 'part' + names.length
          imports.push('import ' + name + ' from "' + relative(fileName) + '"')
          names.push(name)
        }
        const content = 'const content=decode(' + names.join('+') + ')'
        chunk.code = [...imports, content, chunk.code.replace(literal, 'content')].join('\n')
        payloads.delete(key)
      }
      if (payloads.size) this.error('存在未关联的静态内容')
    }
  }
}
