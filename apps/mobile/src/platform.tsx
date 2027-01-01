import { Link as RouterLink, useGlobalSearchParams, usePathname, useRouter } from 'expo-router'
import { useMemo } from 'react'
import { mobileStorage, planStorage } from './planStorage.ts'
import { speech } from './speech.ts'
import { AppState, Linking, Share } from 'react-native'
import type { Platform } from '@guide/ui/platform'

// 앱에 함께 담는 자료. `npm run data:preview`나 `npm run data`가 만든다.
const FILES: Record<string, () => unknown> = {
  'content.json': () => require('../../web/public/data/content.json'),
  'airports/FUK.json': () => require('../../web/public/data/airports/FUK.json'),
  'airports/GMP.json': () => require('../../web/public/data/airports/GMP.json'),
  'airports/HKG.json': () => require('../../web/public/data/airports/HKG.json'),
  'airports/HND.json': () => require('../../web/public/data/airports/HND.json'),
  'airports/ICN.json': () => require('../../web/public/data/airports/ICN.json'),
  'airports/KIX.json': () => require('../../web/public/data/airports/KIX.json'),
  'airports/NRT.json': () => require('../../web/public/data/airports/NRT.json'),
  'airports/PUS.json': () => require('../../web/public/data/airports/PUS.json'),
}

export function useMobilePlatform(): Platform {
  const router = useRouter()
  return useMemo<Platform>(() => ({
    planStorage,
    sharePlan: async message => {
      const result = await Share.share({ message })
      return result.action === Share.dismissedAction ? 'cancelled' : 'shared'
    },
    storage: mobileStorage,
    loadJson: async path => {
      const file = FILES[path]
      if (!file) throw new Error(`없는 자료 ${path}`)
      return file()
    },
    useRoute: () => {
      const params = useGlobalSearchParams()
      return { path: usePathname(), params: Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === 'string')) }
    },
    go: to => router.push(to as never),
    back: () => router.canGoBack() ? router.back() : router.replace('/'),
    Link: ({ to, children, accessibilityLabel }) => <RouterLink href={to as never} accessibilityLabel={accessibilityLabel}>{children}</RouterLink>,
    openUrl: url => { if (/^(https|tel):/.test(url)) void Linking.openURL(url) },
    speech,
    isForeground: () => AppState.currentState === 'active',
    flightOrigin: process.env.EXPO_PUBLIC_FLIGHTS_ORIGIN,
    useOnline: () => true,
  }), [router])
}
