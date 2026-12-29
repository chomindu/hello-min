import { View } from 'react-native'
import { SERVICE_LABELS } from '@guide/core/schema'
import { Card, ExternalLink, Heading, LinkTo, LocalText, localLang, Notice, PhoneLink, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useAirport } from '../state/selection.tsx'
import { color } from '../theme.tsx'

const GUIDES = [['입국 순서', '/use?topic=arrival'], ['출국 순서', '/use?topic=departure'], ['여행 준비', '/prep'], ['교통카드', '/cards'], ['긴급 연락처', '/prep?topic=emergency']] as const

/** 상세 자료가 없는 공항. 아는 것만 보여주고, 나머지는 공식 사이트로 보낸다. */
export function AirportBasic() {
  const here = useAirport()
  if (!here) return null
  const { airport: a, country } = here
  return (
    <Page root title={a.nameKo}>
      <View style={s.gapS}>
        <LocalText lang={localLang(country.id)}>{a.nameLocal}</LocalText>
        <Txt>{[a.code, a.city].filter(Boolean).join(', ')}</Txt>
        <Tag>{SERVICE_LABELS[a.service]}</Tag>
      </View>
      {a.operating && a.notice ? <Notice tone="warn">{a.notice}</Notice> : null}
      <Card>
        <Heading level={2}>상세 안내 준비 중</Heading>
        <Txt>이 공항의 시설 위치, 교통편, 항공사 카운터는 아직 싣지 못했습니다. 공항 공식 사이트에서 확인하세요.</Txt>
        <ExternalLink url={a.siteUrl}>공항 공식 사이트</ExternalLink>
        {a.mapUrl ? <ExternalLink url={a.mapUrl}>공항 공식 지도</ExternalLink> : null}
        {a.flightStatusUrl ? <ExternalLink url={a.flightStatusUrl}>공항 공식 운항 조회</ExternalLink> : null}
        {a.phone ? <PhoneLink phone={a.phone} name="공항 대표 전화" /> : null}
      </Card>
      <Card>
        <Heading level={2}>시내까지</Heading>
        <Txt>{a.transitSummary ?? '가는 방법 확인 중'}</Txt>
        <StatusLine item={a} maxDays={180} />
      </Card>
      <Card>
        <Heading level={2}>{`${country.name}에서 쓸 수 있는 안내`}</Heading>
        {GUIDES.map(([label, to]) => <LinkTo key={to} to={to}>{label}</LinkTo>)}
        <LinkTo to="/phrases">공항 회화</LinkTo>
      </Card>
      <LinkTo to="/pick">공항 바꾸기</LinkTo>
      <Txt size={14} tone={color.muted}>정기 여객편은 계절에 따라 바뀔 수 있습니다.</Txt>
    </Page>
  )
}
