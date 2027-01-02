'use client'
import NextLink from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { Lang } from '@guide/core/schema'
import type { Platform, TranslationEngine } from '@guide/ui/platform'

type BrowserAPI = { create(options: { sourceLanguage: string; targetLanguage: string }): Promise<TranslationEngine> }

const TAGS: Record<Lang, string> = { ja: 'ja', en: 'en', yue: 'zh-HK' }
const voiceFor = (lang: Lang) => window.speechSynthesis?.getVoices().find(v => v.lang.replace('_', '-').startsWith(TAGS[lang]))

const watchOnline = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => { window.removeEventListener('online', notify); window.removeEventListener('offline', notify) }
}

function useRoute() {
  const path = usePathname()
  const search = useSearchParams()
  return { path: path.replace(/(.)\/$/, '$1'), params: Object.fromEntries(search) }
}

function Link({ to, children, accessibilityLabel }: { to: string; children: ReactNode; accessibilityLabel?: string }) {
  return <NextLink href={to} prefetch={false} aria-label={accessibilityLabel} className="link">{children}</NextLink>
}

export function useWebPlatform(): Platform {
  const router = useRouter()
  return useMemo<Platform>(() => ({
    setLanguage: lang => {
      document.documentElement.lang = lang
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    },
    createTranslator: async lang => {
      const api = (globalThis as { Translator?: BrowserAPI }).Translator
      return api?.create({ sourceLanguage: 'ko', targetLanguage: lang })
    },
    sharePlan: async text => {
      if (navigator.share) {
        try {
          await navigator.share({ text })
          return 'shared'
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return 'cancelled'
        }
      }
      await navigator.clipboard.writeText(text)
      return 'copied'
    },
    storage: { get: async key => window.localStorage.getItem(key), set: async (key, value) => window.localStorage.setItem(key, value) },
    loadJson: async path => {
      const res = await fetch(`/data/${path}`)
      if (!res.ok) throw new Error(`${res.status} ${path}`)
      return res.json()
    },
    useRoute, Link,
    go: to => router.push(to),
    back: () => window.history.length > 1 ? router.back() : router.push('/'),
    openUrl: url => { if (/^(https|tel):/.test(url)) window.open(url, '_blank', 'noopener') },
    speech: {
      available: async lang => {
        if (!('speechSynthesis' in window)) return false
        if (!window.speechSynthesis.getVoices().length)
          await new Promise(done => { window.speechSynthesis.addEventListener('voiceschanged', done, { once: true }); setTimeout(done, 1000) })
        return Boolean(voiceFor(lang))
      },
      speak: (text, lang, failed) => {
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = TAGS[lang]
        const voice = voiceFor(lang)
        if (!voice) return failed?.()
        utterance.voice = voice
        utterance.onerror = event => {
          if (event.error !== 'canceled' && event.error !== 'interrupted') failed?.()
        }
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(utterance)
      },
    },
    isForeground: () => !document.hidden,
    flightOrigin: '',
    useOnline: () => useSyncExternalStore(watchOnline, () => navigator.onLine, () => true),
  }), [router])
}
