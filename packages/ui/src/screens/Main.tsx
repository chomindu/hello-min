import { StyleSheet, View } from 'react-native'
import { Card, Heading, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { Tiles } from '../components/Tiles.tsx'
import { useAirport, useContent, useGuideState, useOptionalSelection } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'
import { Picker } from './Picker.tsx'

/** 여행 순서대로 모은 바로가기. 공항이 필요한 화면은 누른 뒤에 공항을 고르게 한다. */
const STAGES = [
  ['급할 때', [['긴급 연락처', '/prep?topic=emergency'], ['문제 해결', '/trouble'], ['급할 때 쓰는 말', '/phrases?situation=emergency']]],
  ['떠나기 전', [['준비 목록', '/prep/checklist'], ['온라인 신청', '/prep/online'], ['여권·비자', '/prep?topic=visa'], ['교통카드', '/cards'], ['유심·로밍', '/howto?topic=sim'], ['화폐', '/prep?topic=currency']]],
  ['도착해서', [['도착 계획', '/arrive'], ['입국 순서', '/use?topic=arrival'], ['입국 신고', '/use?topic=declareIn'], ['환전', '/facility?category=exchange'], ['식당', '/food'], ['시설 찾기', '/airport'], ['공항 회화', '/phrases']]],
  ['시내로 갈 때', [['대중교통', '/transit'], ['표 사는 곳', '/facility?category=ticket'], ['렌터카', '/facility?category=rental'], ['터미널·공항 이동', '/move']]],
  ['돌아갈 때', [['숙소 출발 시각 계산', '/use?tool=departureTime'], ['출국 순서', '/use?topic=departure'], ['항공사 찾기', '/airlines'], ['탑승구', '/gates'], ['보안검색', '/use/security'], ['세금 환급', '/howto?topic=taxrefund'], ['출국 신고', '/use?topic=declareOut']]],
] as const

export function Main() {
  const { saved, detail } = useGuideState()
  // 공항만 고르고 터미널이 남았으면 마저 고른다
  if (detail && saved && !saved.terminalId) return <Picker />
  return (
    <Page root title="공항 도착 안내">
      <MyAirport />
      <View role="navigation" aria-label="한눈에 보기" style={st.board}>
        {STAGES.map(([title, items], i) => (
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
  const detailed = useContent().airports.filter(a => a.hasDetail).map(a => a.nameKo)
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
