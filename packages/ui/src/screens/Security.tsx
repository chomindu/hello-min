import { useState } from 'react'
import { guideFor } from '@guide/core/schema'
import { searchCarry } from '@guide/core/prep'
import { View } from 'react-native'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { GuideBody } from '../components/GuideBody.tsx'
import { Card, ExternalLink, Field, Heading, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useContent, useViewCountry } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { Recheck } from './Guide.tsx'

const ALLOW = { yes: ['가능', color.open, '#E3F2E8'], limited: ['조건부', color.warn, color.warnBg], no: ['불가', color.stop, color.stopBg] } as const

export function Security() {
  const country = useViewCountry()
  const { guides, carry } = useContent()
  const [q, setQ] = useState('')
  const guide = guideFor(guides, country.id, 'use', 'security')
  const found = searchCarry(carry, country.id, q)
  const official = guide?.links[0]
  return (
    <Page title="보안검색">
      <Notice><Txt bold tone={color.warn}>현장 직원 안내가 우선입니다</Txt></Notice>
      <CountryPicker label="출발하는 나라" />
      <Heading level={2}>물건별 반입 여부</Heading>
      <Recheck />
      <Field label="물건 이름으로 찾기" value={q} onChange={setQ} hint="예: 보조배터리, 액체, 약" />
      {found.map(c => (
        <Card key={c.id}>
          <Heading level={3}>{c.name}</Heading>
          <View style={s.wrap}>
            <Tag tone={ALLOW[c.cabin][1]} bg={ALLOW[c.cabin][2]}>{`기내: ${ALLOW[c.cabin][0]}`}</Tag>
            <Tag tone={ALLOW[c.checkedBag][1]} bg={ALLOW[c.checkedBag][2]}>{`위탁: ${ALLOW[c.checkedBag][0]}`}</Tag>
          </View>
          <Txt>{c.rule}</Txt>
          <StatusLine item={c} maxDays={90} />
        </Card>
      ))}
      {found.length ? null : <View testID="unknown-item"><Card>
        <Txt bold>확인되지 않은 물건</Txt><Txt>항공사나 공항 공식 안내에서 확인하세요.</Txt>
        {official ? <ExternalLink url={official.url}>{`공식 안내: ${official.label}`}</ExternalLink> : null}
      </Card></View>}
      <Heading level={2}>검색 받는 순서</Heading>
      <Card>{guide ? <GuideBody guide={guide} /> : <Txt>안내 확인 중</Txt>}</Card>
    </Page>
  )
}
