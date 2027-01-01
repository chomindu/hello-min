import { useState } from 'react'
import type { Facility } from '@guide/core/schema'
import { localTime, openAt } from '@guide/core/time'
import { mergeUnknown } from '@guide/core/status'
import { routesTo } from '@guide/core/transit'
import { Card, Check, Choices, ExternalLink, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { preferElevator } from './TravelerNeeds.tsx'
import { useContent, useGuideState, useNow, useSelection } from '../state/selection.tsx'
import { RouteCard } from './Transit.tsx'

/** 갈아탈 때 서로 오가는 공항과, 노선 자료에서 그 공항을 찾는 이름 */
const NEARBY: Record<string, { id: string; find: string }[]> = {
  HND: [{ id: 'NRT', find: '나리타공항' }], NRT: [{ id: 'HND', find: '하네다공항' }],
  GMP: [{ id: 'ICN', find: '인천공항' }], ICN: [{ id: 'GMP', find: '김포공항' }], KIX: [{ id: 'ITM', find: '이타미' }, { id: 'UKB', find: '고베공항' }],
}

export function Move() {
  const { airport, detail, terminal } = useSelection()
  const { airports } = useContent()
  const shuttles = detail.facilities.filter(f => f.category === 'shuttle' && f.status !== 'absent')
    .sort((a, b) => Number(b.terminalId === terminal.id) - Number(a.terminalId === terminal.id))
  const guided = shuttles.filter((f): f is GuidedShuttle => f.status === 'verified' && !!f.shuttleGuide)
  const remaining = shuttles.filter(f => !guided.some(g => g.id === f.id))
  const others = (NEARBY[airport.id] ?? []).map(n => ({ airport: airports.find(a => a.id === n.id), routes: routesTo(detail.routes, n.find).map(w => w.route) }))
  return (
    <Page title="터미널·공항 이동">
      <Notice>항공사마다 터미널이 다릅니다. 움직이기 전에 항공권에 적힌 터미널을 확인하세요.</Notice>
      <LinkTo to="/trouble?issue=terminal">터미널을 잘못 왔어요</LinkTo>
      <LinkTo to="/airlines">내 항공사 터미널 찾기</LinkTo>
      {detail.terminals.length > 1 ? <>
        <Heading level={2}>다른 터미널로</Heading>
        {guided.length ? <ShuttleSteps key={airport.id + terminal.id} options={guided} /> : null}
        {mergeUnknown(remaining, f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} />)}
        {shuttles.length ? null : <Card><Txt>터미널 사이 셔틀을 아직 확인하지 못했습니다.</Txt><LinkTo to="/info">안내소에 물어보기</LinkTo></Card>}
      </> : null}
      {terminal.landmarkWalk?.status === 'verified' ? <Card>
        <Heading level={2}>{`${terminal.name} 주변 도보 안내`}</Heading>
        <Txt>{terminal.landmarkWalk.description}</Txt>
        <StatusLine item={terminal.landmarkWalk} maxDays={180} />
      </Card> : null}
      {others.map(o => o.airport ? <Card key={o.airport.id} style={{ backgroundColor: 'transparent', padding: 0 }}>
        <Heading level={2}>{`${o.airport.nameKo}으로`}</Heading>
        {o.routes.map(r => <RouteCard key={r.id} route={r} />)}
        {o.routes.length ? null : <Notice>바로 가는 노선을 아직 확인하지 못했습니다.</Notice>}
      </Card> : null)}
      <Card>
        <Heading level={2}>갈아탈 때</Heading>
        <LinkTo to="/use?topic=transfer">환승하는 순서</LinkTo>
        <LinkTo to="/trouble?topic=connection">갈아탈 비행기를 놓쳤을 때</LinkTo>
      </Card>
    </Page>
  )
}

export type GuidedShuttle = Facility & { shuttleGuide: NonNullable<Facility['shuttleGuide']> }

