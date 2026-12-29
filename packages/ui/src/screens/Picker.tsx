import { useState } from 'react'
import { View } from 'react-native'
import { searchAirports } from '@guide/core/search'
import type { Airport } from '@guide/core/schema'
import { Btn, Field, Heading, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useGuideState } from '../state/selection.tsx'

export function Picker() {
  const { countries, airports } = useContent()
  const { detail, saved, choose, setTerminal, reset } = useGuideState()
  const { useRoute, go } = usePlatform()
  const onPickPage = useRoute().path === '/pick'
  const [country, setCountry] = useState<string | null>(null)
  const [q, setQ] = useState('')

  if (saved && detail && !saved.terminalId) return (
    <Page root title="터미널을 선택하세요">
      <Txt>비행기에서 내려 나온 터미널을 고르세요. 입국장 안내판이나 탑승권에서 확인할 수 있습니다.</Txt>
      <View style={s.gapS}>
        {detail.terminals.filter(t => t.handlesArrivals).map(t => (
          <Btn key={t.id} onPress={() => { setTerminal(t.id); if (onPickPage) go('/') }}>{t.name}</Btn>
        ))}
      </View>
      <Btn onPress={reset}>공항 다시 고르기</Btn>
    </Page>
  )
  const list = q.trim() ? searchAirports(airports, q) : searchAirports(airports.filter(a => a.countryId === country), '')
  const pick = (a: Airport) => { choose(a.id); if (onPickPage) go('/') }
  return (
    <Page root title="공항을 선택하세요">
      <Field label="공항 검색" value={q} onChange={setQ} hint="공항 이름, 도시, 코드" />
      {q.trim() ? null : <View style={s.gapS}>
        <Heading level={2}>나라</Heading>
        <View style={s.wrap}>{countries.map(c => <Btn key={c.id} kind={c.id === country ? 'main' : 'plain'} onPress={() => setCountry(c.id)}>{c.name}</Btn>)}</View>
      </View>}
      {country || q.trim() ? <View style={s.gapS}>
        <Heading level={2}>공항</Heading>
        {list.map(a => <Btn key={a.id} onPress={() => pick(a)}>{`${a.nameKo}${a.code ? ` (${a.code})` : ''} ${a.city}`}</Btn>)}
        {list.length ? null : <Txt>아직 준비한 공항이 없습니다. 지금은 간사이공항부터 안내합니다.</Txt>}
      </View> : null}
    </Page>
  )
}
