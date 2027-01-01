import { findStage, stagePath } from '../journey.ts'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { searchAirports } from '@guide/core/search'
import type { Airport, Service } from '@guide/core/schema'
import { Btn, Card, Field, Fold, Heading, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useGuideState } from '../state/selection.tsx'
import { color, space, TOUCH } from '../theme.tsx'

const GROUPS: [Service, string][] = [['international', '국제선이 오는 공항'], ['domestic', '국내선 공항']]

export function Picker() {
  const content = useContent()
  const { detail, saved, choose, setTerminal, reset, setDestination, trip } = useGuideState()
  const { useRoute, go } = usePlatform()
  const { path, params } = useRoute()
  const onPickPage = path === '/pick'
  const stage = findStage(params.stage)
  const destination = stage ? stagePath(stage[0]) + (trip ? '&manual=1' : '') : '/'
  const korea = stage?.[0] === 'departure' || stage?.[0] === 'home'
  const countries = content.countries.filter(c => !stage || (c.id === 'KR') === korea)
  const airports = stage ? content.airports.filter(a => (a.countryId === 'KR') === korea) : content.airports
  const [country, setCountry] = useState<string | null>(korea ? 'KR' : null)
  const [q, setQ] = useState('')

  if (saved && detail && !saved.terminalId) return (
    <Page root title="터미널을 선택하세요">
      <Txt>이번 항공편을 이용할 터미널을 고르세요. 항공권이나 공항 안내판에서 확인할 수 있습니다.</Txt>
      <View style={s.gapS}>
        {detail.terminals.filter(t => t.handlesArrivals).map(t => (
          <Btn key={t.id} onPress={() => { setTerminal(t.id); if (onPickPage) go(destination) }}>{t.name}</Btn>
        ))}
      </View>
      <Btn onPress={reset}>공항 다시 고르기</Btn>
    </Page>
  )
  const list = q.trim() ? searchAirports(airports, q) : searchAirports(airports.filter(a => a.countryId === country), '')
  const idle = list.filter(a => a.service === 'none')
  const pick = (a: Airport) => {
    if (stage && !korea) setDestination(a.countryId)
    choose(a.id)
    if (onPickPage) go(destination)
  }
  return (
    <Page root title="공항을 선택하세요">
      <Field label="공항 검색" value={q} onChange={setQ} hint="공항 이름, 도시, 코드" />
      {q.trim() ? null : <View style={s.gapS}>
        <Heading level={2}>나라</Heading>
        <View style={s.wrap}>{countries.map(c => <Btn key={c.id} kind={c.id === country ? 'main' : 'plain'} onPress={() => setCountry(c.id)}>{c.name}</Btn>)}</View>
      </View>}
      {q.trim() ? list.length ? <Rows label="찾은 공항" airports={list} pick={pick} />
        : <Txt>찾는 공항이 없습니다. 도시 이름이나 공항 코드로 찾아보세요.</Txt>
        : country ? <>
          {GROUPS.map(([service, title]) => {
            const airports = list.filter(a => a.service === service)
            return airports.length ? <View key={service} style={s.gapS}><Heading level={2}>{title}</Heading><Rows label={title} airports={airports} pick={pick} /></View> : null
          })}
          {idle.length ? <Card><Fold key={country} title={`정기 여객편이 없는 공항 ${idle.length}곳`}><Rows label="정기 여객편이 없는 공항" airports={idle} pick={pick} /></Fold></Card> : null}
        </> : null}
    </Page>
  )
}

/** 한 줄에 공항 하나. 손가락으로 훑어 고르기 쉽게 폭을 다 쓴다. */
function Rows({ label, airports, pick }: { label: string; airports: Airport[]; pick(a: Airport): void }) {
  return (
    <View role="group" aria-label={label} style={st.list}>
      {airports.map((a, i) => (
        <Pressable key={a.id} role="button" onPress={() => pick(a)} style={[st.row, i > 0 && st.line]}>
          <View style={s.flex}><Txt bold tone={color.link}>{a.nameKo}</Txt><Txt size={14} tone={color.muted}>{[a.code, a.city].filter(Boolean).join(', ')}</Txt></View>
          {!a.operating ? <Tag tone={color.stop} bg={color.stopBg}>운영 중단</Tag> : a.hasDetail ? <Tag tone={color.open} bg={color.floor}>자세한 안내</Tag> : null}
        </Pressable>
      ))}
    </View>
  )
}
const st = StyleSheet.create({
  list: { backgroundColor: color.paper, borderRadius: 8 },
  row: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.l, paddingVertical: space.s },
  line: { borderTopWidth: 1, borderTopColor: color.floor },
})