export function ShuttleSteps({ options }: { options: GuidedShuttle[] }) {
  const { airport, detail } = useSelection()
  const directions = options.flatMap(item => {
    const guides = Array.isArray(item.shuttleGuide) ? item.shuttleGuide : [item.shuttleGuide]
    return guides.map(guide => ({ id: item.id + '/' + guide.label, label: guide.label, item, guide }))
  })
  const [id, setId] = useState(directions[0].id)
  const preferred = preferElevator(useGuideState().answers.travelers?.needs)
  const [elevator, setElevator] = useState(preferred)
  const selected = directions.find(o => o.id === id) ?? directions[0]
  const { item, guide } = selected
  const destination = detail.terminals.find(t => t.id === guide.destinationId)
  const hours = guide.schedule ? { type: 'daily' as const, ...guide.schedule } : item.hours
  const now = localTime(useNow(), airport.timeZone)
  return <Card>
    <Heading level={3}>{guide.walk ? '출국심사 전 터미널 도보 이동' : item.name}</Heading>
    {item.airsideTransferUrl ? <>
      <Notice>일반구역에서 타는 무료 버스입니다. 보안구역에서 환승 중이라면 밖으로 나가기 전에 환승 경로를 확인하세요.</Notice>
      <ExternalLink url={item.airsideTransferUrl}>보안검색 후 환승 안내</ExternalLink>
    </> : null}
    <Choices label="이동 방향" value={selected.id} onChange={setId} options={directions} />
    {!guide.walk && hours.type === 'text' ? <Txt>{hours.text}</Txt> : null}
    {!guide.walk && hours.type === 'daily' ? <>
      <Txt bold>{`첫차 ${hours.open} · 막차 ${hours.close < hours.open ? '다음 날 ' : ''}${hours.close} (공항 현지 시각)`}</Txt>
      {guide.schedule && item.hours.type === 'text' ? <Txt>{item.hours.text}</Txt> : null}
      {openAt(hours, now) === false && now !== hours.close
        ? <Notice>이 승차장의 선택한 노선은 시간표상 운행 시간이 아닙니다. 다른 이동 방법은 아래 안내나 공항 안내소에서 확인하세요.</Notice>
        : <Txt>실제 출발 시각은 승차장 안내판에서 확인하세요.</Txt>}
    </> : null}
    {guide.rideMinutes
      ? <Txt>{`버스 탑승 약 ${guide.rideMinutes}분에 걷는 시간과 대기 시간을 더하세요.`}</Txt>
      : <Txt>이동 시간은 현장 안내판이나 안내소에서 확인하세요.</Txt>}
    {preferred ? <Notice>{guide.steps.some(s => s.elevator)
      ? '엘리베이터가 확인된 단계만 대체할 수 있습니다. 나머지 구간은 직원에게 확인하세요.'
      : '이 경로의 엘리베이터 이용 여부는 확인되지 않았습니다. 이동 전에 직원에게 문의하세요.'}</Notice> : null}
    {guide.steps.some(s => s.elevator) ? <Check label="엘리베이터 경로 보기" checked={elevator} onChange={setElevator} /> : null}
    {guide.steps.map((step, i) => <Txt key={i}>{`${i + 1}. ${elevator && step.elevator ? step.elevator : step.text}`}</Txt>)}
    {guide.alternative ? <Notice>{guide.alternative}</Notice> : null}
    <LinkTo to={`/info?terminal=${item.terminalId}`}>출발 터미널 공항 안내소 찾기</LinkTo>
    {destination ? <>
      <LinkTo to={`/facilities?terminal=${destination.id}`}>{`도착 후 ${destination.name} 시설 보기`}</LinkTo>
      <LinkTo to={`/info?terminal=${destination.id}`}>{`도착 후 ${destination.name} 안내소 찾기`}</LinkTo>
    </> : null}
    {guide.timetableUrl ? <ExternalLink url={guide.timetableUrl}>공식 셔틀 시간표</ExternalLink> : null}
    <ExternalLink url={guide.accessUrl}>공항 공식 이동 안내</ExternalLink>
    <StatusLine item={item} maxDays={90} />
  </Card>
}
