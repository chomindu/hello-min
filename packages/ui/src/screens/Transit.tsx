import { savedLeg } from '@guide/core/trip'
import { useState } from 'react'
import { View } from 'react-native'
import type { Route, Terminal } from '@guide/core/schema'
import { routesTo, timedFrom } from '@guide/core/transit'
import type { Way } from '@guide/core/transit'
import { HowTo } from '../components/HowTo.tsx'
import { DirectionBase, DirectionLine } from '../components/DirectionLine.tsx'
import { Card, ExternalLink, Field, Fold, Heading, LinkTo, LocalText, localLang, Notice, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useGuideState, useSelection } from '../state/selection.tsx'
import { examplesFor, ExitPicker } from './Home.tsx'
import { TransportCompare } from './TransportCompare.tsx'
import { SavedPanel, useSavedTransit } from './SavedTransit.tsx'

const KINDS: Record<Route['kind'], string> = { rail: '철도', metro: '지하철·모노레일', bus: '버스', nightbus: '심야버스', taxi: '택시', ferry: '배(페리)' }
const RESERVE = { required: '예약해야 탈 수 있음', optional: '예약할 수 있음', none: '예약 없이 탐', unknown: '예약 여부 확인 중' }

/** 정류장 표가 없는 번호 버스가 이보다 많으면 접어 둔다. */
const MAX_BARE = 3
/** 한 번에 펼쳐 두는 노선 수. 자료에 적힌 순서대로 보이므로 많이 타는 노선을 앞에 적는다. */
const MAX_OPEN = 8

export function Transit() {
  const { airport, terminal } = useSelection()
  return <TerminalTransit key={airport.id + '/' + terminal.id} />
}

function TerminalTransit() {
  const plans = useSavedTransit()
  const { detail, airport, terminal } = useSelection()
  const { params } = usePlatform().useRoute()
  const leg = savedLeg(useGuideState().trip, params.leg, 'to', airport.id, terminal.id)
  const [q, setQ] = useState(params.q ?? leg?.city?.trim() ?? '')
  const ways = routesTo(detail.routes, q)
  const found = (list: Way[]) => list.map(w => <RouteCard key={w.route.id} route={w.route} way={w} />)
  return (
    <Page title="대중교통">
      <Field label="목적지나 역 이름으로 찾기" value={q} onChange={setQ} hint={`예: ${examplesFor(airport).join(', ')}`} />
      <SavedPanel plans={plans} />
      <LinkTo to="/cards">교통카드 고르기와 쓰는 법</LinkTo>
      <LinkTo to="/use?tool=departureTime">귀국할 때 숙소 출발 시각 계산</LinkTo>
      <ExitPicker />
      <DirectionBase />
      {q.trim() ? <>
        <Heading level={2}>{`${q.trim()} 가는 방법`}</Heading>
        <TransportCompare key={JSON.stringify([airport.id, terminal.id, q])} ways={ways} plans={plans} />
        {found(ways.slice(0, MAX_OPEN))}
        {ways.length > MAX_OPEN ? <Fold boxed title={`다른 노선 ${ways.length - MAX_OPEN}개 더 보기`}>{found(ways.slice(MAX_OPEN))}</Fold> : null}
        {ways.length ? null : <Notice>바로 가는 노선을 찾지 못했습니다. 큰 역 이름으로 찾거나 교통 안내소에 갈아타는 방법을 물어보세요.</Notice>}
      </> : (Object.keys(KINDS) as Route['kind'][]).map(kind => {
        const routes = detail.routes.filter(r => r.kind === kind)
        const bare = routes.filter(r => r.number && !r.stops.length)
        const folded = bare.length > MAX_BARE ? bare : []
        const open = routes.filter(r => !folded.includes(r))
        const cards = (list: Route[]) => list.map(r => <RouteCard key={r.id} route={r} />)
        return routes.length ? <View key={kind} style={s.gapM}>
          <Heading level={2}>{KINDS[kind]}</Heading>
          {cards(open.slice(0, MAX_OPEN))}
          {open.length > MAX_OPEN ? <Fold boxed title={`다른 ${KINDS[kind]} ${open.length - MAX_OPEN}개 노선`}>{cards(open.slice(MAX_OPEN))}</Fold> : null}
          {folded.length ? <Fold boxed title={`정류장 표가 없는 ${KINDS[kind]} ${folded.length}개 노선`}>{cards(folded)}</Fold> : null}
        </View> : null
      })}
      {detail.routes.length ? null : <Notice>노선 확인 중</Notice>}
      <Card>
        <Txt>빠진 노선이 있을 수 있습니다. 시간과 요금은 바뀔 수 있고, 실시간 운행 중단은 이 안내에 나오지 않습니다.</Txt>
        <ExternalLink url={airport.siteUrl}>공항 공식 교통 안내</ExternalLink>
        <LinkTo to="/dialogue?id=ticket">표 살 때 쓰는 문장</LinkTo>
      </Card>
      <HowTo topic="rail" />
      <HowTo topic="bus" />
    </Page>
  )
}

