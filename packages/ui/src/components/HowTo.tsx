import { CATEGORIES, guideFor } from '@guide/core/schema'
import type { CategoryId, Country } from '@guide/core/schema'
import { useAirport, useContent } from '../state/selection.tsx'
import { Card, Fold, LinkTo, Txt } from './kit.tsx'
import { GuideBody } from './GuideBody.tsx'
import { AirportLink } from './TravelLinks.tsx'

export function HowTo({ topic, open, countryId }: { topic: CategoryId; open?: boolean; countryId?: Country['id'] }) {
  const content = useContent()
  const here = useAirport()?.country.id
  const country = countryId ?? here ?? 'JP'
  const guide = guideFor(content.guides, country, 'howto', topic)
  const label = CATEGORIES.find(c => c.id === topic)?.label ?? topic
  if (!guide && !open) return null
  return <Card><Fold title={`${label} 이용 방법`} open={open}>{guide ? <GuideBody guide={guide} /> : <>
    <Txt>이용 방법 확인 중</Txt>
    <AirportLink country={country} />
    {topic === 'sim' || topic === 'rental' ? <LinkTo to={`/dialogue?id=${topic}`}>직원과 대화하기</LinkTo> : null}
    {topic === 'taxrefund' ? <LinkTo to="/phrases?situation=boarding&focus=boarding.taxrefund">세금 환급 위치 묻기</LinkTo> : null}
  </>}</Fold></Card>
}
