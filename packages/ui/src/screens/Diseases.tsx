import { View } from 'react-native'
import { DISEASE_GROUPS, groupDiseases } from '@guide/core/prep'
import { guideFor } from '@guide/core/schema'
import type { Country, Disease } from '@guide/core/schema'
import { CountryPicker } from '../components/CountryPicker.tsx'
import { GuideBody } from '../components/GuideBody.tsx'
import { Bullets, Card, ExternalLink, Heading, LinkTo, Notice, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { useContent, useViewCountry } from '../state/selection.tsx'
import { color } from '../theme.tsx'

const KDCA = 'https://travelhealth.kdca.go.kr/travel/nqs/'
/** 질병관리청 ‘여행건강알림e’의 나라별 화면. 한국은 나라 목록으로 보낸다. */
const OFFICIAL: Record<Country['id'], string> = {
  KR: `${KDCA}select.do`, JP: `${KDCA}searchResult.do?search_nm=${encodeURIComponent('일본')}`, HK: `${KDCA}searchResult.do?search_nm=${encodeURIComponent('홍콩')}`,
}

function DiseaseCard({ item }: { item: Disease }) {
  return (
    <Card>
      <Heading level={3}>{item.name}</Heading>
      <Txt>{item.about}</Txt>
      {item.symptoms ? <View><Txt bold>증상</Txt><Txt>{item.symptoms}</Txt></View> : null}
      <View><Txt bold>옮는 길</Txt><Txt>{item.spread}</Txt></View>
      <View style={s.gapS}><Txt bold>예방</Txt><Bullets items={item.prevent} /></View>
      {item.vaccine ? <View><Txt bold>예방접종</Txt><Txt>{item.vaccine}</Txt></View> : null}
      <StatusLine item={item} maxDays={90} />
    </Card>
  )
}

export function Diseases() {
  const country = useViewCountry()
  const { diseases, guides } = useContent()
  const groups = groupDiseases(diseases ?? [], country.id)
  const back = guideFor(guides, country.id, 'prep', 'health')
  return (
    <Page title="해외 감염병">
      <CountryPicker />
      <Notice><Txt bold tone={color.warn}>이 안내는 진단이 아닙니다. 접종과 약은 의사와 상의하세요.</Txt></Notice>
      {groups.length ? <Txt>여기 없는 감염병도 있을 수 있습니다. 출발 전에 공식 안내를 확인하세요.</Txt>
        : !diseases ? <Card><Txt bold>새 자료를 아직 받지 못했습니다.</Txt><Txt>인터넷에 연결한 뒤 이 화면을 다시 여세요.</Txt></Card> // 기기에 저장된 옛 자료에는 이 목록이 없다
        : <Card><Txt bold>{country.name + ' 감염병 정보를 확인 중입니다.'}</Txt><Txt>출발 전에 질병관리청 안내를 확인하세요.</Txt></Card>}
      <ExternalLink url={OFFICIAL[country.id]}>질병관리청 나라별 감염병 안내</ExternalLink>
      {groups.map(g => (
        <View key={g.group} style={s.gapM}>
          <Heading level={2}>{DISEASE_GROUPS[g.group]}</Heading>
          {g.items.map(d => <DiseaseCard key={d.id} item={d} />)}
        </View>
      ))}
      {back ? <View style={s.gapM}><Heading level={2}>한국에 들어올 때</Heading><Card><GuideBody guide={back} /></Card></View> : null}
      <LinkTo to="/trouble?topic=ill">여행 중 몸이 아플 때</LinkTo>
    </Page>
  )
}
