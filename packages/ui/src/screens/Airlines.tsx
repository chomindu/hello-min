import { useState } from 'react'
import { View } from 'react-native'
import type { Airline, Counter, Walk } from '@guide/core/schema'
import { searchDetail } from '@guide/core/search'
import { mergeUnknown } from '@guide/core/status'
import { walkGroups, walkTo } from '@guide/core/walk'
import { AirlineLabel } from '../components/AirlineLabel.tsx'
import { DepartureBoard } from '../components/DepartureBoard.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Card, ExternalLink, Field, Fold, Heading, LinkTo, Notice, PhoneLink, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { walkDate, WalkNote, walkText } from '../components/WalkNote.tsx'
import { usePlatform } from '../platform.tsx'
import { useSelection } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { ExitPicker } from './Home.tsx'

export function Airlines() {
  const { airport, detail, terminal } = useSelection()
  const [q, setQ] = useState(usePlatform().useRoute().params.q ?? '')
  const found = searchDetail(detail, q, { limit: Infinity }).filter(h => h.type === 'airline').map(h => detail.airlines.find(a => a.id === h.id)!)
  const places = detail.facilities.filter(f => f.terminalId === terminal.id && f.category === 'airline')
  const buyable = detail.airlines.filter(a => a.terminalIds.includes(terminal.id) && (a.purchase.method === 'airport' || a.purchase.method === 'agent'))
  return (
    <Page title="항공권 구매·체크인">
      <Notice><Txt tone={color.warn}>카운터는 바뀔 수 있습니다. 출발 당일 공항 안내 화면을 확인하세요.</Txt>
        <Txt tone={color.warn}>공동운항편은 항공권에 적힌 실제 운항 항공사의 카운터로 가세요.</Txt></Notice>
      <Field label="항공사 검색" value={q} onChange={setQ} hint="항공사 이름, 코드, 편명 (예: KE)" />
      <DepartureBoard />
      <LinkTo to="/trouble?issue=checkin">체크인 마감이 임박했어요</LinkTo>
      <Fold boxed title="체크인 후 보안검색대까지">
        <Txt>{`선택한 곳은 ${terminal.name}입니다. 탑승권과 터미널이 맞는지 확인하고, 위탁할 짐을 모두 맡긴 뒤 이용할 수 있는 보안검색대 표지를 따라가세요.`}</Txt>
        {terminal.departureAccess?.status === 'verified' ? <>
          <Txt bold>{terminal.departureAccess.description}</Txt>
          <ExternalLink url={terminal.departureAccess.sourceUrl!}>공식 출발 안내 확인</ExternalLink>
        </> : null}
        <Txt>계단을 피하려면 카운터에서 엘리베이터 위치와 이동 지원을 문의하세요. 큰 짐은 별도 위탁 장소와 접수 완료 여부를 확인하세요.</Txt>
        {airport.mapUrl ? <ExternalLink url={airport.mapUrl}>공항 공식 지도</ExternalLink> : null}
        <LinkTo to={`/info?terminal=${terminal.id}`}>출발 터미널 안내소 찾기</LinkTo>
      </Fold>
      {terminal.counterWalk?.status === 'verified' ? <LinkTo to="/gates">탑승구와 체크인 구역으로 이동 시간 확인</LinkTo> : <LinkTo to="/gates">탑승구 위치와 출발 시각 계산</LinkTo>}
      <ExitPicker />
      {q.trim() && !found.length ? <Txt>찾는 항공사가 없습니다. 항공권에 적힌 두 글자 코드로 찾아보세요.</Txt> : null}
      {found.map(a => <AirlineResult key={a.id} airline={a} />)}
      {mergeUnknown(places, f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />)}
      <View testID="buyable" style={s.gapM}>
        <Heading level={2}>{`${terminal.name}에서 항공권을 살 수 있는 항공사`}</Heading>
        {buyable.map(a => <Card key={a.id}><AirlineLabel airline={a} terminals={detail.terminals} /><LinkTo to={`/airlines?q=${a.code}`} label={`${a.nameKo} 구매 위치 보기`}>구매 위치 보기</LinkTo></Card>)}
        {buyable.length ? null : <Txt>공식 안내로 판매를 확인한 항공사가 아직 없습니다. 항공사를 검색해 공식 사이트에서 확인하세요.</Txt>}
      </View>
      {terminal.counterWalk ? <CounterWalk walk={terminal.counterWalk} /> : null}
      <HowTo topic="airline" />
    </Page>
  )
}

