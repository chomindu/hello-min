import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { usePlatform } from '../platform.tsx'
import { useLanguage, useTranslation } from '../language.tsx'
import { label as localized } from '@guide/core/languages'
import { useAirport } from '../state/selection.tsx'
import { color, MAX_WIDTH, space, TOUCH } from '../theme.tsx'
import { Btn, Heading, Notice, Txt } from './kit.tsx'

const TABS = [['/', '홈'], ['/airport', '시설'], ['/use', '공항 이용'], ['/prep', '여행 준비'], ['/phrases', '회화']] as const
const tabOf = (path: string) =>
  path === '/' ? '/' : /^\/(use|trouble)/.test(path) ? '/use' : /^\/(prep|cards|howto)/.test(path) ? '/prep' : /^\/(phrases|dialogue)/.test(path) ? '/phrases' : '/airport'

export function BottomNav() {
  const { useRoute, Link } = usePlatform()
  const active = tabOf(useRoute().path)
  const lang = useLanguage()
  return (
    <View role="navigation" aria-label={useTranslation('주요 메뉴')} style={st.nav}>
      {TABS.map(([to, label]) => (
        <View key={to} style={[st.tab, active === to && st.tabOn]}>
          <Link to={to} accessibilityLabel={active === to ? localized(lang, label) + ', ' + localized(lang, '현재 메뉴') : undefined}>
            <Txt bold={active === to} size={14} tone={active === to ? color.ink : color.paper} style={st.tabText}>{label}</Txt>
          </Link>
        </View>
      ))}
    </View>
  )
}

export function Page({ title, children, root }: { title: string; children: ReactNode; root?: boolean }) {
  const { back } = usePlatform()
  const airport = useAirport()?.airport
  return (
    <View style={[st.screen, { direction: useLanguage() === 'ar' ? 'rtl' : 'ltr' }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.scroll}>
        <View role="main" style={st.body}>
          {airport && !airport.operating ? <Notice tone="stop" role="alert">{airport.notice ?? '이 공항은 현재 운영하지 않습니다'}</Notice> : null}
          {root ? null : <Btn onPress={back} label="이전 화면으로">이전</Btn>}
          <Heading level={1}>{title}</Heading>
          {children}
        </View>
      </ScrollView>
      <BottomNav />
    </View>
  )
}
const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.floor }, scroll: { alignItems: 'center', paddingBottom: space.xl },
  body: { width: '100%', maxWidth: MAX_WIDTH, padding: space.l, gap: space.l },
  nav: { flexDirection: 'row', backgroundColor: color.board, paddingHorizontal: space.xs, paddingVertical: space.xs },
  tab: { flex: 1, minHeight: TOUCH, justifyContent: 'center', borderRadius: 4, minWidth: 0 }, tabOn: { backgroundColor: color.paper },
  tabText: { textAlign: 'center', width: '100%', display: 'flex', justifyContent: 'center', paddingVertical: space.m },
})
