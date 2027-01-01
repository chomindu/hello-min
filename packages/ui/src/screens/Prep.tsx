import { useState } from 'react'
import { View } from 'react-native'
import { groupPrep, PREP_TOPICS, WHEN } from '@guide/core/prep'
import type { Flow } from '@guide/core/prep'
import type { PrepItem } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { Card, Check, Choices, ExternalLink, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useAirport, useContent, useViewCountry } from '../state/selection.tsx'
import { useStoredList } from '../state/stored.ts'
import { color } from '../theme.tsx'
import { Recheck, TopicFold } from './Guide.tsx'

export function Prep() {
  return (
    <Page root title="여행 준비">
      <CountryPicker label="갈 나라" />
      <Card>
        <LinkTo to="/prep/checklist">오기 전 준비 목록</LinkTo>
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
  const [flow, setFlow] = useState<Flow>('outbound')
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
      <LinkTo to="/prep/online">온라인으로 신청할 수 있는 것만 보기</LinkTo>
      {here?.airport.hasDetail && here.country.id === country.id ?
        <LinkTo to="/transit">{here.airport.nameKo + ' 교통편 저장·확인'}</LinkTo> : null}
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
      {groups.length ? <Txt size={14} tone={color.muted}>체크한 내용은 이 휴대폰에만 저장됩니다.</Txt> : <Notice>준비 목록 확인 중</Notice>}
    </Page>
  )
}
