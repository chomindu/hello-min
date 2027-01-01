import { findGates } from '@guide/core/gates'
import { lastTrain, minutesUntil, type Flight } from '@guide/core/flight-watch'
import { localDate, localTime } from '@guide/core/time'
import { routesTo, stopMatch } from '@guide/core/transit'
import { deadlines, type Leg } from '@guide/core/trip'
import { LinkTo, Notice, Txt } from '../components/kit.tsx'
import { useOptionalSelection } from '../state/selection.tsx'

type Props = { row: Flight; airport: string; day: string; departure: boolean; zone: string; leg?: Leg; now: Date }

export function FlightActions({ row, airport, day, departure, zone, leg, now }: Props) {
  const selected = useOptionalSelection()
  const here = selected?.airport.id === airport ? selected : null
  const status = row.status ?? ''
  if (/결항|취소/.test(status)) return <Notice tone="stop">
    이동 전 항공사에 대체편과 위탁 수하물 처리 방법을 확인하세요.
  </Notice>
  const point = departure ? leg?.from : leg?.to
  const matches = leg && point?.airport === airport && leg.flightNo === row.flight &&
    day === (departure ? leg.date : leg.arrivalDate)
  const terminal = here?.terminal.id
  const mismatch = (row.terminal && row.terminal !== terminal) || (matches && point?.terminal && point.terminal !== terminal)
  const choose = <LinkTo to="/pick">공항과 터미널 확인하기</LinkTo>
  if (!departure) {
    const arrival = (row.updated || row.scheduled).slice(-5)
    const city = matches ? leg.city?.trim() : undefined
    const ways = here && !mismatch && city ? routesTo(here.detail.routes, city).flatMap(({route, stop}) => {
      if (!stop || stopMatch(stop, city) !== 0 || route.status !== 'verified') return []
      const last = route.boardings.find(b => b.terminalId === terminal && b.status === 'verified')?.last
      const risk = last && lastTrain(arrival, last)
      return risk ? [{ route, last, risk }] : []
    }) : []
    return <>
      <Txt>{'도착 기준 ' + arrival + ' · 입국심사와 짐 찾는 시간도 고려하세요.'}</Txt>
      {ways.map(({ route, last, risk }) => <Txt key={route.id}>
        {route.name + ' 막차 ' + last + ' · ' + (risk === 'late' ? '도착 시각이 막차와 같거나 늦습니다.' :
          risk === 'tight' ? '막차까지 1시간 이내입니다. 대체편도 확인하세요.' : '운행일과 승차 위치를 확인하세요.')}
      </Txt>)}
      {!here || mismatch ? choose : <>
        <LinkTo to={city ? '/transit?q=' + encodeURIComponent(city) : '/transit'}>도착 후 교통편과 운행 시간 확인</LinkTo>
        <LinkTo to="/trouble?issue=lasttrain">심야 교통 대안 찾기</LinkTo>
      </>}
    </>
  }

  if (/출발완료|^출발$|이륙/.test(status)) return <Txt>출발 여부를 항공사에 확인하세요.</Txt>
  const scheduled = row.scheduled.length === 5 ? day + ' ' + row.scheduled : row.scheduled
  const remaining = minutesUntil(scheduled, localDate(now, zone), localTime(now, zone))
  const limits = matches && leg.time === scheduled.slice(-5) ? deadlines(leg, now, zone) : null
  const gateLeft = limits?.gate != null ? limits.gate - limits.current : null
  const zones = row.gate && here ? findGates(here.detail.gates.filter(g => g.status === 'verified'), row.gate) : []
  const direct = zones.length === 1 && (zones[0].departureTerminalId ?? zones[0].terminalId) === terminal
  return <>
    <Txt bold>{remaining > 0 ? '출발 예정까지 ' + remaining + '분' : '출발 예정 시각이 되었습니다. 운항 상태를 확인하세요.'}</Txt>
    {gateLeft !== null ? <Txt>{gateLeft > 0 ? '저장한 탑승구 도착 목표까지 ' + gateLeft + '분' : '저장한 탑승구 도착 목표 시각이 지났습니다.'}</Txt> : null}
    {remaining <= 30 || (gateLeft !== null && gateLeft <= 15) || /탑승/.test(status) ?
      <Notice>지금 전광판에서 탑승구를 확인하세요. 수속 중이면 직원에게 편명을 보여 주세요.</Notice> : null}
    {!here || mismatch ? choose : direct ?
      <LinkTo to={'/gates?q=' + encodeURIComponent(row.gate!)}>전광판 확인 후 탑승구 경로 다시 계산</LinkTo> :
      <LinkTo to="/trouble?issue=gate">현재 위치에서 탑승구 다시 찾기</LinkTo>}
  </>
}
