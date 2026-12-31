import { renderToString } from 'vue/server-renderer'
import { createHash } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { posix } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { packSearchIndex, unpackSearchIndex } from './search-codec.mjs'
import { splitNote, isChapterSplitCandidate } from './chapter-split.mjs'

const limit = 480_000
const digest = text => createHash('sha256').update(text).digest('hex').slice(0, 20)

// 保留 VitePress 原搜索框、检索规则与结果展示，扩展索引加载状态和原地重试。
// 生产构建使用无损对象入口，开发服务器/其他语种仍可接收原始 JSON。
export function searchIndexInput() {
  return {
    name: 'kb-search-input',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/vitepress/dist/client/theme-default/components/VPLocalSearchBox.vue')) return
      // 仅适配当前上游组件中的明确接口，升级时若结构变动应停止构建、人工核对。
      const replace = (source, before, after) => {
        if (source.split(before).length !== 2) this.error('VitePress 搜索接口变更，请重新核对索引适配')
        return source.replace(before, () => after)
      }
      const call = 'MiniSearch.loadJSON<Result>('
      const argument = '(await searchIndexData.value[localeIndex.value]?.())?.default,'
      let patched = replace(code, call, 'MiniSearch.loadJS<Result>(')
      patched = replace(patched, argument,
        "(data => typeof data === 'string' ? JSON.parse(data) : data)(" + argument.slice(0, -1) + "),")
      patched = replace(patched, 'const searchIndex = computedAsync(async () =>\n  markRaw(',
        `const searchIndexLoading = ref(false)
const searchIndexFailed = ref(false)
const searchIndexAttempt = ref(0)

function retrySearchIndex() {
  if (searchIndexLoading.value || !searchIndexFailed.value) return
  searchIndexLoading.value = true
  searchIndexFailed.value = false
  // 回到仍保留原查询的输入框，防止删除按钮后键盘焦点丢失。
  focusSearchInput(false)
  searchIndexAttempt.value++
}

const searchIndex = computedAsync(async (onCancel) => {
  // 读取当前重试代次，使重试无需重新打开组件。
  void searchIndexAttempt.value
  let canceled = false
  onCancel(() => { canceled = true })
  searchIndexLoading.value = true
  searchIndexFailed.value = false
  try {
    return markRaw(`)
      patched = replace(patched, '  )\n)\n\nconst disableQueryPersistence',
        `  )
  } catch {
    // 组件关闭或切换语言后，不让旧请求覆盖当前状态。
    if (!canceled) searchIndexFailed.value = true
    return undefined
  } finally {
    if (!canceled) searchIndexLoading.value = false
  }
})

const disableQueryPersistence`)
      // 加载异常不能被当作没有搜索结果，也不向用户泄露底层异常信息。
      patched = replace(patched, '    if (!index) return\n\n    // Search',
        `    if (!index) {
      results.value = []
      enableNoResults.value = false
      return
    }

    // Search`)
      patched = replace(patched, '          <li\n            v-if="filterText && !results.length && enableNoResults"',
        `          <li v-if="searchIndexLoading" class="kb-search-status" role="status" aria-live="polite">
            正在加载搜索索引…
          </li>
          <li v-else-if="searchIndexFailed" class="kb-search-status">
            <span role="alert">搜索索引加载失败，请检查网络后重试。</span>
            <button type="button" class="kb-search-retry" @click="retrySearchIndex">重试搜索</button>
          </li>
          <li
            v-else-if="filterText && !results.length && enableNoResults"`)
      return replace(patched, '<style scoped>',
        `<style scoped>
.kb-search-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 14px;
  padding: 12px;
  color: var(--vp-c-text-2);
  font-size: 14px;
  text-align: center;
}
.kb-search-retry {
  min-height: 44px;
  padding: 6px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-brand-1);
  font-weight: 500;
}
.kb-search-retry:hover {
  background: var(--vp-c-bg-soft);
}
.kb-search-retry:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
`)
    }
  }
}

export function compact(chapterPlans = new Map()) {
  const payloads = new Map()
  let decoder, searchLoader
  return {
    name: 'kb-static',
    apply: (_, env) => env.command === 'build' && !env.isSsrBuild,
    buildStart() {
      // VitePress 1.x 以首个 .js 入口启动应用，解码器须用独立的 .mjs 入口。
      decoder = this.emitFile({
        type: 'chunk', id: fileURLToPath(new URL('./decode.mjs', import.meta.url)), preserveSignature: 'strict'
      })
      searchLoader = this.emitFile({
        type: 'chunk', id: fileURLToPath(new URL('./search-load.mjs', import.meta.url)), preserveSignature: 'strict'
      })
    },
    async transform(code, id, options) {
      if (options?.ssr) return
      // 包装 VitePress 的动态索引导入，使二进制网络请求也可以异步等待；
      // 非 root 语种（如以后新增）及开发服务器仍保持原来的处理方式。
      if (id === '/@localSearchIndex') {
        return code.replace("import('@localSearchIndexroot')",
          "import('@localSearchIndexroot').then(async m => ({ default: await m.default() }))")
      }
      if (id === '/@localSearchIndexroot') {
        const json = JSON.parse(code.slice('export default '.length))
        const original = JSON.parse(json)
        const packed = packSearchIndex(original)
        if (!isDeepStrictEqual(unpackSearchIndex(packed), original)) this.error('搜索索引无损校验失败')
        const key = 'kb-data-' + digest(packed)
        payloads.set(key, { search: true, bytes: packed })
        return 'export default "' + key + '"'
      }
      // 只处理由 Vue 编译的纯静态笔记，含组件和脚本的页面仍走原有流程。
      const note = id.match(/\/notes\/(?!overview\.md$)([\w-]+)\.md$/)
      if (!note) return
      const name = note[1]
      const needsCompression = Buffer.byteLength(code) >= limit
      // 测得切页偏慢的少量静态笔记，即使未超过单模块上限，也允许分章。
      if (!needsCompression && !isChapterSplitCandidate(name)) return
      const meta = code.match(/^export const __pageData = .+$/m)
      const end = code.indexOf('import _export_sfc')
      if (!meta || end < 0 || !code.includes('const _sfc_main = {name:') || code.includes('_resolveComponent')) return
      const source = code.slice(0, end).replace('from "vue"', 'from "' + import.meta.resolve('vue') + '"')
      const module = await import('data:text/javascript;base64,' +
        Buffer.from(source + '\nexport default _sfc_render').toString('base64'))
      let html = await renderToString(module.default({}, []))
      const plan = splitNote(name, html)
      if (!plan && !needsCompression) return
      if (plan) {
        chapterPlans.set(name, plan)
        for (const asset of plan.assets) this.emitFile({type:'asset',fileName:asset.file,source:asset.bytes})
        html = plan.light
      }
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
        if (typeof data !== 'string' && data.search) {
          const encoded = deflateRawSync(data.bytes, { level: 9 })
          const urls = []
          for (let offset = 0; offset < encoded.length; offset += limit) {
            const part = encoded.subarray(offset, offset + limit)
            const fileName = 'assets/search/' + digest(part) + '.bin'
            this.emitFile({ type: 'asset', fileName, source: part })
            urls.push('new URL("' + relative(fileName) + '",import.meta.url)')
          }
          const loader = relative(this.getFileName(searchLoader))
          chunk.code = 'import loadSearchIndex from "' + loader + '"\n' +
            'const content=loadSearchIndex([' + urls.join(',') + '])\n' + chunk.code.replace(literal, 'content')
          payloads.delete(key)
          continue
        }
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
