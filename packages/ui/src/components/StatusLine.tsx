import { View } from 'react-native'
import { shownStatus } from '@guide/core/status'
import type { Shown } from '@guide/core/status'
import type { Checked } from '@guide/core/schema'
import { useOptionalSelection, useNow } from '../state/selection.tsx'
import { localDate } from '@guide/core/time'
import { color } from '../theme.tsx'
import { ExternalLink, s, Tag, Txt } from './kit.tsx'

export function useShown(item: Checked, maxDays: 90 | 180): Shown {
  const selection = useOptionalSelection()
  const now = useNow()
  return shownStatus(item, maxDays, selection?.today ?? localDate(now, 'Asia/Seoul'))
}

export function StatusLine({ item, maxDays, absent = '이 터미널에는 없음' }: { item: Checked; maxDays: 90 | 180; absent?: string }) {
  const shown = useShown(item, maxDays)
  const airport = useOptionalSelection()?.airport
  if (shown === 'unverified') return (
    <View style={s.gapS}><Tag tone={color.warn} bg={color.warnBg}>확인 중</Tag>
      {airport ? <ExternalLink url={airport.siteUrl}>공항 공식 사이트에서 확인</ExternalLink> : null}</View>
  )
  return (
    <View style={s.gapS}>
      {shown === 'absent' ? <Txt bold>{absent}</Txt> : null}
      {shown === 'draft' ? <Tag tone={color.warn} bg={color.warnBg}>사람 확인 전 자료</Tag> : null}
      {shown === 'stale' ? <Tag tone={color.warn} bg={color.warnBg}>오래된 정보일 수 있음</Tag> : null}
      <View style={[s.wrap, { alignItems: 'center' }]}>
        {item.checkedAt ? <Txt size={14} tone={color.muted}>{`${shown === 'draft' ? '조사' : '확인'} ${item.checkedAt}`}</Txt> : null}
        {item.sourceUrl ? <ExternalLink url={item.sourceUrl}>출처 보기</ExternalLink> : null}
      </View>
    </View>
  )
}
