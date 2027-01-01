import { recommend, type Stage } from '@guide/core/dashboard'
import { localTime } from '@guide/core/time'
import type { Trip } from '@guide/core/trip'
import { Btn, Card, Check, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { findStage, stagePath } from '../journey.ts'
import { usePlatform } from '../platform.tsx'
import { useContent, useGuideState, useNow } from '../state/selection.tsx'

const tasks: Record<Exclude<Stage,'finished'>, string[]> = {
  prepare: ['여권·입국 요건 확인','항공권·터미널 확인','수하물 규정 확인'],
  departure: ['여권·탑승권 확인','위탁 수하물 처리 확인','전광판에서 탑승구 확인'],
  arrival: ['입국 또는 환승 방향 확인','수하물 수취 확인','세관 신고 여부 확인'],
  city: ['목적지 확인','막차·요금 확인','승차 위치 확인'],
  return: ['환급·반납 확인','여권·탑승권 확인','전광판에서 탑승구 확인'],
  home: ['입국 절차 확인','수하물 수취 확인','세관 신고 여부 확인'],
}

function duration(minutes: number) {
  return [Math.floor(minutes / 1440) + '일', Math.floor(minutes % 1440 / 60) + '시간', minutes % 60 + '분']
    .filter(part => !part.startsWith('0')).join(' ')
}

export function Dashboard({ trip }: { trip: Trip }) {
  const now = useNow()
  const online = usePlatform().useOnline()
  const { airports } = useContent()
  const { answers, saveChecks, progressStatus, recent } = useGuideState()
  const { stage: suggested, key, times, left } = recommend(trip, airports, now)
  if (suggested === 'finished') return <Card>
    <Txt bold>저장한 귀국 예정일이 지났습니다.</Txt>
    <LinkTo to="/use?tool=trip">다음 여행 일정 설정</LinkTo>
  </Card>
  const leg = trip[key]
  const board = online && recent?.leg === leg ? recent.board : null
  const age = board ? now.getTime() - Date.parse(board.checkedAt) : Infinity
  const row = board && age >= -120000 && age < 300000 ? board.rows[0] : null
  const cancelled = /결항|취소/.test(row?.status ?? '')
  const hold = recent?.departure && /지연|결항|취소|탑승중/.test(row?.status ?? '')
  const stage = hold ? (key === 'outbound' ? 'departure' : 'return') : suggested
  const arrival = stage === 'arrival' || stage === 'home' || stage === 'city'
  const point = arrival ? leg.to : leg.from
  const airport = airports.find(a => a.id === point.airport)
  const journeyKey = [stage, airport?.countryId, point.airport, point.terminal].join('/')
  const progress = answers[journeyKey] ?? {}
  const list = tasks[stage]
  const done = list.filter(label => trip.checklist?.[stage]?.includes(label))
  const storageLabel = progressStatus === 'failed' ? '저장 실패' : progressStatus === 'saving' ? '저장 중' :
    trip.checklist?.[stage] ? '기기에 저장됨' : '이 기기에 저장'
  const title = findStage(stage)![1]
  const live = row && recent?.departure !== arrival ? row : null
  const urgent = cancelled ? '결항 · 대체편과 위탁 수하물 처리를 항공사에 확인하세요.'
    : hold && left !== null && left <= 0 ? '출발 예정 시각이 지났습니다. 탑승 여부를 항공사에 확인하세요.'
    : progress.claim === 'problem' ? '수하물 문제를 신고한 뒤 이동하세요.'
    : progress.gate === 'changed' ? '탑승구가 변경되었습니다. 전광판에서 새 위치를 확인하세요.'
    : progress.urgent || (!arrival && left !== null && left > 0 && left <= 30) ? '시간이 촉박합니다. 항공사 직원에게 편명을 보여 주세요.'
    : null
  return <Card>
    <Heading level={2}>{'지금 추천 · ' + title}</Heading>
    {urgent ? <Notice role="alert" tone="stop">{urgent}</Notice> : null}
    <Txt size={14}>{online ? '저장한 일정 기준 · 공항 현지 시각' : '오프라인 · 저장한 일정 기준'}</Txt>
    <Txt bold>{[key === 'outbound' ? '가는 편' : '오는 편', leg.flightNo, airport?.nameKo, point.terminal].filter(Boolean).join(' · ')}</Txt>
    {!cancelled && !arrival && left !== null && left > 0 ? <>
      <Txt bold>{'출발 예정까지 ' + duration(left)}</Txt>
      {times && times.checkin !== null && progress.pass !== 'ready' ?
        <Txt>{times.checkin > times.current ? '체크인 마감까지 ' + duration(times.checkin - times.current) : '저장한 체크인 마감 시각이 지났습니다. 항공사에 문의하세요.'}</Txt> : null}
      {times && times.gate !== null ? <Txt>{times.gate > times.current ? '탑승구 도착 목표까지 ' + duration(times.gate - times.current) : '탑승구 도착 목표 시각이 지났습니다.'}</Txt> : null}
    </> : null}
    {arrival && !cancelled ? <Txt>출발·도착 여부를 확인한 후 실제 위치에 맞는 단계를 선택하세요.</Txt> : null}
    {live && board && airport ? <>
      <Txt bold>{[live.status || '상태 미제공', live.updated && '예상 ' + live.updated, live.terminal && '터미널 ' + live.terminal,
        live.gate && '탑승구 ' + live.gate, live.carousel && '수하물 벨트 ' + live.carousel].filter(Boolean).join(' · ')}</Txt>
      <Txt size={14}>{airport.id + ' 운항 조회 ' + localTime(new Date(board.checkedAt),airport.timeZone) + (age >= 120000 ? ' · 다시 확인하세요' : '')}</Txt>
    </> : null}
    {cancelled ? <LinkTo to="/trouble">운항 변경 도움받기</LinkTo> :
      <LinkTo to={stagePath(stage)}>{title + ' 안내 열기'}</LinkTo>}
    {!cancelled && !arrival && airport ? <LinkTo to={'/use?tool=indoor&leg=' + key}>저장한 일정으로 탑승구 길찾기</LinkTo> : null}
    {online && airport && leg.flightNo ? <LinkTo to={'/use?tool=flights&leg=' + key + (arrival ? '&direction=arrival' : '')}>
      {arrival ? '도착편 상태 확인' : '출발편 상태 확인'}
    </LinkTo> : null}
    {!cancelled ? <>
      <Txt bold>{'준비 확인 ' + done.length + '/' + list.length + ' · ' + storageLabel}</Txt>
      {progressStatus === 'failed' ? <Notice role="alert">
        <Txt>진행 상태를 저장하지 못했습니다. 앱을 닫으면 마지막 변경이 사라질 수 있습니다.</Txt>
        <Btn onPress={() => saveChecks(trip.checklist ?? {})}>진행 상태 다시 저장</Btn>
      </Notice> : null}
      {list.map(label => <Check key={label} label={label} checked={done.includes(label)}
        onChange={on => saveChecks({ ...trip.checklist, [stage]: on ? [...done,label] : done.filter(v => v !== label) })} />)}
    </> : null}
  </Card>
}
