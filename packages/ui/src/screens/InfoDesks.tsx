import { View } from 'react-native'
import { isOpen } from '@guide/core/time'
import type { Facility } from '@guide/core/schema'
import { ByArea } from '../components/ByArea.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Card, Heading, LinkTo, PhoneLink, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { useNow, useSelection, useViewTerminal } from '../state/selection.tsx'
import { NoPlace, useNearest, ViewBar } from './Facilities.tsx'

const KIND = { airport: '공항 종합 안내소', tourism: '관광 안내소', transit: '교통 안내소', airline: '항공사 안내' } as const
const KOREAN = { staff: '직원', interpreter: '통역기·전화 통역', none: '안 됨', unknown: '확인 중' } as const
const isKiosk = (f: Facility) => Boolean(f.desk?.topics.some(t => t.includes('무인 안내기')))

export function InfoDesks() {
  const { airport } = useSelection()
  const now = useNow()
  const [view, setView] = useViewTerminal()
  const all = useNearest('info', view)
  const desks = all.filter(f => !isKiosk(f))
  const kiosks = all.filter(isKiosk)
  const closed = desks.some(f => isOpen(f.hours, now, airport.timeZone) === false)
  return (
    <Page title="안내소">
      <ViewBar view={view} onChange={setView} />
      {closed ? (
        <View testID="after-hours"><Card>
          <Heading level={2}>안내소 운영이 끝났을 때</Heading>
          {airport.phone ? <PhoneLink phone={airport.phone} name="공항 대표 전화" /> : null}
          {kiosks.map(k => <View key={k.id}><Txt bold>{k.name}</Txt><Txt>{[k.floor, k.description].filter(Boolean).join(' ')}</Txt></View>)}
        </Card></View>
      ) : null}
      <LinkTo to="/dialogue?id=where">물어볼 문장 보기</LinkTo>
      <View testID="places" style={s.gapM}>
        <ByArea key={view.id} items={closed ? desks : [...desks, ...kiosks]}>{f => (
          <PlaceCard item={f} name={f.name} maxDays={180} targetId={f.id} helpLink={false}>
            {f.desk && !isKiosk(f) ? <>
              <Txt>{`${KIND[f.desk.kind]}: ${f.desk.topics.join(', ')}`}</Txt>
              <Txt>{`한국어: ${KOREAN[f.desk.korean]}`}</Txt>
              {f.desk.phone ? <PhoneLink phone={f.desk.phone} name="전화" /> : null}
            </> : null}
          </PlaceCard>
        )}</ByArea>
        {all.length ? null : <NoPlace category="info" view={view} />}
      </View>
      <HowTo topic="info" />
    </Page>
  )
}
