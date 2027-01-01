import type { Airport } from '@guide/core/schema'
import { usePlatform } from '../platform.tsx'
import { useSelection } from '../state/selection.tsx'
import { ExternalLink, Txt } from './kit.tsx'

export function departureBoardUrl(airport: Airport) {
  const board = airport.departureBoard
  return board?.status === 'verified' ? board.sourceUrl : undefined
}

export function DepartureBoard() {
  const { airport } = useSelection()
  const online = usePlatform().useOnline()
  const url = departureBoardUrl(airport)
  if (!url || !airport.departureBoard) return null
  return <>
    <Txt bold>{airport.nameKo + ' · 오늘의 체크인 카운터'}</Txt>
    <Txt>{online ? airport.departureBoard.instructions
      : '출발 전광판에서 편명과 목적지를 맞춰 터미널과 체크인 카운터를 확인하세요. 표시가 없으면 항공사 직원에게 항공권을 보여 주세요.'}</Txt>
    <ExternalLink url={url}>공식 출발 시간표에서 카운터 확인</ExternalLink>
  </>
}
