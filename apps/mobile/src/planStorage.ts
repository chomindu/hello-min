import { File, Paths } from 'expo-file-system'

const fileFor = (key: string) => new File(Paths.document, 'plan-' + encodeURIComponent(key) + '.json')

export const planStorage = {
  async get(key: string) {
    const file = fileFor(key)
    return file.exists ? file.text() : null
  },
  async set(key: string, value: string) {
    const file = fileFor(key)
    if (value) await file.write(value)
    else if (file.exists) file.delete()
  },
}

const memory = new Map<string, string>()
const favorites = 'airport-guide:favorites'

export const mobileStorage = {
  async get(key: string) {
    return key === favorites ? planStorage.get(key) : memory.get(key) ?? null
  },
  async set(key: string, value: string) {
    if (key === favorites) return planStorage.set(key, value)
    memory.set(key, value)
  },
}
