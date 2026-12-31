import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { restoreNote } from '../docs/.vitepress/chapter-split.mjs'

const assets = new Map()
export function readBuiltNote(path) {
  const html = readFileSync(new URL('../docs/.vitepress/dist/notes/' + path, import.meta.url),'utf8')
  return restoreNote(html,url => {
    if (!assets.has(url)) {
      const bytes = readFileSync(new URL('../docs/.vitepress/dist'+url,import.meta.url))
      assets.set(url,JSON.parse(inflateRawSync(bytes)))
    }
    return assets.get(url)
  })
}
