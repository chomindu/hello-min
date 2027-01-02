import { TripEditor } from './Trip.tsx'
import { Journey } from './Journey.tsx'
import { findStage } from '../journey.ts'
import { DepartureTime } from './DepartureTime.tsx'
import type { ReactNode } from 'react'
import { CATEGORIES, guideFor } from '@guide/core/schema'
import type { Guide } from '@guide/core/schema'
import { USE_TOPICS } from '@guide/core/prep'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { GuideBody } from '../components/GuideBody.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Card, Fold, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { Indoor } from './Indoor.tsx'
import { Flights } from './Flights.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useViewCountry } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { AirportLink, CarryLink, EntryLinks } from '../components/TravelLinks.tsx'

const RECHECK = ['visa', 'declareIn', 'declareOut', 'customs', 'security']
export const Recheck = () => <Notice>출발 전에 공식 안내를 다시 확인하세요</Notice>

/** 주제 하나를 접어서 보여주고, 주소의 topic과 같으면 펼쳐 둔다. */
export function TopicFold({ section, topic, title, children, selectedTopic }: { selectedTopic?: string; section: Guide['section']; topic: string; title: string; children?: ReactNode }) {
  const country = useViewCountry()
  const guide = guideFor(useContent().guides, country.id, section, topic)
  const requested = usePlatform().useRoute().params.topic
  const wanted = selectedTopic ?? requested
  return (
    <Card><Fold key={`${topic}-${wanted === topic}`} title={title} open={wanted === topic}>
      {RECHECK.includes(topic) ? <Recheck /> : null}
      {guide ? <GuideBody guide={guide}>{children}</GuideBody> : <>
        <Txt>안내 확인 중</Txt>
        {section !== 'trouble' && ['visa', 'customs', 'declareIn', 'declareOut', 'arrival'].includes(topic)
          ? <EntryLinks country={country.id} topic={topic} /> : null}
        {section === 'use' && (topic === 'arrival' || topic === 'transfer')
          ? <LinkTo to={country.id === 'KR' ? '/use?stage=home' : '/use?stage=arrival'}>환승 여부 선택·수하물 안내</LinkTo> : null}
        {section === 'use' && topic === 'departure'
          ? <LinkTo to={country.id === 'KR' ? '/use?stage=departure' : '/use?stage=return'}>탑승권과 짐에 맞는 출국 순서</LinkTo> : null}
        {topic === 'currency' ? <LinkTo to="/phrases?situation=money">환전할 때 쓰는 문장</LinkTo> : null}
        {topic === 'power' ? <Txt>숙소에 콘센트 모양과 전압을 문의하고, 가져갈 충전기의 입력 전압 표시와 비교하세요.</Txt> : null}
        {topic === 'caution' || section === 'trouble' ? <AirportLink country={country.id} /> : null}
        {children}
      </>}
    </Fold></Card>
  )
}

const FakeSites = () => <Notice><Txt tone={color.warn}>비슷한 이름의 가짜 사이트가 있으니 주소를 확인하세요. 돈을 요구하면 공식 사이트가 맞는지 먼저 살펴보세요.</Txt></Notice>

const EXTRA: Record<string, ReactNode> = {
  declareIn: <><FakeSites /><LinkTo to="/prep/online">온라인으로 미리 신청하기</LinkTo></>,
  declareOut: <><FakeSites /><LinkTo to="/howto?topic=taxrefund">세금 환급 방법</LinkTo></>,
  departure: <><LinkTo to="/use?tool=departureTime">숙소 출발 시각 계산</LinkTo><LinkTo to="/airlines">체크인 카운터 찾기</LinkTo><LinkTo to="/use/security">보안검색 받는 방법</LinkTo><LinkTo to="/gates">탑승구 찾기</LinkTo></>,
  security: <><LinkTo to="/use/security">보안검색 받는 방법</LinkTo><CarryLink /></>,
  caution: <CarryLink />,
}

export function Use() {
  const { params } = usePlatform().useRoute()
  const stage = findStage(params.stage)
  if (stage) return <Journey stage={stage} />
  if (params.tool === 'indoor') return <Indoor />
  if (params.tool === 'flights') return <Flights key={params.leg} />
  if (params.tool === 'trip') return <TripEditor />
  if (params.tool === 'departureTime') return <DepartureTime />
  return (
    <Page root title="공항 이용">
      <LinkTo to="/trouble">문제가 생겼어요</LinkTo>
      <CountryPicker />
      {Object.entries(USE_TOPICS).map(([topic, title]) => <TopicFold key={topic} section="use" topic={topic} title={title}>{EXTRA[topic]}</TopicFold>)}
      <Txt>한국 안내는 한국 국적자가 출국하고 귀국하는 경우입니다. 다른 국적은 절차가 다를 수 있습니다.</Txt>
    </Page>
  )
}

export function HowToPage() {
  const topic = usePlatform().useRoute().params.topic
  const category = CATEGORIES.find(c => c.id === topic)
  const country = useViewCountry()
  if (!category) return <Page title="없는 설명입니다"><LinkTo to="/prep">여행 준비로</LinkTo></Page>
  return <Page title={category.label}><CountryPicker /><HowTo topic={category.id} countryId={country.id} open /></Page>
}
