import { useState } from 'react'
import { View } from 'react-native'
import { findGates, gateRange, parseGate } from '@guide/core/gates'
import type { GateZone } from '@guide/core/schema'
import { walkTo } from '@guide/core/walk'
import { Card, ExternalLink, Field, Heading, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { departureBoardUrl } from '../components/DepartureBoard.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { WalkNote, walkText } from '../components/WalkNote.tsx'
import { usePlatform } from '../platform.tsx'
import { useSelection } from '../state/selection.tsx'
import { color } from '../theme.tsx'

const FLIGHTS = { international: '국제선', domestic: '국내선', both: '국제선·국내선' } as const

export function Gates() {
  const { detail, airport } = useSelection()
  const [q, setQ] = useState(usePlatform().useRoute().params.q ?? '')
  const zones = findGates(detail.gates, q)
  const gate = String(parseGate(q)?.number ?? '')
  return (
    <Page title="탑승구 찾기">
      <Notice>탑승구는 바뀔 수 있으니 공항 안내 화면을 확인하세요</Notice>
      <Field label="탑승구 번호" value={q} onChange={setQ} hint={detail.gates.some(g => g.prefix) ? '앞 문자도 입력하세요 (예: R1)' : '탑승권에 적힌 번호 (예: 12)'} />
      {zones.map(z => <Zone key={z.id} zone={z} gate={gate} />)}
      {q.trim() && !zones.length ? <Card><Txt bold>확인되지 않은 탑승구입니다</Txt><Txt>번호를 다시 확인하거나 공항의 운항 안내를 보세요.</Txt></Card> : null}
      <Card>
        <Heading level={2}>탑승구 번호를 모를 때</Heading>
        <Txt>항공편 이름(예: KE123)으로 공항의 운항 안내에서 찾습니다. 인터넷이 필요합니다.</Txt>
        <ExternalLink url={departureBoardUrl(airport) ?? airport.flightStatusUrl ?? airport.siteUrl}>공항 공식 운항 조회</ExternalLink>
      </Card>
    </Page>
  )
}

function Zone({ zone, gate }: { zone: GateZone; gate: string }) {
  const { detail } = useSelection()
  const walks = walkTo(zone.walk, gate)
  const terminal = detail.terminals.find(t => t.id === zone.terminalId)?.name ?? ''
  const numbers = gateRange(zone)
  return (
    <Card>
      <Heading level={2}>{`${terminal} ${numbers}번 (${FLIGHTS[zone.flights]})`}</Heading>
      {zone.concourse || zone.floor ? <Txt>{[zone.concourse, zone.floor].filter(Boolean).join(', ')}</Txt> : null}
      <View role="list" aria-label={`${terminal} 가는 방법`} style={s.gapS}>
        {zone.steps.map((step, i) => (
          <View role="listitem" key={i} style={s.row}>
            <Txt bold>{`${i + 1}.`}</Txt>
            <View style={s.flex}><Txt>{step.text}</Txt>
              <View style={s.wrap}>{step.shuttle ? <Tag bg={color.warnBg} tone={color.warn}>셔틀 이용</Tag> : null}
                {step.noReturn ? <Tag bg={color.stopBg} tone={color.stop}>되돌아올 수 없음</Tag> : null}</View></View>
          </View>
        ))}
      </View>
      {zone.officialMinutes ? <Txt>{`공항 안내 이동 시간: 약 ${zone.officialMinutes}분`}</Txt> : null}
      <StatusLine item={zone} maxDays={180} />
      {walks.map(w => <Txt bold key={w.name}>{walkText(w)}</Txt>)}
      {zone.walk && !walks.length ? <Txt>걷는 시간 확인 중</Txt> : null}
      {zone.walk && walks.length ? <WalkNote walk={zone.walk} /> : null}
    </Card>
  )
}
