import { StyleSheet, View } from 'react-native'
import type { Airline, Terminal } from '@guide/core/schema'
import { color, space } from '../theme.tsx'
import { s, Txt } from './kit.tsx'

/** 로고 대신 항공사 코드 배지를 쓴다. */
export function AirlineLabel({ airline, terminals }: { airline: Airline; terminals: Terminal[] }) {
  const where = airline.terminalIds.map(id => terminals.find(t => t.id === id)?.name ?? id).join(', ') || '터미널 확인 중'
  return (
    <View style={st.row}>
      <View style={st.badge}><Txt bold size={20} tone={color.paper}>{airline.code}</Txt></View>
      <View style={s.flex}>
        <Txt bold size={18}>{airline.nameKo}</Txt>
        <Txt size={14} tone={color.muted}>{airline.nameEn}</Txt>
        {airline.formerly?.length ? <Txt size={14}>{`옛 이름: ${airline.formerly.join(', ')}`}</Txt> : null}
        <Txt size={15}>{[where, airline.carrier === 'lowcost' ? '저비용항공사' : '일반 항공사', airline.alliance].filter(Boolean).join(', ')}</Txt>
      </View>
    </View>
  )
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.m, alignItems: 'flex-start' },
  badge: { backgroundColor: color.board, borderRadius: 4, minWidth: 52, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
})
