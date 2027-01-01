import { useEffect } from 'react'
import { Card, Choices, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { stages, stagePath, type JourneyAnswers } from '../journey.ts'
import { useAirport, useContent, useGuideState, useOptionalSelection } from '../state/selection.tsx'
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
  const steps = {
    terminal: local ? local.terminal.id : undefined,
    countryKnown: Boolean(country),
    answers: current,
    update: (change: JourneyAnswers) => updateAnswers(key, change),
  }
  const pause = arriving && (current.purpose === 'transfer' || current.purpose === 'unsure' || current.claim === 'problem')
  return <Page title={title}>
    <Txt bold>{`여행 순서 ${index + 1} / ${stages.length}`}</Txt>
    {leg ? <Card>
      <Txt bold>{leg === trip?.outbound ? '가는 편' : '오는 편'}</Txt>
      {leg.date ? <Txt>{`출발일 ${leg.date}`}</Txt> : null}
      {leg.airline ? <Txt>{leg.airline}</Txt> : null}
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
        <LinkTo to="/use?tool=departureTime">숙소 출발 시각 계산</LinkTo>
        {country ? <LinkTo to="/howto?topic=taxrefund">짐을 맡기기 전 세금 환급 확인</LinkTo> : null}
      </Card> : null}
      <DepartureSteps {...steps} airline={leg?.airline} />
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
