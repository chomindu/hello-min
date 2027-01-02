import { StyleSheet, View } from 'react-native'
import { Card, Heading, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { Tiles } from '../components/Tiles.tsx'
import { useAirport, useContent, useGuideState, useOptionalSelection } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'
import { stages, stagePath } from '../journey.ts'
import { HomeNeeds } from './TravelerNeeds.tsx'
import { Dashboard } from './Dashboard.tsx'
import { TripCard } from './Trip.tsx'
import { Picker } from './Picker.tsx'
import { useLanguage, useTranslation } from '../language.tsx'

/** 순서와 관계없이 쓸 수 있는 기능별 바로가기. 공항이 필요한 화면은 누른 뒤에 공항을 고르게 한다. */
const SHORTCUTS = [
  ['급할 때', [['긴급 연락처', '/prep?topic=emergency'], ['문제 해결', '/trouble'], ['급할 때 쓰는 말', '/phrases?situation=emergency']]],
  ['여행 준비', [['준비 목록', '/prep/checklist'], ['여행지 날씨', '/prep?tool=weather'], ['반입금지', '/prep/carry'], ['해외 감염병', '/prep/disease'], ['온라인 신청', '/prep/online'], ['여권·비자', '/prep?topic=visa'], ['교통카드', '/cards'], ['유심·로밍', '/howto?topic=sim'], ['화폐', '/prep?topic=currency']]],
  ['체크인·탑승', [['숙소 출발 시각 계산', '/use?tool=departureTime'], ['항공사 찾기', '/airlines'], ['탑승구', '/gates'], ['보안검색', '/use/security'], ['환승', '/use?topic=transfer'], ['세금 환급', '/howto?topic=taxrefund']]],
  ['입국·출국', [['출국 순서', '/use?topic=departure'], ['출국 신고', '/use?topic=declareOut'], ['입국 순서', '/use?topic=arrival'], ['입국 신고', '/use?topic=declareIn'], ['도착 계획', '/arrive'], ['공항 회화', '/phrases']]],
  ['공항 시설', [['구역별 시설 찾기', '/facilities?mode=area'], ['시설 찾기', '/airport'], ['환전', '/facility?category=exchange'], ['식당', '/food'], ['화장실', '/facility?category=toilet'], ['약국', '/facility?category=pharmacy'], ['안내소', '/info']]],
  ['교통·이동', [['대중교통', '/transit'], ['표 사는 곳', '/facility?category=ticket'], ['렌터카', '/facility?category=rental'], ['터미널·공항 이동', '/move']]],
] as const

export function Main() {
  const { saved, detail, trip } = useGuideState()
  const journeyLabel = useTranslation('여행 순서 따라가기')
  const shortcutLabel = useTranslation('한눈에 보기')
  // 공항만 고르고 터미널이 남았으면 마저 고른다
  if (detail && saved && !saved.terminalId) return <Picker />
  return (
    <Page root title="구루무">
      {trip ? <Dashboard trip={trip} /> : null}
      <View role="navigation" aria-label={journeyLabel} style={s.gapS}>
        <Heading level={2}>지금 무엇을 하시나요?</Heading>
        <Tiles items={stages.map(([id, title]) => [title, stagePath(id)] as const)} />
      </View>
      <HomeNeeds />
      <LinkTo to="/use?tool=indoor">공항 안 길찾기</LinkTo>
      <LinkTo to="/use?tool=flights&board=1">항공편 출발·도착 조회</LinkTo>
      <TripCard />
      <MyAirport />
      <Heading level={2}>필요한 정보 바로 찾기</Heading>
      <View role="navigation" aria-label={shortcutLabel} style={st.board}>
        {SHORTCUTS.map(([title, items], i) => (
          <View key={title}>
            <View style={st.title}><Heading level={2} tone={color.paper}>{title}</Heading></View>
            <Tiles items={items} low urgent={i === 0} />
          </View>
        ))}
      </View>
    </Page>
  )
}

function MyAirport() {
  const selection = useOptionalSelection()
  const here = useAirport()
  const lang = useLanguage()
  const detailed = useContent().airports.filter(a => a.hasDetail).map(a => lang === 'ko' ? a.nameKo : a.code || a.id)
  if (selection) return (
    <Card style={st.airport}>
      <Txt bold size={17} style={st.name}>{`${selection.airport.nameKo}, ${selection.terminal.name}`}</Txt>
      <LinkTo to="/pick" label="공항·터미널 바꾸기">바꾸기</LinkTo>
    </Card>
  )
  if (here) return (
    <Card style={st.airport}>
      <View style={st.name}><Txt bold size={17}>{here.airport.nameKo}</Txt><Txt size={15}>시설 위치는 아직 준비 중입니다</Txt></View>
      <LinkTo to="/airport">기본 정보 보기</LinkTo>
      <LinkTo to="/pick" label="공항 바꾸기">바꾸기</LinkTo>
    </Card>
  )
  return (
    <Card style={st.airport}>
      <View style={[st.name, s.gapS]}>
        <Txt bold size={17}>공항을 고르면 시설과 교통이 나옵니다</Txt>
        {detailed.length ? <Txt size={15}>{`시설 위치까지 있는 공항: ${detailed.join(', ')}`}</Txt> : null}
      </View>
      <LinkTo to="/pick">공항 고르기</LinkTo>
    </Card>
  )
}

const st = StyleSheet.create({
  board: { backgroundColor: color.board, borderRadius: 8, paddingHorizontal: space.xs, paddingBottom: space.xs },
  title: { paddingHorizontal: space.s, paddingTop: space.s, paddingBottom: 2 },
  airport: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.m, paddingVertical: space.xs },
  name: { flexShrink: 1, minWidth: 0 },
})

