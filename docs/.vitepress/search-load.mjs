import { inflateSync } from 'fflate'
import { unpackSearchIndex } from './search-codec.mjs'

// 仅首次打开搜索时下载，使用内容哈希的原始二进制资源；不在 SW 中缓存私有索引。
async function download(urls) {
  const parts = await Promise.all(urls.map(async url => {
    const response = await fetch(url, { credentials: 'same-origin' })
    if (!response.ok || response.redirected) throw new Error('搜索索引加载失败')
    return new Uint8Array(await response.arrayBuffer())
  }))
  const bytes = new Uint8Array(parts.reduce((n, part) => n + part.length, 0))
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

async function decode(bytes) {
  // 支持原生解压的浏览器避免在主线程进行 JS inflate，其他浏览器沿用 fflate。
  let stream
  try { stream = new DecompressionStream('deflate-raw') } catch { /* 不支持时回退 */ }
  const inflated = stream
    ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())
    : inflateSync(bytes)
  return unpackSearchIndex(inflated)
}

// 只保留压缩数据，关闭搜索框后不额外持有整份解码对象（手机内存更小）。
// 下载或解码失败不缓存错误，重新打开搜索时可以重试。
export default function createSearchLoader(urls) {
  let pending
  return async () => {
    const current = pending ??= download(urls)
    try {
      return await decode(await current)
    } catch (error) {
      if (pending === current) pending = undefined
      throw error
    }
  }
}
