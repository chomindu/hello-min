import { createContext, useContext } from 'react'
import type { ComponentType, ReactNode } from 'react'
import type { Lang } from '@guide/core/schema'
import type { Language } from '@guide/core/languages'

export type TranslationEngine = { translate(text: string): Promise<string>; destroy(): void }

/** 웹과 앱에서 다르게 동작하는 기능. 각 앱이 만들어 넣어 준다. */
export type Platform = {
  setLanguage?(lang: Language): void
  createTranslator?(lang: Language): Promise<TranslationEngine | undefined>
  sharePlan?(text: string): Promise<'shared' | 'copied' | 'cancelled'>
  planStorage?: Platform['storage']
  storage: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> }
  loadJson(path: string): Promise<unknown>
  useRoute(): { path: string; params: Record<string, string> }
  go(to: string): void
  back(): void
  Link: ComponentType<{ to: string; children: ReactNode; accessibilityLabel?: string }>
  openUrl(url: string): void
  speech: { available(lang: Lang): Promise<boolean>; speak(text: string, lang: Lang, failed?: () => void): void }
  isForeground?(): boolean
  flightOrigin?: string
  useOnline(): boolean
}

const PlatformContext = createContext<Platform | null>(null)
export const PlatformProvider = PlatformContext.Provider

export function usePlatform(): Platform {
  const platform = useContext(PlatformContext)
  if (!platform) throw new Error('PlatformProvider가 필요합니다')
  return platform
}
