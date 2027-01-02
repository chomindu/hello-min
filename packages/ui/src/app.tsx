import type { ReactNode } from 'react'
import { LanguageProvider } from './language.tsx'
import { LinkTo, Txt } from './components/kit.tsx'
import { Page } from './components/Page.tsx'
import { PlatformProvider, usePlatform } from './platform.tsx'
import type { Platform } from './platform.tsx'
import { ANYTIME, ROUTES } from './routes.tsx'
import { AirportBasic } from './screens/AirportBasic.tsx'
import { Picker } from './screens/Picker.tsx'
import { NowContext, Ready, SelectionProvider, useAirport, useOptionalSelection } from './state/selection.tsx'

export function GuideRoot({ platform, now = null, children }: { platform: Platform; now?: Date | null; children: ReactNode }) {
  return <PlatformProvider value={platform}><LanguageProvider><NowContext.Provider value={now}><SelectionProvider>{children}</SelectionProvider></NowContext.Provider></LanguageProvider></PlatformProvider>
}

function Current() {
  const { path, params } = usePlatform().useRoute()
  const selection = useOptionalSelection()
  const here = useAirport()
  const clean = path.length > 1 ? path.replace(/\/$/, '') : path
  const Screen = ROUTES[clean]
  if (!Screen) return <Page title="없는 화면입니다"><Txt>주소가 바뀌었거나 잘못되었습니다.</Txt><LinkTo to="/">홈으로</LinkTo></Page>
  if (selection || ANYTIME.includes(clean)) return <Screen key={JSON.stringify(params)} /> // 같은 화면에서 주소의 조건만 바뀌어도 새로 연다
  return here && !here.airport.hasDetail ? <AirportBasic /> : <Picker />
}

export const GuideScreen = () => <Ready>{() => <Current />}</Ready>
