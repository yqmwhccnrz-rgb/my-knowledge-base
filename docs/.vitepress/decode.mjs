import { inflateSync } from 'fflate'

function fromBase64(encoded) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded)
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export default function decode(encoded) {
  return new TextDecoder().decode(inflateSync(fromBase64(encoded)))
}
