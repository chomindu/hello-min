import { useState } from 'react'
import { View } from 'react-native'
import { groupPrep, PREP_TOPICS, WHEN } from '@guide/core/prep'
import type { Flow } from '@guide/core/prep'
import type { PrepItem } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { Card, Check, Choices, ExternalLink, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { CarryLink } from '../components/TravelLinks.tsx'
import { useAirport, useContent, useViewCountry } from '../state/selection.tsx'
import { useStoredList } from '../state/stored.ts'
import { color } from '../theme.tsx'
import { Recheck, TopicFold } from './Guide.tsx'
import { Weather } from './Weather.tsx'
import { usePlatform } from '../platform.tsx'

export function Prep() {
  const { params } = usePlatform().useRoute()
  if (params.tool === 'weather') return <Weather />
  return (
    <Page root title="여행 준비">
      <CountryPicker label="갈 나라" />
      <Card>
        <LinkTo to="/prep/checklist">오기 전 준비 목록</LinkTo>
        <LinkTo to="/prep/carry">반입금지</LinkTo>
        <LinkTo to="/prep/disease">해외 감염병</LinkTo>
        <LinkTo to="/prep?tool=weather">여행지 날씨</LinkTo>
        <LinkTo to="/prep/online">온라인으로 미리 신청하기</LinkTo>
      </Card>
      {Object.entries(PREP_TOPICS).map(([topic, title]) => <TopicFold key={topic} section="prep" topic={topic} title={title} />)}
      <Card>
        <LinkTo to="/cards">교통카드</LinkTo>
        <LinkTo to="/howto?topic=sim">유심·eSIM·로밍</LinkTo>
        <LinkTo to="/howto?topic=rental">렌터카</LinkTo>
        <LinkTo to="/howto?topic=taxrefund">세금 환급</LinkTo>
      </Card>
    </Page>
  )
}

/** 준비 목록과 온라인 신청이 함께 쓰는 체크 상태. */
export function useTrip() {
  const country = useViewCountry()
  const direction = usePlatform().useRoute().params.flow
  const [flow, setFlow] = useState<Flow>(direction === 'return' ? 'return' : 'outbound')
  const [done, setDone] = useStoredList(`airport-guide:prep:${country.id}:${flow}`)
  return { country, flow, setFlow, done, setDone }
}
export const FlowPicker = ({ flow, onChange }: { flow: Flow; onChange(f: Flow): void }) =>
  <Choices label="가는 방향" options={[{ id: 'outbound', label: '갈 때' }, { id: 'return', label: '한국으로 돌아올 때' }]} value={flow} onChange={onChange} />

export const levelText = (i: PrepItem) => i.level === 'required' ? '꼭 해야 함' : i.level === 'optional' ? '하면 편함' : `해당하는 사람만: ${i.who}`

export function Checklist() {
  const here = useAirport()
  const { country, flow, setFlow, done, setDone } = useTrip()
  const groups = groupPrep(useContent().prep, country.id, flow)
  return (
    <Page title="준비 목록">
      <CountryPicker label="갈 나라" />
      <FlowPicker flow={flow} onChange={setFlow} />
      <Recheck />
      <LinkTo to={flow === 'return' ? '/prep/online?flow=return' : '/prep/online'}>온라인 신청·공식 안내 보기</LinkTo>
      <CarryLink from={flow === 'return' ? country.id : 'KR'} />
      {here?.airport.hasDetail && here.country.id === country.id ?
        <LinkTo to="/transit">{here.airport.nameKo + ' 교통편 저장·확인'}</LinkTo> : null}
      {groups.length ? <Notice>공식 안내와 비교를 마친 항목부터 보여 드립니다. 준비할 일 전체가 아닙니다. 항공사와 공식 안내도 함께 확인하세요.</Notice> : null}
      {groups.map(g => (
        <View key={g.when} style={s.gapM}>
          <Heading level={2}>{WHEN[g.when]}</Heading>
          {g.items.map(i => (
            <Card key={i.id}>
              <Check label={i.title} checked={done.includes(i.id)} onChange={on => setDone(i.id, on)} />
              <Tag tone={i.level === 'required' ? color.stop : color.ink} bg={i.level === 'required' ? color.stopBg : color.floor}>{levelText(i)}</Tag>
              <Txt>{i.how}</Txt>
              {i.online?.available === 'notyet' ? <Txt bold>아직 신청할 수 없음</Txt> : i.link ? <ExternalLink url={i.link.url}>{i.link.label}</ExternalLink> : null}
              <StatusLine item={i} maxDays={i.online ? 90 : 180} />
            </Card>
          ))}
        </View>
      ))}
      {!groups.length ? <Card>
        <Heading level={2}>{flow === 'return' ? '귀국 전 기본 확인' : '출발 전 기본 확인'}</Heading>
        <Txt>나라별 준비 목록은 확인 중입니다. 아래는 직접 챙길 항목이며 필수 절차 전체를 뜻하지 않습니다.</Txt>
        {(flow === 'return'
          ? ['귀국 항공권·터미널 확인', '공항까지 이동 시간 확인', '반납할 물건 확인', '한국 입국·세관 신고 대상 확인']
          : ['항공권·터미널 확인', '여권·입국 요건 확인', '항공사 수하물 규정 확인', '숙소 주소와 이동 경로 저장']
        ).map(label => <Check key={label} label={label} checked={done.includes(label)} onChange={on => setDone(label, on)} />)}
        <LinkTo to="/use?tool=departureTime">공항으로 출발할 시각 계산</LinkTo>
      </Card> : null}
      <Txt size={14} tone={color.muted}>체크한 내용은 이 휴대폰에만 저장됩니다.</Txt>
    </Page>
  )
}