function CounterWalk({ walk }: { walk: Walk }) {
  return (
    <>{walk.from.map(f => {
      const title = `${f.name}에서 체크인 카운터까지`
      return (
        <Card key={f.name}>
          <Heading level={2}>{title}</Heading>
          <View role="list" aria-label={title} style={s.gapS}>
            {walkGroups(f.minutes).map(g => (
              <View role="listitem" key={g.minutes} style={[s.row, { justifyContent: 'space-between' }]}><Txt bold>{`${g.places.join(', ')} 구역`}</Txt><Txt>{`약 ${g.minutes}분`}</Txt></View>
            ))}
          </View>
          <WalkNote walk={walk} />
        </Card>
      )
    })}</>
  )
}

function AirlineResult({ airline }: { airline: Airline }) {
  const { detail, terminal } = useSelection()
  const counters = detail.counters.filter(c => c.airlineId === airline.id)
  const buy = counters.filter(c => c.use !== 'checkin')
  const checkin = counters.filter(c => c.use === 'checkin')
  const shared = buy.some(c => c.use === 'both')
  const elsewhere = airline.terminalIds.length > 0 && !airline.terminalIds.includes(terminal.id)
  const names = airline.terminalIds.map(id => detail.terminals.find(t => t.id === id)?.name).join(', ')
  const { method, agentName } = airline.purchase
  return (
    <View testID="airline-result" style={s.gapM}>
      {airline.terminalIds.length ? null : <Notice role="status">터미널을 아직 확인하지 못했습니다. 항공권에 적힌 터미널을 먼저 확인하세요.</Notice>}
      {elsewhere ? <Notice role="status">{`이 항공사는 ${names}을 씁니다. 지금 고른 ${terminal.name}과 다릅니다.`}</Notice> : null}
      <Card>
        <AirlineLabel airline={airline} terminals={detail.terminals} />
        {method === 'unknown' && airline.purchase.status !== 'unverified' ? <StatusLine item={airline.purchase} maxDays={90} /> : null}
      </Card>
      <Heading level={2}>항공권 구매·변경</Heading>
      <Card>
        <Tag tone={method === 'airport' || method === 'agent' ? color.open : color.warn} bg={color.floor}>
          {{ airport: '공항에서 구매 가능', agent: '대행사 카운터에서 구매', none: '공항에서 판매하지 않음', unknown: '구매 방법 확인 중' }[method]}</Tag>
        {agentName ? <Txt>{`대행사: ${agentName}`}</Txt> : null}
        <ExternalLink url={airline.siteUrl}>항공사 공식 사이트</ExternalLink>
        {airline.phone ? <PhoneLink phone={airline.phone} name="전화" /> : null}
        {method === 'unknown' ? null : <StatusLine item={airline.purchase} maxDays={90} />}
      </Card>
      {method === 'airport' || method === 'agent' ? mergeUnknown(buy, c => c.use).map(c => <CounterCard key={c.id} counter={c} />) : null}
      <Heading level={2}>체크인·수하물</Heading>
      {shared ? <Card><Txt>항공권 구매 카운터와 같은 곳입니다.</Txt></Card> : null}
      {mergeUnknown(shared && method !== 'airport' && method !== 'agent' ? [...buy, ...checkin] : checkin, c => c.use).map(c => <CounterCard key={c.id} counter={c} />)}
      {counters.length ? null : <Card><Txt>카운터 위치 확인 중</Txt></Card>}
    </View>
  )
}

function CounterCard({ counter }: { counter: Counter }) {
  const walk = useSelection().detail.terminals.find(t => t.id === counter.terminalId)?.counterWalk
  const walks = walk && counter.zone ? walkTo(walk, counter.zone).map(w => `${walkText(w)} (${walkDate(walk)})`) : []
  const where = [counter.zone && `${counter.zone} 구역`, counter.description].filter(Boolean).join(' ')
  const extra = [counter.deadline && `구매 마감: ${counter.deadline}`, counter.fee && `현장 수수료: ${counter.fee}`, counter.payment && `결제: ${counter.payment}`].filter(Boolean)
  return (
    <PlaceCard item={{ ...counter, description: where }} name={counter.use === 'checkin' ? '체크인 카운터' : '구매 카운터'} maxDays={90} targetId={counter.id}>
      {[...walks, ...extra].map(t => <Txt key={String(t)}>{String(t)}</Txt>)}
    </PlaceCard>
  )
}
