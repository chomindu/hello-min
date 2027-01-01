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
const persistent = (key: string) => key === 'airport-guide:favorites' || key.startsWith('airport-guide:prep:')

export const mobileStorage = {
  async get(key: string) {
    return persistent(key) ? planStorage.get(key) : memory.get(key) ?? null
  },
  async set(key: string, value: string) {
    if (persistent(key)) return planStorage.set(key, value)
    memory.set(key, value)
  },
}
