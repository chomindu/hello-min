import { useState } from 'react'
import { View } from 'react-native'
import type { Way } from '@guide/core/transit'
import { Card, Choices, Field, Fold, Txt } from '../components/kit.tsx'
import { useSelection } from '../state/selection.tsx'
import { SaveButtons, type useSavedTransit } from './SavedTransit.tsx'

const orders = [
  { id: 'total', label: '빨리' }, { id: 'cost', label: '비용 낮게' },
  { id: 'walk', label: '적게 걷기' }, { id: 'changes', label: '환승 적게' },
] as const
type Order = typeof orders[number]['id']
type Entry = { ride: string; walk: string; extra: string; cost: string; changes: string }

function amount(value: string, decimal = false) {
  const valid = decimal ? /^\d{1,9}(\.\d{1,2})?$/ : /^\d{1,9}$/
  return valid.test(value.trim()) ? Number(value) : undefined
}

export function TransportCompare({ ways, plans }: { ways: Way[]; plans: ReturnType<typeof useSavedTransit> }) {
  const { terminal, country } = useSelection()
  const [order, setOrder] = useState<Order>('total')
  const [entries, setEntries] = useState<Record<string, Entry>>({})
  const fields = {
    ride: '승차(분)', walk: '도보(분)', extra: '대기·추가 이동(분)',
    cost: `총비용(${country.currency})`, changes: '환승(회)',
  }
  const rows = ways.flatMap(({ route, stop, services }) => {
    if (!stop || route.status !== 'verified') return []
    const boarding = route.boardings.find(b => b.terminalId === terminal.id && b.status === 'verified')
    return services.map(id => {
      const key = JSON.stringify([route.id, id])
      const name = [route.name, route.number && route.number + '번',
        route.services.length > 1 && route.services.find(s => s.id === id)?.name].filter(Boolean).join(' ')
      const origin = route.stops.find(s => s.terminalId === terminal.id && s.serves.includes(id))
      const minutes = boarding && origin?.minutes?.[id] === 0 ? stop.minutes?.[id] : undefined
      const entry = entries[key] ?? { ride: String(minutes ?? ''), walk: '', extra: '', cost: '', changes: '' }
      const ride = amount(entry.ride), walk = amount(entry.walk), extra = amount(entry.extra)
      const total = ride && walk !== undefined && extra !== undefined ? ride + walk + extra : undefined
      const cost = amount(entry.cost, country.currency === 'HKD')
      const changes = amount(entry.changes)
      const invalid = ride === 0 || (Object.keys(fields) as (keyof Entry)[]).some(k =>
        entry[k] !== '' && amount(entry[k], k === 'cost' && country.currency === 'HKD') === undefined)
      return { key, id, name, route, stop, boarding, entry, total, cost, walk, changes, invalid }
    })
  })
  if (!rows.length) return null
  rows.sort((a, b) => (a[order] ?? Number.MAX_SAFE_INTEGER) - (b[order] ?? Number.MAX_SAFE_INTEGER))
  return <Fold boxed title="교통편 비교">
    <Txt>{`${terminal.name}에서 출발합니다. 내리는 곳이 같은지 확인하세요. 승차 시간은 이 터미널 기준이 확인된 경우에만 미리 채웁니다.`}</Txt>
    <Txt>각 편에 걷는 시간, 대기와 추가 이동 시간, 일행 전체 비용, 환승 횟수를 적으세요. 없으면 0을 적으세요. 빈 값은 해당 정렬에서 뒤로 갑니다.</Txt>
    <Txt>입력한 예상값은 검색어를 바꾸거나 화면을 나가면 사라집니다. 실제 운행과 예약 가능 여부는 아래 공식 노선 안내에서 확인하세요.</Txt>
    <Choices<Order> label="정렬 기준" options={[...orders]} value={order} onChange={setOrder} />
    <Txt>현재 터미널에서 타는 곳이 확인된 편은 이 기기에 저장할 수 있습니다. 비교에 입력한 숫자는 저장하지 않습니다.</Txt>
    {rows.map(({ key, id, name, route, stop, boarding, entry, total, cost, walk, changes, invalid }) =>
      <View key={key} testID="comparison-row"><Card>
        <Txt bold>{`${name} → ${stop.nameKo}`}</Txt>
        <Txt>{[total === undefined ? '총시간 미정' : `총 약 ${total}분`,
          cost === undefined ? '총비용 미정' : `${cost} ${country.currency}`,
          walk === undefined ? '도보 미정' : `도보 ${walk}분`,
          changes === undefined ? '환승 미정' : `환승 ${changes}회`].join(' · ')}</Txt>
        <Txt>{boarding ? [boarding.floor, boarding.platform].filter(Boolean).join(' ') || '승차 위치 확인 필요' : '이 터미널의 승차 위치 확인 필요'}</Txt>
        {stop.fare ? <Txt>{`정류장 요금 안내 · ${stop.fare}`}</Txt> : null}
        {route.reservation === 'required' ? <Txt bold>예약 필수</Txt> : null}
        <Fold title={name + ' 입력'}>
          {(Object.keys(fields) as (keyof Entry)[]).map(k =>
            <Field key={k} numeric label={name + ' ' + fields[k]} value={entry[k]}
              onChange={value => setEntries(prev => ({ ...prev, [key]: { ...entry, [k]: value } }))} />)}
          {invalid ? <Txt>승차 시간은 1분 이상, 나머지는 0 이상으로 쉼표 없이 입력하세요.</Txt> : null}
        </Fold>
        {boarding ? <SaveButtons plans={plans} choice={{ route: route.id, service: id, stop: stop.nameKo }} /> : null}
      </Card></View>)}
  </Fold>
}
