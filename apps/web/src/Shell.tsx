'use client'
import { useServerInsertedHTML } from 'next/navigation'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { GuideRoot } from '@guide/ui/app'
import { useWebPlatform } from './platform.tsx'
import { OfflineStatus } from './OfflineStatus.tsx'

/** react-native-web의 스타일을 첫 HTML에 넣어 화면이 흐트러졌다 잡히는 일을 막는다. */
function useNativeStyles() {
  const done = useRef(false)
  useServerInsertedHTML(() => {
    if (done.current) return null
    done.current = true
    const sheet = (StyleSheet as unknown as { getSheet(): { id: string; textContent: string } }).getSheet()
    return <style id={sheet.id} dangerouslySetInnerHTML={{ __html: sheet.textContent }} />
  })
}

export function Shell({ children }: { children: ReactNode }) {
  useNativeStyles()
  return <GuideRoot platform={useWebPlatform()}><OfflineStatus />{children}</GuideRoot>
}
