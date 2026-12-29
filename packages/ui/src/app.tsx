import type { ReactNode } from 'react'
import { LinkTo, Txt } from './components/kit.tsx'
import { Page } from './components/Page.tsx'
import { PlatformProvider, usePlatform } from './platform.tsx'
import type { Platform } from './platform.tsx'
import { ANYTIME, ROUTES } from './routes.tsx'
import { Picker } from './screens/Picker.tsx'
import { NowContext, Ready, SelectionProvider, useOptionalSelection } from './state/selection.tsx'

export function GuideRoot({ platform, now = null, children }: { platform: Platform; now?: Date | null; children: ReactNode }) {
  return <PlatformProvider value={platform}><NowContext.Provider value={now}><SelectionProvider>{children}</SelectionProvider></NowContext.Provider></PlatformProvider>
}

function Current() {
  const { path } = usePlatform().useRoute()
  const selection = useOptionalSelection()
  const clean = path.length > 1 ? path.replace(/\/$/, '') : path
  const Screen = ROUTES[clean]
  if (!Screen) return <Page title="없는 화면입니다"><Txt>주소가 바뀌었거나 잘못되었습니다.</Txt><LinkTo to="/">시설 화면으로</LinkTo></Page>
  return selection || ANYTIME.includes(clean) ? <Screen /> : <Picker />
}

export const GuideScreen = () => <Ready>{() => <Current />}</Ready>
