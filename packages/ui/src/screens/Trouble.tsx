import { useState } from 'react'
import { usePlatform } from '../platform.tsx'
import { Recovery, issues } from './Recovery.tsx'
import { View } from 'react-native'
import { TROUBLE_TOPICS } from '@guide/core/prep'
import type { SituationId } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { Heading, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { TopicFold } from './Guide.tsx'

const PHRASES: Partial<Record<string, SituationId>> = { delay: 'boarding', missed: 'boarding', connection: 'boarding', baggage: 'baggage', secondary: 'immigration', lasttrain: 'transit' }

export function Trouble() {
  const { params } = usePlatform().useRoute()
  const [issue, setIssue] = useState(params.issue ?? params.topic ?? '')
  return (
    <Page title="문제가 생겼어요">
      <CountryPicker />
      <LinkTo to="/prep?topic=emergency">긴급 연락처 보기</LinkTo>
      <Recovery issue={issues.find(i => i.id === issue)?.id} onChange={setIssue} />
      <Txt>보상 여부는 상황마다 다릅니다. 항공사와 공식 기관에 확인하세요.</Txt>
      <View testID="troubles" style={s.gapM}>
        {Object.entries(TROUBLE_TOPICS).map(([topic, title]) => (
          <TopicFold key={topic} selectedTopic={issue} section="trouble" topic={topic} title={title}>
            <View><Heading level={3}>보여줄 문장</Heading><LinkTo to={`/phrases?situation=${PHRASES[topic] ?? 'emergency'}`}>직원에게 보여줄 문장 보기</LinkTo></View>
          </TopicFold>
        ))}
      </View>
    </Page>
  )
}
