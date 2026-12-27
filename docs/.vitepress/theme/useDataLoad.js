import { onMounted, ref } from 'vue'

export async function readData(name) {
  const response = await fetch('/data/' + name + '.json')
  if (!response.ok) throw new Error(name + ': HTTP ' + response.status)
  const data = await response.json()
  if (name !== 'reading' && !Array.isArray(data)) throw new TypeError(name)
  return data
}

export function useDataLoad(load) {
  const ready = ref(false)
  const failed = ref(false)
  async function retry() {
    failed.value = false
    try {
      await load()
      ready.value = true
    } catch (error) {
      console.error(error)
      failed.value = true
    }
  }
  onMounted(retry)
  return { ready, failed, retry }
}
