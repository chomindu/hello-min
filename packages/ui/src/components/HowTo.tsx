import { CATEGORIES, guideFor } from '@guide/core/schema'
import type { CategoryId, Country } from '@guide/core/schema'
import { useContent, useOptionalSelection } from '../state/selection.tsx'
import { Card, Fold, Txt } from './kit.tsx'
import { GuideBody } from './GuideBody.tsx'

export function HowTo({ topic, open, countryId }: { topic: CategoryId; open?: boolean; countryId?: Country['id'] }) {
  const content = useContent()
  const here = useOptionalSelection()?.country.id
  const country = countryId ?? here ?? 'JP'
  const guide = guideFor(content.guides, country, 'howto', topic)
  const label = CATEGORIES.find(c => c.id === topic)?.label ?? topic
  return <Card><Fold title={`${label} 이용 방법`} open={open}>{guide ? <GuideBody guide={guide} /> : <Txt>이용 방법 확인 중</Txt>}</Fold></Card>
}
