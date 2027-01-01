import { useState } from 'react'
import type { GateZone } from '@guide/core/schema'
import { localDate, localTime } from '@guide/core/time'
import { walkTo } from '@guide/core/walk'
import { Btn, Card, Field, Fold, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { display, savedLeg, stamp } from '@guide/core/trip'
import { usePlatform } from '../platform.tsx'
import { useGuideState, useNow, useSelection } from '../state/selection.tsx'

export function BoardingPlan({ zone, gate }: { zone?: GateZone; gate: string }) {
  const { airport, terminal, detail } = useSelection()
  const leg = savedLeg(useGuideState().trip, usePlatform().useRoute().params.leg, 'from', airport.id, terminal.id)
  const now = useNow()
  const today = localDate(now, airport.timeZone)
  const time = localTime(now, airport.timeZone)
  const [date, setDate] = useState(leg?.date ?? '')
  const [flight, setFlight] = useState(leg?.time ?? '')
  const [lead, setLead] = useState(leg?.gateLead ?? '')
  const [move, setMove] = useState('')
  const [extra, setExtra] = useState('')
  const walks = zone?.status === 'verified' && zone.walk?.status === 'verified' ? walkTo(zone.walk, gate) : []
  const departure = stamp(date.trim(), flight.trim())
  const current = stamp(today, time)
  const complete = [date, flight, lead, move, extra].every(v => v.trim())
  const valid = [lead, move, extra].every(v => /^[0-9]{1,4}$/.test(v.trim()) && Number(v) <= 1440) && Number(lead) > 0 && Number(move) > 0
  const arrival = departure === null ? null : departure - Number(lead)
  const start = arrival === null ? null : arrival - Number(move) - Number(extra)
  return <Card><Fold title="탑승구로 출발할 시각 계산">
    {leg?.time ? <Txt>저장한 항공권 기준입니다. 이 화면에서 고친 값은 일정에 저장되지 않습니다.</Txt> : null}
    <Txt>{`${airport.nameKo} 현지 시각 ${today} ${time} 기준입니다.${detail.gates.length ? ' 탑승구 번호를 바꾸면 입력이 초기화됩니다.' : ''}`}</Txt>
    <Field label="항공편 출발 날짜" value={date} onChange={setDate} hint={today} />
    <Field label="항공편 출발 시각" value={flight} onChange={setFlight} hint="예: 09:30" />
    <Txt>항공사에서 출발 몇 분 전까지 탑승구에 도착하라고 안내했는지 확인하세요.</Txt>
    <Field label="탑승구 도착 기준(출발 전 분)" value={lead} onChange={setLead} hint="항공사 안내 기준" numeric />
    {walks.map(w => <Btn key={w.name} onPress={() => setMove(String(w.minutes))}>{`${w.name} 출발 시 도보 ${w.minutes}분 적용`}</Btn>)}
    <Field label="남은 이동 시간(분)" value={move} onChange={setMove} hint="현재 위치부터 탑승구까지" numeric />
    <Field label="대기와 여유 시간(분)" value={extra} onChange={setExtra} hint="수속·검색·셔틀 대기 포함" numeric />
    {complete && (start === null || arrival === null || current === null
      ? <Notice role="status">출발 시각과 날짜를 확인하세요. 날짜는 YYYY-MM-DD, 시각은 HH:MM 형식입니다.</Notice>
      : !valid ? <Notice role="status">각 시간은 1~1440분의 정수로 입력하세요. 대기와 여유 시간은 0도 가능합니다.</Notice>
      : <>
        <Txt bold>{`이동 시작 목표 ${display(start)}`}</Txt>
        <Txt>{`탑승구 도착 목표 ${display(arrival)}`}</Txt>
        {current >= arrival ? <Notice tone="stop" role="alert">탑승구 도착 목표 시각이 됐거나 지났습니다. 항공사 직원에게 즉시 탑승 가능 여부를 확인하세요.</Notice>
          : current > start ? <Notice tone="stop" role="alert">이동 시작 목표가 지났습니다. 탑승구를 다시 확인하고 바로 이동하세요.</Notice>
          : <Txt bold role="status">{current === start ? '지금 이동을 시작하세요.' : `이동 시작까지 ${start - current}분 남았습니다.`}</Txt>}
        {current >= start ? <LinkTo to="/phrases?situation=boarding">직원에게 보여줄 탑승 관련 요청 문장</LinkTo> : null}
      </>)}
    <Txt size={14}>입력값으로 계산한 계획입니다. 화면을 열어 둔 동안 1분마다 갱신하며 알림은 보내지 않습니다. 탑승구 변경과 실제 마감은 항공사 안내를 확인하세요.</Txt>
  </Fold></Card>
}
