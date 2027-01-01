import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import type { Stop } from '@guide/core/schema'
import { stopsFor, timedFrom } from '@guide/core/transit'
import { Card, Choices, ExternalLink, Heading, LinkTo, LocalText, localLang, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { usePlatform } from '../platform.tsx'
import { useSelection } from '../state/selection.tsx'
import { color, space, TOUCH } from '../theme.tsx'
import { minutesText, RouteCard } from './Transit.tsx'

const REVERSE = { same: '공항으로 돌아올 때는 반대 순서입니다.', separate: '공항으로 돌아올 때는 서는 곳이 다릅니다. 이 표를 거꾸로 보지 말고 공식 노선 안내에서 확인하세요.', unknown: '공항으로 돌아올 때의 순서는 확인 중입니다.' }

export function RouteStops() {
  const id = usePlatform().useRoute().params.id
  const { detail, terminal } = useSelection()
  const route = detail.routes.find(r => r.id === id)
  const [chosen, setChosen] = useState<string | null>(null)
  if (!route) return <Page title="없는 노선입니다"><LinkTo to="/transit">대중교통 전체 보기</LinkTo></Page>
  const from = timedFrom(route)
  const service = chosen ?? route.services[0]?.id ?? null
  return (
    <Page title={route.name}>
      <RouteCard route={route} full />
      {route.stops.length ? <>
        <Heading level={2}>정류장 순서</Heading>
        {route.services.length > 1 ? <Choices label={route.separateDirections ? '방면' : '열차·버스 종류'} options={route.services.map(x => ({ id: x.id, label: x.name }))} value={service} onChange={setChosen} /> : null}
        <Card>
          <View role="list" aria-label="정류장">
            {stopsFor(route, service).map(({ stop, stopsHere }, i) => (
              <StopRow key={stop.nameKo + i} stop={stop} fare={stop.fare ?? route.fare?.text} index={i} stopsHere={stopsHere} current={stop.terminalId === terminal.id} minutes={service ? stop.minutes?.[service] : undefined} />
            ))}
          </View>
        </Card>
        {from && from !== terminal.id ? <Txt>{`걸리는 시간은 ${detail.terminals.find(t => t.id === from)?.name}에서 떠날 때 기준입니다.`}</Txt> : null}
        <Txt>{REVERSE[route.reverse]}</Txt>
        {route.reverse === 'separate' ? <ExternalLink url={route.officialUrl}>공항 방향 정류장 확인</ExternalLink> : null}
      </> : <Notice>정류장 순서를 확인하지 못했습니다. 위의 공식 노선 안내에서 확인하세요.</Notice>}
      <LinkTo to="/transit">다른 노선 보기</LinkTo>
    </Page>
  )
}

function StopRow({ stop, fare, index, stopsHere, current, minutes }: { stop: Stop; fare?: string; index: number; stopsHere: boolean; current: boolean; minutes?: number }) {
  const { country } = useSelection()
  const [on, setOn] = useState(false)
  const marked = current ? { 'aria-current': 'location' } : {}
  return (
    <View role="listitem" {...marked} style={[st.item, current && st.here]}>
      <Pressable role="button" aria-expanded={on} onPress={() => setOn(!on)} style={st.row}>
        <Txt bold style={st.no}>{`${index + 1}.`}</Txt>
        <View style={s.flex}>
          <Txt bold tone={stopsHere ? color.ink : color.muted}>{stop.nameKo}</Txt>
          <LocalText lang={localLang(country.id)} size={15} tone={color.muted}>{stop.nameLocal}</LocalText>
          {current ? <Txt size={14} bold>지금 고른 터미널</Txt> : null}
        </View>
        {stopsHere ? <Txt>{stop.terminalId && !minutes ? '공항' : minutesText(minutes)}</Txt> : <Tag>통과</Tag>}
      </Pressable>
      {on ? (
        <View style={st.more}>
          {stop.number ? <Txt>{`역 번호: ${stop.number}`}</Txt> : null}
          {stop.terminalId ? null : <Txt>{`요금: ${fare ?? '확인 중'}`}</Txt>}
          <Txt>{`갈아탈 수 있는 노선: ${stop.transfers.join(', ') || '확인된 노선 없음'}`}</Txt>
        </View>
      ) : null}
    </View>
  )
}
const st = StyleSheet.create({
  item: { borderBottomWidth: 1, borderBottomColor: color.line }, here: { backgroundColor: color.floor },
  row: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: space.s, paddingHorizontal: space.xs },
  no: { minWidth: 30 }, more: { paddingLeft: 42, paddingBottom: space.m, gap: 2 },
})
