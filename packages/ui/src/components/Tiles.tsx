import { StyleSheet, View } from 'react-native'
import { usePlatform } from '../platform.tsx'
import { color, space, TOUCH } from '../theme.tsx'
import { Txt } from './kit.tsx'

/** 안내판의 버튼들. 한 줄에 세 개씩 놓는다. */
export function Tiles({ items, urgent, low }: { items: readonly (readonly [label: string, to: string])[]; urgent?: boolean; low?: boolean }) {
  const { Link } = usePlatform()
  return (
    <View style={st.row}>
      {items.map(([label, to]) => (
        <View key={label} style={st.cell}><Link to={to}>
          <View style={[st.tile, low && st.low, urgent && st.urgent]}><Txt bold size={low ? 16 : 17} tone={urgent ? color.stop : color.paper} style={{ textAlign: 'center' }}>{label}</Txt></View>
        </Link></View>
      ))}
    </View>
  )
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: '33.333%', padding: 2 },
  tile: { minHeight: 72, alignItems: 'center', justifyContent: 'center', padding: space.xs, borderRadius: 4, backgroundColor: '#2A4873' },
  low: { minHeight: TOUCH }, urgent: { backgroundColor: color.stopBg },
})
