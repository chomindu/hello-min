import { deadlines, display, type Leg } from '@guide/core/trip'
import { useEffect } from 'react'
import { Card, Choices, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { stages, stagePath, type JourneyAnswers } from '../journey.ts'
import { useAirport, useContent, useGuideState, useNow, useOptionalSelection } from '../state/selection.tsx'
import { usePlatform } from '../platform.tsx'
import { ArrivalSteps, DepartureSteps } from './AirportSteps.tsx'
import { Picker } from './Picker.tsx'
import { TravelerNeeds } from './TravelerNeeds.tsx'

type Stage = typeof stages[number]

export function Journey({ stage }: { stage: Stage }) {
  const [id, title] = stage
  const index = stages.indexOf(stage)
  const next = stages[index + 1]
  const manual = usePlatform().useRoute().params.manual === '1'
  const { answers, updateAnswers, saved, detail, trip, choose, destination, setDestination, viewCountry, setViewCountry } = useGuideState()
  const here = useAirport()
  const selection = useOptionalSelection()
  const domestic = id === 'departure' || id === 'home'
  const preparing = id === 'prepare'
  const { countries, airports } = useContent()
  const abroad = countries.filter(c => c.id !== 'KR')
  const leg = id === 'home' || id === 'return' ? trip?.inbound : trip?.outbound
  const point = id === 'departure' || id === 'return' ? leg?.from : leg?.to
  const planned = manual ? undefined : airports.find(a => a.id === point?.airport)
  const terminal = point?.terminal
  const active = planned && !preparing
  const missingAirport = trip && !manual && !preparing && !planned
  const segment = id === 'return' ? '귀국편 출발' : id === 'departure' ? '한국 출발' : id === 'home' ? '한국 도착' : '여행지 도착'
  const unavailable = active && saved?.airportId === planned.id && !detail?.terminals.some(t => t.id === terminal)
  const switching = active && terminal && !unavailable && (saved?.airportId !== planned.id || saved?.terminalId !== terminal)
  useEffect(() => {
    if (switching) choose(planned.id, terminal)
  }, [switching, choose, planned, terminal])
  const foreignAirport = here && here.country.id !== 'KR' ? here.country.id : null
  const country = domestic ? 'KR' : planned?.countryId ?? destination ?? (missingAirport ? null : foreignAirport)
  const matches = !missingAirport && here && here.country.id === country
  useEffect(() => {
    if (country && country !== viewCountry) setViewCountry(country)
  }, [country, viewCountry, setViewCountry])
  if (switching) return <Txt role="status">여행에 저장한 공항으로 이동합니다.</Txt>
  const needsTerminal = active && (!terminal || unavailable)
  if (!needsTerminal && detail && saved && !saved.terminalId) return <Picker />
  const local = !needsTerminal && matches && selection
  const departing = id === 'departure' || id === 'return'
  const arriving = id === 'arrival' || id === 'home'
  const key = [id, country, local ? local.airport.id : '', local ? local.terminal.id : ''].join('/')
  const current = answers[key] ?? {}
  const situation = recommendedSituation(id, current)
  const steps = {
    terminal: local ? local.terminal.id : undefined,
    countryKnown: Boolean(country),
    answers: current,
    update: (change: JourneyAnswers) => updateAnswers(key, change),
  }
  const legKey = id === 'return' || id === 'home' ? 'inbound' : 'outbound'
  const bound = Boolean(!manual && local && planned?.id === local.airport.id && local.terminal.id === terminal)
  const city = bound && leg?.city?.trim()
  const pause = arriving && (current.purpose === 'transfer' || current.purpose === 'unsure' || current.claim === 'problem')
  return <Page title={title}>
    <Txt bold>{`여행 순서 ${index + 1} / ${stages.length}`}</Txt>
    {leg ? <Card>
      <Txt bold>{leg === trip?.outbound ? '가는 편' : '오는 편'}</Txt>
      {leg.date ? <Txt>{`출발일 ${leg.date}`}</Txt> : null}
      {leg.airline ? <Txt>{leg.airline}</Txt> : null}
      {!manual && (leg.flightNo || leg.time || leg.arrivalTime) ? <>
        <Txt bold>{[leg.flightNo, leg.time && '출발 예정 ' + leg.time, leg.arrivalTime && '도착 예정 ' + leg.arrivalDate + ' ' + leg.arrivalTime].filter(Boolean).join(' · ')}</Txt>
        <Txt size={14}>항공권에 적힌 각 공항의 현지 시각입니다. 실제 운항은 전광판에서 확인하세요.</Txt>
      </> : null}
      {preparing && planned ? <Txt>{`여행지 · ${planned.nameKo}`}</Txt> : null}
      <LinkTo to="/use?tool=trip">여행 수정</LinkTo>
    </Card> : null}
    {missingAirport || needsTerminal ? <Card>
      <Txt bold>{planned ? `${planned.nameKo} · 터미널 미정` : `${segment} 공항 미정`}</Txt>
      <Txt>항공권에서 공항과 터미널을 확인한 뒤 여행을 수정하거나 지금 이용할 공항을 선택하세요.</Txt>
      <LinkTo to={`/pick?stage=${id}`}>이번 단계에서만 공항 선택</LinkTo>
    </Card> : !preparing ? <Card>
      {matches ? <Txt bold>{[here.airport.nameKo, selection?.terminal.name].filter(Boolean).join(' · ')}</Txt>
        : here ? <Notice>{`선택한 ${here.airport.nameKo}은 이번 단계와 다른 나라에 있습니다.`}</Notice>
        : <Txt>공항을 고르면 해당 공항의 시설과 교통을 볼 수 있습니다.</Txt>}
      <LinkTo to={`/pick?stage=${id}`}>{matches ? '공항·터미널 바꾸기' : domestic ? '한국 공항 선택' : '여행지 공항 선택'}</LinkTo>
      {matches && !selection ? <LinkTo to="/airport">공항 기본 정보 보기</LinkTo> : null}
    </Card> : null}
    {!planned && !domestic && (preparing || !matches) ? <Card>
      <Txt bold>여행지를 선택하세요</Txt>
      <Choices label="여행지" value={country ?? null} options={abroad.map(c => ({ id: c.id, label: c.name }))} onChange={setDestination} />
    </Card> : null}
    {bound && departing && leg && local ? <FlightActions leg={leg} legKey={legKey} zone={local.airport.timeZone} answers={current} /> : null}
    {city && (id === 'city' || (id === 'home' && current.purpose === 'enter' && !pause && ['done', 'reported', 'none'].includes(current.claim ?? ''))) ?
      <Card><LinkTo to={`/transit?leg=${legKey}`}>{`${city} 교통편 찾기`}</LinkTo></Card> : null}
    {matches || !here ? <LinkTo to={`/phrases?situation=${situation}`}>{`${title} 추천 회화`}</LinkTo> : null}
    <TravelerNeeds key={key} stage={id} answers={current} update={steps.update}
      local={!preparing && local ? local : null} />
    {preparing ? <>
      <Heading level={2}>항공권부터 확인하세요</Heading>
      <Card>
        <Txt>가는 편과 오는 편의 공항 코드, 현지 날짜, 운항 항공사를 각각 확인하세요. 같은 도시라도 출발 공항이 다를 수 있습니다.</Txt>
        <LinkTo to="/use?tool=departureTime">공항으로 출발할 시각 계산</LinkTo>
      </Card>
      {country ? <Card>
        <LinkTo to="/prep?topic=visa">여권·비자 확인</LinkTo>
        <LinkTo to="/prep/online">온라인 신청과 신고</LinkTo>
        <LinkTo to="/prep/checklist">여행 준비 목록</LinkTo>
      </Card> : null}
    </> : null}
    {departing ? <>
      {id === 'return' ? <Card>
        <Txt bold>귀국 항공권의 출발 공항을 다시 확인하세요.</Txt>
        <LinkTo to={bound ? "/use?tool=departureTime&leg=inbound" : "/use?tool=departureTime"}>숙소 출발 시각 계산</LinkTo>
        {country ? <LinkTo to="/howto?topic=taxrefund">짐을 맡기기 전 세금 환급 확인</LinkTo> : null}
      </Card> : null}
      <DepartureSteps {...steps} country={country} airline={manual ? undefined : leg?.airline} />
    </> : null}
    {arriving ? <ArrivalSteps {...steps} home={id === 'home'} /> : null}
    {id === 'city' ? <Card>
      <Txt>목적지와 가까운 역을 찾고, 승차권 교환과 정류장까지 걸리는 시간을 고려하세요. 첫차와 막차 사이에도 배차 간격이 길 수 있어요.</Txt>
      {local ? <>
        <LinkTo to="/transit">교통편과 정류장 찾기</LinkTo>
        <LinkTo to="/facility?category=ticket">표 사는 곳</LinkTo>
        <LinkTo to="/move">터미널·공항 이동</LinkTo>
        <LinkTo to="/facility?category=rental">렌터카 찾기</LinkTo>
      </> : null}
      <LinkTo to="/trouble?topic=lasttrain">막차가 끊겼어요</LinkTo>
    </Card> : null}
    <LinkTo to="/trouble">도움이 필요해요</LinkTo>
    {pause ? null : next ? <LinkTo to={stagePath(next[0])}>{`다음 단계 · ${next[1]}`}</LinkTo> : <LinkTo to="/">홈으로 돌아가기</LinkTo>}
  </Page>
}

function recommendedSituation(stage: Stage[0], answers: JourneyAnswers) {
  if (stage === 'prepare') return 'basic'
  if (stage === 'city') return 'transit'
  if (stage === 'departure' || stage === 'return') return answers.pass === 'ready' ? 'boarding' : 'airline'
  if (answers.purpose === 'transfer' || answers.purpose === 'unsure') return 'basic'
  return answers.claim === 'problem' || answers.claim === 'waiting' ? 'baggage' : 'immigration'
}

function FlightActions({ leg, legKey, zone, answers }: {
  leg: Leg; legKey: string; zone: string; answers: JourneyAnswers
}) {
  const now = useNow()
  const online = usePlatform().useOnline()
  const times = deadlines(leg, now, zone)
  const checkin = answers.pass !== 'ready'
  return <Card>
    <Txt bold>지금 확인할 일</Txt>
    {!online ? <Notice>오프라인에서는 저장한 일정만 볼 수 있습니다. 변경 사항은 현장 전광판에서 확인하세요.</Notice> : null}
    {times && times.checkin !== null ? <Txt>{`체크인 마감 · ${display(times.checkin)}`}</Txt> : null}
    {times && times.gate !== null ? <Txt>{`탑승구 도착 목표 · ${display(times.gate)}`}</Txt> : null}
    {times && times.current >= times.flight ? <Notice>저장한 출발 시각이 됐거나 지났습니다. 운항사에 현재 상태를 확인하세요.</Notice>
      : times && checkin && times.checkin !== null && times.current >= times.checkin ?
        <Notice>저장한 체크인 마감 시각이 지났거나 지금입니다. 운항사 직원에게 바로 문의하세요.</Notice>
      : times && times.gate !== null && times.current >= times.gate ?
        <Notice>탑승구 도착 목표 시각이 됐거나 지났습니다. 직원에게 탑승 가능 여부를 확인하세요.</Notice> : null}
    {checkin ? <Txt>운항사 카운터와 탑승권을 확인하세요. 짐 위탁 마감은 별도로 확인하세요.</Txt>
      : answers.drop === 'yes' ? <Txt>위탁 전 환급·반납 여부를 확인한 뒤 짐을 맡기세요.</Txt>
      : answers.gate === 'changed' ? <LinkTo to="/trouble?issue=gate">변경된 탑승구 확인</LinkTo>
      : <Txt>전광판에서 편명과 탑승구를 확인하세요.</Txt>}
    {legKey === 'outbound' && leg.time ? <LinkTo to="/use?tool=departureTime&leg=outbound">저장한 시각으로 공항 출발 계획</LinkTo> : null}
    {leg.time ? <LinkTo to={`/gates?leg=${legKey}`}>저장한 시각으로 탑승구 이동 계획</LinkTo> : null}
  </Card>
}
