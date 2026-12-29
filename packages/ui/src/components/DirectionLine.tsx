import { StyleSheet, View } from 'react-native'
import { directionFor, directionText } from '@guide/core/directions'
import { useSelection } from '../state/selection.tsx'
import { color, space } from '../theme.tsx'
import { Txt } from './kit.tsx'

const ARROW = { left: '←', right: '→', front: '↑', back: '↓' } as const

/** 안내판처럼 노란 바탕에 화살표와 글을 함께 보여준다. */
export function DirectionLine({ targetId }: { targetId: string }) {
  const { detail, exit } = useSelection()
  if (!exit) return null
  const d = directionFor(detail.directions, exit.id, targetId)
  if (!d) return <Txt tone={color.warn}>방향 확인 중</Txt>
  return (
    <View style={st.sign}>
      <View aria-hidden style={st.arrow}><Txt testID="arrow" bold size={28}>{ARROW[d.side]}</Txt></View>
      <Txt bold size={18} style={{ flex: 1, minWidth: 0 }}>{directionText(d)}</Txt>
    </View>
  )
}
const st = StyleSheet.create({
  sign: { flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: color.sign, borderRadius: 4, paddingHorizontal: space.m, paddingVertical: space.s },
  arrow: { minWidth: 32, alignItems: 'center' },
})

export const DirectionBase = () => <Txt size={14} tone={color.muted}>화살표는 입국장 출구를 등지고 로비를 바라본 방향입니다.</Txt>
