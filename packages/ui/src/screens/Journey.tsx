import { useEffect } from 'react'
import { Card, Choices, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { stages, stagePath } from '../journey.ts'
import { useAirport, useContent, useGuideState, useOptionalSelection } from '../state/selection.tsx'
import { Picker } from './Picker.tsx'

type Stage = typeof stages[number]

export function Journey({ stage }: { stage: Stage }) {
  const [id, title] = stage
  const index = stages.indexOf(stage)
  const next = stages[index + 1]
  const { saved, detail, destination, setDestination, viewCountry, setViewCountry } = useGuideState()
  const here = useAirport()
  const selection = useOptionalSelection()
  const domestic = id === 'departure' || id === 'home'
  const preparing = id === 'prepare'
  const abroad = useContent().countries.filter(c => c.id !== 'KR')
  const foreignAirport = here && here.country.id !== 'KR' ? here.country.id : null
  const country = domestic ? 'KR' : destination ?? foreignAirport
  const matches = here && here.country.id === country
  useEffect(() => {
    if (country && country !== viewCountry) setViewCountry(country)
  }, [country, viewCountry, setViewCountry])
  if (detail && saved && !saved.terminalId) return <Picker />
  const local = matches && selection
  const departing = id === 'departure' || id === 'return'
  const arriving = id === 'arrival' || id === 'home'
  return <Page title={title}>
    <Txt bold>{`여행 순서 ${index + 1} / ${stages.length}`}</Txt>
    {!preparing ? <Card>
      {matches ? <Txt bold>{[here.airport.nameKo, selection?.terminal.name].filter(Boolean).join(' · ')}</Txt>
        : here ? <Notice>{`선택한 ${here.airport.nameKo}은 이번 단계와 다른 나라에 있습니다.`}</Notice>
        : <Txt>공항을 고르면 해당 공항의 시설과 교통을 볼 수 있습니다.</Txt>}
      <LinkTo to={`/pick?stage=${id}`}>{matches ? '공항·터미널 바꾸기' : domestic ? '한국 공항 선택' : '여행지 공항 선택'}</LinkTo>
      {matches && !selection ? <LinkTo to="/airport">공항 기본 정보 보기</LinkTo> : null}
    </Card> : null}
    {!domestic && (preparing || !matches) ? <Card>
      <Txt bold>여행지를 선택하세요</Txt>
      <Choices label="여행지" value={country ?? null} options={abroad.map(c => ({ id: c.id, label: c.name }))} onChange={setDestination} />
    </Card> : null}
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
      <Heading level={2}>1. 탑승권과 맡길 짐 확인</Heading>
      <Card>
        <Txt>편명과 운항사를 전광판에서 찾으세요. 모바일 탑승권이 있어도 위탁할 짐이나 서류 확인이 남았는지 살펴보세요.</Txt>
        {local ? <LinkTo to="/airlines">체크인 카운터 찾기</LinkTo> : null}
        {country ? <LinkTo to="/use/security">기내·위탁 수하물 확인</LinkTo> : null}
      </Card>
      <Heading level={2}>2. 보안검색과 출국심사</Heading>
      <Card>
        <Txt>짐표와 여권을 챙기고 출국장 입구를 찾으세요. 출국장 입구 번호와 탑승구 번호는 다릅니다.</Txt>
        {country ? <><LinkTo to="/use?topic=departure">출국 순서</LinkTo><LinkTo to="/use?topic=declareOut">출국 신고 대상 확인</LinkTo></> : null}
      </Card>
      <Heading level={2}>3. 탑승구로 이동</Heading>
      <Card>
        <Txt>편명과 목적지로 최신 탑승구를 확인하세요. 탑승 마감과 출발 시각은 달라요. 탑승동 이동이 필요한지도 확인하세요.</Txt>
        {local ? <LinkTo to="/gates">탑승구 위치 찾기</LinkTo> : null}
        <LinkTo to="/trouble?topic=delay">항공편이 바뀌었어요</LinkTo>
      </Card>
    </> : null}
    {arriving ? <>
      <Heading level={2}>1. 입국과 환승 구분</Heading>
      <Card>
        <Txt>다음 비행기가 있으면 입국장으로 가기 전에 연결편 공항과 짐의 최종 목적지를 확인하세요.</Txt>
        {country ? <><LinkTo to="/use?topic=transfer">환승 안내</LinkTo><LinkTo to="/use?topic=arrival">입국 순서</LinkTo></> : null}
      </Card>
      <Heading level={2}>2. 짐 찾기와 세관 신고</Heading>
      <Card>
        <Txt>출발지와 편명으로 수하물 수취대를 찾으세요. 짐이 안 나오거나 파손됐다면 로비로 나가기 전에 항공사 직원에게 짐표를 보여 주세요.</Txt>
        <LinkTo to="/trouble?topic=baggage">짐이 안 나와요</LinkTo>
        {country ? <LinkTo to="/use?topic=declareIn">입국 신고 확인</LinkTo> : null}
      </Card>
      {local ? <Card>
        <LinkTo to="/arrive">도착 계획</LinkTo>
        <LinkTo to="/airport">도착 로비 시설 찾기</LinkTo>
        {id === 'home' ? <LinkTo to="/transit">귀가 교통편</LinkTo> : null}
      </Card> : null}
    </> : null}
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
    {next ? <LinkTo to={stagePath(next[0])}>{`다음 단계 · ${next[1]}`}</LinkTo> : <LinkTo to="/">홈으로 돌아가기</LinkTo>}
  </Page>
}
