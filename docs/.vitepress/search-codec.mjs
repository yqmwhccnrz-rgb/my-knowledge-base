// MiniSearch v2 序列化的无损编码。保留词项顺序、字段、文档 ID 与词频，
// 不改变任何分词、检索覆盖范围、相关度或模糊匹配规则。
const VERSION = 1
const MAX_NUMBER = 0xffffffff
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

function putNumber(bytes, n) {
  if (!Number.isInteger(n) || n < 0 || n > MAX_NUMBER) throw new Error('invalid search index integer')
  while (n >= 128) {
    bytes.push((n % 128) + 128)
    n = Math.floor(n / 128)
  }
  bytes.push(n)
}
function prefixLength(a, b) {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) n++
  // UTF-16 代理对必须完整，否则 UTF-8 编码会丢失字符。
  if (n && n < b.length && /[\uD800-\uDBFF]/.test(b[n - 1])) n--
  return n
}

export function packSearchIndex(data) {
  const { index, ...meta } = data
  if (meta.serializationVersion !== 2 || !Array.isArray(index)) throw new Error('unsupported MiniSearch index')
  const metadata = encoder.encode(JSON.stringify(meta))
  const terms = [], suffixes = [], postings = []
  let previous = ''
  for (const [term, fields] of index) {
    const prefix = prefixLength(previous, term)
    const suffix = term.slice(prefix)
    putNumber(terms, prefix)
    putNumber(terms, suffix.length)
    suffixes.push(suffix)
    previous = term
    const entries = Object.entries(fields)
    putNumber(postings, entries.length)
    for (const [field, documents] of entries) {
      putNumber(postings, Number(field))
      const rows = Object.entries(documents)
      putNumber(postings, rows.length)
      let last = 0
      for (const [id, count] of rows) {
        const doc = Number(id)
        putNumber(postings, doc - last)
        putNumber(postings, count)
        last = doc
      }
    }
  }
  // 连续 UTF-8 文本只解码一次，省去每个词项单独解码的成本。
  const text = encoder.encode(suffixes.join(''))
  const header = [VERSION]
  putNumber(header, metadata.length)
  putNumber(header, index.length)
  putNumber(header, terms.length)
  putNumber(header, text.length)
  const packed = new Uint8Array(header.length + metadata.length + terms.length + text.length + postings.length)
  packed.set(header)
  packed.set(metadata, header.length)
  packed.set(terms, header.length + metadata.length)
  packed.set(text, header.length + metadata.length + terms.length)
  packed.set(postings, header.length + metadata.length + terms.length + text.length)
  return packed
}

function reader(bytes) {
  let offset = 0
  function number() {
    let value = 0
    for (let place = 1; place <= MAX_NUMBER; place *= 128) {
      if (offset >= bytes.length) throw new Error('truncated search index')
      const byte = bytes[offset++]
      value += (byte % 128) * place
      if (value > MAX_NUMBER) break
      if (byte < 128) return value
    }
    throw new Error('invalid search index integer')
  }
  function take(count) {
    if (count > bytes.length - offset) throw new Error('truncated search index')
    const value = bytes.subarray(offset, offset + count)
    offset += count
    return value
  }
  return { number, take, remaining: () => bytes.length - offset }
}

export function unpackSearchIndex(bytes) {
  const input = reader(bytes)
  if (input.number() !== VERSION) throw new Error('unsupported search index format')
  const metaLength = input.number()
  const count = input.number()
  const termsLength = input.number()
  const textLength = input.number()
  const meta = JSON.parse(decoder.decode(input.take(metaLength)))
  if (meta.serializationVersion !== 2) throw new Error('unsupported MiniSearch index')
  const terms = reader(input.take(termsLength))
  const text = decoder.decode(input.take(textLength))
  let textOffset = 0
  if (count > termsLength / 2) throw new Error('invalid search index size')
  const index = []
  let previous = ''
  for (let i = 0; i < count; i++) {
    const prefix = terms.number()
    if (prefix > previous.length) throw new Error('invalid search term prefix')
    const suffixLength = terms.number()
    if (suffixLength > text.length - textOffset) throw new Error('truncated search index')
    const suffix = text.slice(textOffset, textOffset + suffixLength)
    textOffset += suffixLength
    const term = previous.slice(0, prefix) + suffix
    previous = term
    const fields = {}
    const nFields = input.number()
    for (let j = 0; j < nFields; j++) {
      const field = input.number()
      const documents = {}
      const nDocuments = input.number()
      let doc = 0
      for (let k = 0; k < nDocuments; k++) {
        doc += input.number()
        documents[doc] = input.number()
      }
      fields[field] = documents
    }
    index.push([term, fields])
  }
  if (input.remaining() || terms.remaining() || textOffset !== text.length) throw new Error('invalid search index length')
  return { ...meta, index }
}
