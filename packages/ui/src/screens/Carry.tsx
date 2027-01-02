import { useState } from 'react'
import { View } from 'react-native'
import { CARRY_GROUPS, groupCarry, searchCarry } from '@guide/core/prep'
import { guideFor } from '@guide/core/schema'
import type { Country } from '@guide/core/schema'
import { Card, Choices, ExternalLink, Field, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { AirportLink } from '../components/TravelLinks.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { Recheck } from './Guide.tsx'

const ALLOW = { yes: ['가능', color.open, '#E3F2E8'], limited: ['조건부', color.warn, color.warnBg], no: ['불가', color.stop, color.stopBg] } as const

/** 물건별 기내·위탁 기준은 이 화면에만 둔다. 다른 메뉴는 CarryLink로 보낸다. */
export function Carry() {
  const { params } = usePlatform().useRoute()
  const { countries, guides, carry } = useContent()
  // 떠나는 나라의 기준이 적용된다. 여행지를 뜻하는 ‘볼 나라’와 달라서 따로 고른다.
  const [from, setFrom] = useState<Country['id']>(countries.find(c => c.id === params.from)?.id ?? 'KR')
  const [q, setQ] = useState(params.q ?? '')
  const country = countries.find(c => c.id === from)
  const available = carry.some(item => item.countryId === from)
  const groups = groupCarry(searchCarry(carry, from, q))
  const official = guideFor(guides, from, 'use', 'security')?.links[0]
  return (
    <Page title="반입금지">
      <Notice><Txt bold tone={color.warn}>현장 직원 안내가 우선입니다</Txt></Notice>
      <Txt bold>어느 나라에서 비행기를 타나요?</Txt>
      <Choices<Country['id']> label="어느 나라에서 비행기를 타나요?" options={countries.map(c => ({ id: c.id, label: c.name }))} value={from} onChange={setFrom} />
      <Recheck />
      {available ? <>
        <Field label="물건 이름으로 찾기" value={q} onChange={setQ} hint="예: 보조배터리, 액체, 약" />
        <Txt>목록에 없는 물건은 가져가도 된다는 뜻이 아닙니다. 항공사에 확인하세요.</Txt>
      </> : <Card>
        <Txt bold>{(country?.name ?? '') + ' 출발편의 물품별 반입 기준을 확인 중입니다.'}</Txt>
        <Txt>물건 이름과 용량, 수량을 준비해 운항 항공사에 기내 휴대와 위탁 가능 여부를 각각 문의하세요.</Txt>
        <AirportLink country={from} />
      </Card>}
      {groups.map(g => (
        <View key={g.group} style={s.gapM}>
          <Heading level={2}>{CARRY_GROUPS[g.group]}</Heading>
          {g.items.map(c => (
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
        </View>
      ))}
      {!available || groups.length ? null : <View testID="unknown-item"><Card>
        <Txt bold>확인되지 않은 물건</Txt><Txt>항공사나 공항 공식 안내에서 확인하세요.</Txt>
        {official ? <ExternalLink url={official.url}>{`공식 안내: ${official.label}`}</ExternalLink> : null}
      </Card></View>}
      <LinkTo to="/use/security">보안검색 받는 방법</LinkTo>
    </Page>
  )
}
