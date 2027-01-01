import { useState } from 'react'
import { View } from 'react-native'
import { findGates, gateRange, parseGate } from '@guide/core/gates'
import type { GateZone } from '@guide/core/schema'
import { walkTo } from '@guide/core/walk'
import { Card, ExternalLink, Field, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { BoardingPlan } from './BoardingPlan.tsx'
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
  const searchable = detail.gates.length > 0
  const zones = findGates(detail.gates, q)
  const gate = String(parseGate(q)?.number ?? '')
  return (
    <Page title="탑승구 찾기">
      <Notice>탑승구는 바뀔 수 있으니 공항 안내 화면을 확인하세요</Notice>
      <LinkTo to="/trouble?issue=gate">탑승구가 바뀌었어요</LinkTo>
      {searchable ? <Field label="탑승구 번호" value={q} onChange={setQ} hint={detail.gates.some(g => g.prefix) ? '앞 문자도 입력하세요 (예: R1)' : '탑승권에 적힌 번호 (예: 12)'} /> : null}
      {zones.map(z => <Zone key={z.id + "/" + gate} zone={z} gate={gate} />)}
      {!searchable || (q.trim() && !zones.length) ? <Card>
        <Txt bold>{searchable ? '확인되지 않은 탑승구입니다' : airport.nameKo + ' 탑승구 위치를 확인 중입니다.'}</Txt>
        <Txt>{searchable ? '번호를 다시 확인하거나 공항의 운항 안내를 보세요.' : '전광판에서 편명으로 탑승구를 확인하고, 가까운 직원에게 탑승권을 보여 주고 길을 물어보세요.'}</Txt>
        {airport.mapUrl ? <ExternalLink url={airport.mapUrl}>공항 공식 지도</ExternalLink> : null}
        <LinkTo to="/info">현재 터미널 안내소 찾기</LinkTo>
        {!searchable ? <LinkTo to="/phrases?situation=boarding&focus=boarding.gate">탑승구 위치 묻는 문장</LinkTo> : null}
      </Card> : null}
      <BoardingPlan key={airport.id + '/' + q} gate={gate} zone={zones.length === 1 ? zones[0] : undefined} />
      <Card>
        <Heading level={2}>탑승구 번호를 모를 때</Heading>
        <Txt>항공편 이름(예: KE123)으로 공항의 운항 안내에서 찾습니다. 인터넷이 필요합니다.</Txt>
        <ExternalLink url={departureBoardUrl(airport) ?? airport.flightStatusUrl ?? airport.siteUrl}>공항 공식 운항 조회</ExternalLink>
      </Card>
    </Page>
  )
}

export function Zone({ zone, gate, secured }: { zone: GateZone; gate: string; secured?: boolean }) {
  const { detail } = useSelection()
  const walks = walkTo(zone.walk, gate)
  const departure = detail.terminals.find(t => t.id === (zone.departureTerminalId ?? zone.terminalId))
  const rail = departure?.counterWalk
  const [counter, setCounter] = useState('')
  const code = counter.normalize('NFKC').trim().toUpperCase()
  const toCounter = rail?.status === 'verified' ? walkTo(rail, code) : []
  const subtotal = zone.walk?.status === 'verified' && walks.length === 1 && toCounter.length === 1
    ? walks[0].minutes + toCounter[0].minutes : null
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
      {!secured && departure && rail?.status === 'verified' ? <>
        <Heading level={3}>{`${departure.name} 공항철도역에서 출발한다면`}</Heading>
        <Field label="체크인 카운터 구역" value={counter} onChange={setCounter} hint="당일 안내판의 구역 문자 (예: A)" />
        {code && !toCounter.length ? <Txt>이 구역의 도보 시간은 확인되지 않았습니다.</Txt> : null}
        {toCounter.map(w => <Txt key={w.name}>{`${w.name} 개찰구에서 ${code} 구역까지 약 ${w.minutes}분`}</Txt>)}
        {toCounter.length ? <WalkNote walk={rail} /> : null}
        {subtotal !== null ? <Notice>{`측정된 두 구간 합계 약 ${subtotal}분입니다. 카운터에서 출국장까지 이동하는 시간과 체크인·보안검색 대기 시간은 별도로 잡으세요. 심사와 셔틀 대기에도 여유가 필요합니다.`}</Notice> : null}
        <LinkTo to={`/info?terminal=${departure.id}`}>출발 터미널 안내소 찾기</LinkTo>
      </> : null}
    </Card>
  )
}