export const minutesText = (n: number | undefined) => n === undefined ? '시간 확인 중' : `약 ${n}분`

/** at은 고른 터미널이 아닌 다른 터미널의 타는 곳을 볼 때만 준다. */
export function RouteCard({ route, way, full, at }: { route: Route; way?: Way; full?: boolean; at?: Terminal }) {
  const { cards } = useContent()
  const { country, detail, terminal: chosen } = useSelection()
  const terminal = at ?? chosen
  const from = timedFrom(route)
  // 시간은 한 터미널 기준이라, 다른 터미널을 골랐으면 기준을 밝힌다
  const fromName = from && from !== terminal.id ? detail.terminals.find(t => t.id === from)?.name : undefined
  const here = route.boardings.find(b => b.terminalId === terminal.id && (b.first || b.last))
  const single = route.boardings.length === 1 ? route.boardings[0] : undefined
  const other = single?.status === 'verified' && single.terminalId !== terminal.id ? single : undefined
  const schedule = here ?? (other && (other.first || other.last) ? other : undefined)
  const basis = schedule ? detail.terminals.find(t => t.id === schedule.terminalId && t.id !== terminal.id)?.name : fromName
  const { first, last } = schedule ?? route
  const firstLast = [first && `첫차 ${first}`, last && `막차 ${last}`].filter(Boolean).join(', ')
  const cardNames = route.cards.map(id => cards.find(c => c.id === id)?.nameKo ?? id).join(', ')
  const times = [firstLast && (basis ? `${basis} 기준 ${firstLast}` : firstLast), route.interval && `간격 ${route.interval}`].filter(Boolean).join(', ')
  const fare = way?.stop?.fare ?? route.fare?.text
  const lines = [!way?.stop && fare && `요금: ${fare}`, route.ticketPlace && `표 사는 곳: ${route.ticketPlace}`, cardNames && `쓸 수 있는 카드: ${cardNames}`, RESERVE[route.reservation], times].filter(Boolean)
  return (
    <View testID={`route-${route.id}`}><Card>
      <Heading level={3}>{[route.name, route.number && `${route.number}번`].filter(Boolean).join(' ')}</Heading>
      <LocalText lang={localLang(country.id)} size={16}>{route.nameLocal}</LocalText>
      <Txt bold>{`${route.toward} 방향`}</Txt>
      {way?.stop ? <>
        <Txt bold>{`내리는 곳: ${way.stop.nameKo}`}</Txt>
        {way.services.map(id => (
          <Txt key={id}>{[route.services.length > 1 && route.services.find(x => x.id === id)?.name, fromName && way.stop?.minutes?.[id] !== undefined && `${fromName}에서`, minutesText(way.stop?.minutes?.[id])].filter(Boolean).join(' ')}</Txt>
        ))}
        <Txt>{fare ? `요금: ${fare}` : '요금 확인 중'}</Txt>
      </> : null}
      <Boardings route={route} terminal={terminal} />
      {other ? <>
        <Txt>{[other.floor, other.platform, other.description].filter(Boolean).join(', ') || '승차 위치를 현장에서 확인하세요.'}</Txt>
        <LinkTo to="/move">터미널 이동 방법</LinkTo>
      </> : null}
      {route.caution ? <Notice>{route.caution}</Notice> : null}
      {lines.map(t => <Txt key={String(t)}>{String(t)}</Txt>)}
      {full || !route.stops.length ? null : <LinkTo to={`/transit/route?id=${route.id}`} label={`${route.name} 정류장 표 보기`}>정류장 표 보기</LinkTo>}
      <ExternalLink url={route.officialUrl}>공식 노선 안내</ExternalLink>
      <StatusLine item={route} maxDays={90} />
      {full && route.fare ? <><Txt bold>요금 자료</Txt><StatusLine item={route.fare} maxDays={90} /></> : null}
    </Card></View>
  )
}

function Boardings({ route, terminal }: { route: Route; terminal: Terminal }) {
  const { detail, terminal: chosen } = useSelection()
  const here = route.boardings.filter(b => b.terminalId === terminal.id)
  if (!route.boardings.length) return <Txt>타는 위치 확인 중</Txt>
  if (!here.length) {
    const names = [...new Set(route.boardings.map(b => detail.terminals.find(t => t.id === b.terminalId)?.name))].join(', ')
    return <Notice><Txt bold>{`${names}에서 탑니다`}</Txt></Notice>
  }
  return <>{here.map(b => (
    <View key={b.id} style={s.gapS}>
      {terminal.id === chosen.id ? <DirectionLine targetId={b.id} /> : null}
      <Txt bold>{`타는 곳: ${[b.floor, b.buildingExit, b.platform, b.description].filter(Boolean).join(', ') || '확인 중'}`}</Txt>
    </View>
  ))}</>
}
