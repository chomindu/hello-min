import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { searchDetail } from '@guide/core/search'
import { Card, Choices, Field, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { Tiles } from '../components/Tiles.tsx'
import { useSelection } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'

/** 찾기 칸의 예시로 보여줄 큰 역. 공항에서 실제로 가는 곳이어야 한다. */
const EXAMPLES = { KR: ['서울역', '명동'], JP: ['난바', '교토'], HK: ['홍콩역', '침사추이'] } as const
const BY_AIRPORT: Record<string, readonly [string, string]> = { HND: ['시나가와', '요코하마'], NRT: ['우에노', '신주쿠'], FUK: ['하카타', '덴진'], PUS: ['서면', '해운대'], GMP: ['홍대', '여의도'] }
export const examplesFor = (airport: { id: string; countryId: keyof typeof EXAMPLES }): readonly [string, string] => BY_AIRPORT[airport.id] ?? EXAMPLES[airport.countryId]

const BOARD = [
  ['환전', '/facility?category=exchange'], ['유심', '/facility?category=sim'], ['화장실', '/facility?category=toilet'], ['렌터카', '/facility?category=rental'],
  ['대중교통', '/transit'], ['매표소', '/facility?category=ticket'], ['식당', '/food'], ['편의점', '/facility?category=convenience'],
  ['항공권 구매', '/airlines'], ['안내소', '/info'], ['약국', '/facility?category=pharmacy'], ['전체 시설', '/facilities'],
] as const

export function ExitPicker() {
  const { terminal, exit, setExit } = useSelection()
  return (
    <View style={s.gapS}>
      <Txt bold>나온 출구: <Txt bold testID="exit">{exit?.name ?? (terminal.exits.length ? '나온 출구를 고르세요' : '출구 이름 확인 중')}</Txt></Txt>
      {terminal.exits.length > 1 ? <Choices label="나온 출구" options={terminal.exits.map(e => ({ id: e.id, label: e.name }))} value={exit?.id ?? null} onChange={setExit} /> : null}
    </View>
  )
}

const MAX_HITS = 20

export function Home() {
  const { airport, terminal, detail } = useSelection()
  const [q, setQ] = useState('')
  const found = searchDetail(detail, q, { terminalId: terminal.id, limit: MAX_HITS + 1 })
  const hits = found.slice(0, MAX_HITS)
  return (
    <Page root title={`${airport.nameKo} · ${terminal.name}`}>
      <LinkTo to="/pick">공항·터미널 바꾸기</LinkTo>
      <LinkTo to="/facilities?mode=area">구역별 시설 찾기</LinkTo>
      <ExitPicker />
      <Field label="시설·항공사·탑승구·노선 검색" value={q} onChange={setQ} hint={`예: 환전, KE, 12, ${examplesFor(airport)[0]}`} />
      {q.trim() ? (
        <Card>
          {hits.map(h => <LinkTo key={h.type + h.id} to={h.to}>{h.label}</LinkTo>)}
          {found.length > MAX_HITS ? <Txt>결과가 더 있습니다. 더 긴 낱말로 찾아보세요.</Txt> : null}
          {hits.length ? null : <Txt>찾는 결과가 없습니다. 더 짧은 낱말로 찾거나 전체 시설을 보세요.</Txt>}
        </Card>
      ) : null}
      <View role="navigation" aria-label="시설 찾기" style={st.board}>
        <Tiles items={BOARD} />
      </View>
      <LinkTo to="/arrive">도착 계획 세우기</LinkTo>
      <LinkTo to="/move">다른 터미널·공항으로 가기</LinkTo>
      <LinkTo to="/gates">비행기 탑승구 찾기</LinkTo>
      <LinkTo to="/trouble">문제가 생겼어요</LinkTo>
    </Page>
  )
}
const st = StyleSheet.create({
  board: { backgroundColor: color.board, borderRadius: 8, padding: space.xs },
})
