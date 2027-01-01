import * as Speech from 'expo-speech'
import type { Lang } from '@guide/core/schema'

let pending: Promise<Speech.Voice[]> | undefined
async function voiceFor(lang: Lang) {
  pending ??= Speech.getAvailableVoicesAsync().finally(() => { pending = undefined })
  const voices = await pending
  const tag = (v: Speech.Voice) => v.language.toLowerCase().replaceAll('_', '-')
  return voices.find(v => tag(v).split('-')[0] === lang)
    ?? (lang === 'yue' ? voices.find(v => /^zh-(hant-)?hk($|-)/.test(tag(v))) : undefined)
}

let latest = 0
export const speech = {
  async available(lang: Lang) {
    try { return Boolean(await voiceFor(lang)) } catch { return false }
  },
  async speak(text: string, lang: Lang, failed?: () => void) {
    const request = ++latest
    const onError = () => { if (request === latest) failed?.() }
    try {
      const voice = await voiceFor(lang)
      if (request !== latest) return
      if (!voice) return onError()
      await Speech.stop()
      if (request === latest) Speech.speak(text, { language: voice.language, voice: voice.identifier, onError })
    } catch { onError() }
  },
}
