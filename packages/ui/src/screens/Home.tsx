import { View } from 'react-native'
import { Choices, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { useSelection } from '../state/selection.tsx'

export function ExitPicker() {
  const { terminal, exit, setExit } = useSelection()
  return (
    <View style={s.gapS}>
      <Txt bold>나온 출구: <Txt bold testID="exit">{exit?.name ?? '나온 출구를 고르세요'}</Txt></Txt>
      {terminal.exits.length > 1 ? <Choices label="나온 출구" options={terminal.exits.map(e => ({ id: e.id, label: e.name }))} value={exit?.id ?? null} onChange={setExit} /> : null}
    </View>
  )
}

export function Home() {
  const { airport, terminal } = useSelection()
  return (
    <Page root title={`${airport.nameKo} · ${terminal.name}`}>
      <LinkTo to="/pick">공항·터미널 바꾸기</LinkTo>
      <ExitPicker />
    </Page>
  )
}
