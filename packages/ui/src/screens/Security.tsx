import { guideFor } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { GuideBody } from '../components/GuideBody.tsx'
import { Card, Heading, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { CarryLink } from '../components/TravelLinks.tsx'
import { useContent, useViewCountry } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { Recheck } from './Guide.tsx'

export function Security() {
  const country = useViewCountry()
  const guide = guideFor(useContent().guides, country.id, 'use', 'security')
  return (
    <Page title="보안검색">
      <Notice><Txt bold tone={color.warn}>현장 직원 안내가 우선입니다</Txt></Notice>
      <CountryPicker label="출발하는 나라" />
      <Recheck />
      <Card>
        <Txt>가방을 싸기 전에 들고 탈 수 없는 물건을 확인하세요.</Txt>
        <CarryLink from={country.id} />
      </Card>
      <Heading level={2}>검색 받는 순서</Heading>
      <Card>{guide ? <GuideBody guide={guide} /> : <>
        <Txt>자세한 순서는 확인 중입니다.</Txt>
        <Txt>여권과 탑승권을 챙기고 현장 직원의 안내에 따르세요. 검색대를 지난 뒤 가방과 소지품을 모두 챙기세요.</Txt>
      </>}</Card>
    </Page>
  )
}
