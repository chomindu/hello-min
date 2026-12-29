import { View } from 'react-native'
import type { Walk } from '@guide/core/schema'
import { color } from '../theme.tsx'
import { s, Txt } from './kit.tsx'
import { StatusLine } from './StatusLine.tsx'

export const walkText = ({ name, minutes }: { name: string; minutes: number }) => `${name}에서 걸어서 약 ${minutes}분`

/** 자료를 만든 달. 다른 출처의 내용과 섞어 적을 때 옆에 붙인다. */
export function walkDate({ asOf }: Walk): string {
  const [year, month] = asOf.split('-').map(Number)
  return `${year}년 ${month}월 자료`
}

/** 언제 어떻게 잰 시간인지. 자료 날짜가 조사한 날짜보다 훨씬 오래됐을 수 있어 함께 보여준다. */
export function WalkNote({ walk }: { walk: Walk }) {
  return (
    <View style={s.gapS}>
      <Txt size={14} tone={color.muted}>{[`${walkDate(walk)}라 지금과 다를 수 있습니다.`, walk.note].filter(Boolean).join(' ')}</Txt>
      <StatusLine item={walk} maxDays={180} />
    </View>
  )
}
