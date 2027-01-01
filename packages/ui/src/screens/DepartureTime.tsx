import { savedLeg } from '@guide/core/trip'
import { usePlatform } from '../platform.tsx'
import { useGuideState, useOptionalSelection } from '../state/selection.tsx'
import { useState } from 'react'
import { Card, Field, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'

const DAY = 24 * 60

function relativeTime(minutes: number) {
  const days = -Math.floor(minutes / DAY)
  const clock = minutes + days * DAY
  const day = days === 0 ? '당일' : days === 1 ? '전날' : `${days}일 전`
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day} ${pad(Math.floor(clock / 60))}:${pad(clock % 60)}`
}

function Schedule({ flight, airport, travel }: { flight: string; airport: string; travel: string }) {
  const match = /^([01]?\d|2[0-3]):?([0-5]\d)$/.exec(flight)
  if (flight && !match) return <Notice role="status">비행기 출발 시각은 00:00부터 23:59 사이로 적어 주세요.</Notice>
  if ([airport, travel].some(v => v && (!/^\d+$/.test(v) || Number(v) < 1 || Number(v) > 1440)))
    return <Notice role="status">시간은 각각 1분 이상 1,440분 이하의 정수로 적어 주세요.</Notice>
  if (!match || !airport || !travel) return null

  const arrival = Number(match[1]) * 60 + Number(match[2]) - Number(airport)
  return <Card>
    <Txt bold size={20} role="status">{`숙소 출발 ${relativeTime(arrival - Number(travel))}`}</Txt>
    <Txt bold>{`공항 도착 ${relativeTime(arrival)}`}</Txt>
    <Txt>항공권에 적힌 출발 날짜가 당일입니다. 전날 출발이라면 숙소 예약과 교통편 날짜도 확인하세요.</Txt>
  </Card>
}

export function DepartureTime() {
  const local = useOptionalSelection()
  const { trip } = useGuideState()
  const { leg } = usePlatform().useRoute().params
  const saved = local && savedLeg(trip, leg, 'from', local.airport.id, local.terminal.id)
  const [flight, setFlight] = useState(saved?.time ?? '')
  const [airport, setAirport] = useState('')
  const [travel, setTravel] = useState('')
  return <Page title="숙소 출발 시각 계산">
    <Txt>비행기 출발 공항의 현지 시각을 기준으로 계산합니다.</Txt>
    <Field label="비행기 출발 시각" value={flight} onChange={setFlight} hint="예: 09:30 또는 0930" numeric />
    <Field label="공항에서 필요한 시간(분)" value={airport} onChange={setAirport} hint="예: 2시간 30분이면 150" numeric />
    <Txt size={15}>항공사가 안내한 공항 도착 시간을 확인하세요. 체크인과 보안검색, 탑승구까지 걷는 시간을 포함하세요.</Txt>
    <Field label="공항까지 이동 시간(분)" value={travel} onChange={setTravel} hint="예: 1시간이면 60" numeric />
    <Txt size={15}>대기와 환승, 교통 정체를 고려해 적으세요. 실제 운행 시각은 따로 확인하세요.</Txt>
    <Schedule flight={flight.trim()} airport={airport.trim()} travel={travel.trim()} />
    <LinkTo to="/use?topic=departure">출국 순서</LinkTo>
  </Page>
}
