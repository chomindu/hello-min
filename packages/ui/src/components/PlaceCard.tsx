import type { ReactNode } from 'react'
import { View } from 'react-native'
import { verifiedDirection } from '@guide/core/directions'
import { isOpen } from '@guide/core/time'
import type { Area, Checked, Facility, Hours } from '@guide/core/schema'
import { useNow, useSelection } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { DirectionLine } from './DirectionLine.tsx'
import { Card, Heading, LinkTo, PhoneLink, s, Tag, Txt } from './kit.tsx'
import { StatusLine } from './StatusLine.tsx'

export function hoursText(h: Hours): string {
  if (h.type === 'always') return '24시간'
  if (h.type === 'daily') return `${h.open}–${h.close}`
  return h.type === 'text' ? h.text : '운영 시간 확인 중'
}

export function HoursLine({ hours, lastOrder }: { hours: Hours; lastOrder?: string }) {
  const { airport } = useSelection()
  const open = isOpen(hours, useNow(), airport.timeZone)
  return (
    <View style={[s.wrap, { alignItems: 'center' }]}>
      {open === null ? null : <Tag tone={open ? color.open : color.stop} bg={open ? '#E3F2E8' : color.stopBg}>{open ? '영업 중' : '영업 종료'}</Tag>}
      <Txt>{[hoursText(hours), lastOrder ? `마지막 주문 ${lastOrder}` : null].filter(Boolean).join(', ')}</Txt>
    </View>
  )
}

export const AREA_NOTE = { airside: '출국 심사 후 이용', arrival: '로비로 나오기 전에만 이용', domestic: '국내선 보안검색 후 이용' } as const

type PlaceItem = Checked & Pick<Facility, 'lostContacts'> & { terminalId: string; floor?: string; description?: string; area: Area; hours?: Hours; food?: { lastOrder?: string }; /** 이 카드가 나타내는 실제 곳 수. 한 곳이면 없다. */ places?: number }
type Props = { item: PlaceItem; name: string; maxDays: 90 | 180; targetId: string; note?: ReactNode; children?: ReactNode; helpLink?: boolean }

export function PlaceCard({ item, name, maxDays, targetId, note, children, helpLink = true }: Props) {
  const { detail, exit, terminal } = useSelection()
  const known = item.status !== 'unverified' && item.status !== 'absent'
  const here = item.terminalId === terminal.id
  const lost = item.status === 'unverified' || (known && here && exit !== null && !verifiedDirection(detail.directions, exit.id, targetId))
  const where = [here ? null : detail.terminals.find(t => t.id === item.terminalId)?.name, item.floor, item.description].filter(Boolean).join(' ')
  return (
    <Card>
      <Heading level={3}>{item.places ? `${name} ${item.places}곳` : name}</Heading>
      {note}
      {item.area === 'public' ? null : <Tag>{AREA_NOTE[item.area]}</Tag>}
      {known ? <>
        {here && item.area === 'public' ? <DirectionLine targetId={targetId} nearest={!!item.places} /> : null}
        {where ? <Txt>{where}</Txt> : null}
        {item.hours ? <HoursLine hours={item.hours} lastOrder={item.food?.lastOrder} /> : null}
        {item.lostContacts?.map(c => <PhoneLink key={c.phone} name={`${c.label} (${c.hours})`} phone={c.phone} />)}
        {children}
      </> : null}
      <StatusLine item={item} maxDays={maxDays} />
      {helpLink && lost && item.area === 'public' ? <LinkTo to="/info">가까운 안내소 보기</LinkTo> : null}
    </Card>
  )
}
