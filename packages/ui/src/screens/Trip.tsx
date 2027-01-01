import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { deadlines, emptyLeg, legSummary, tripError, type Leg, type Point, type Trip } from '@guide/core/trip'
import type { Terminal } from '@guide/core/schema'
import { localDate } from '@guide/core/time'
import { Btn, Card, Choices, Field, Heading, LinkTo, Notice, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { usePlatform } from '../platform.tsx'
import { loadAirport, useContent, useGuideState, useNow } from '../state/selection.tsx'

export function TripCard() {
  const { trip, tripReadError } = useGuideState()
  const { airports } = useContent()
  const now = useNow()
  const showDeparture = (leg: Leg) => {
    const from = airports.find(a => a.id === leg.from.airport)
    if (!from) return false
    const d = deadlines(leg, now, from.timeZone)
    if (!d) return leg.date === localDate(now, from.timeZone)
    const first = Math.min(d.checkin ?? d.flight, d.gate ?? d.flight)
    return d.current < d.flight && Math.floor(d.current / 1440) >= Math.floor(first / 1440)
  }
  return <Card>
    {tripReadError ? <Notice>저장한 여행을 읽지 못했습니다. 새로 저장하면 이전 여행이 바뀝니다.</Notice> : null}
    {trip ? <>
      <Txt bold>나의 여행</Txt>
      <Txt size={14}>저장한 항공권 기준 · 각 공항 현지 시각</Txt>
      {[trip.outbound, trip.inbound].map((leg, i) => <View key={i} style={s.gapS}>
        <Txt>{`${i ? '오는 편' : '가는 편'} · ${legSummary(leg, airports)}`}</Txt>
        {leg.arrivalDate ? <Txt>{`도착 예정 ${leg.arrivalDate} ${leg.arrivalTime ?? ''}`}</Txt> : null}
        <LinkTo to={i ? '/use?tool=flights&leg=inbound' : '/use?tool=flights&leg=outbound'}>{i ? '오는 편 운항 조회' : '가는 편 운항 조회'}</LinkTo>
        {showDeparture(leg) ? <LinkTo to={i ? '/use?stage=return' : '/use?stage=departure'}>{i ? '귀국편 출발 전 수속 확인' : '가는 편 출발 전 수속 확인'}</LinkTo> : null}
      </View>)}
      <LinkTo to="/use?tool=trip">여행 수정</LinkTo>
    </> : <LinkTo to="/use?tool=trip">나의 여행 만들기</LinkTo>}
  </Card>
}

function Terminals({ label, point, arrival, change }: {
  label: string; point: Point; arrival: boolean; change(p: Point): void
}) {
  const platform = usePlatform()
  const [list, setList] = useState<Terminal[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    loadAirport(platform, point.airport).then(d => {
      if (active) setList(d.terminals.filter(t => t.handlesArrivals || (!arrival && d.airportId === 'HKG' && t.id === 'T2')))
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [platform, point.airport, arrival])
  if (error) return <Notice>터미널 목록을 불러오지 못했습니다. 공항만 저장할 수 있습니다.</Notice>
  if (!list) return <Txt>터미널 확인 중</Txt>
  return <View style={s.gapS}>
    <Txt bold>{label}</Txt>
    <Choices label={label} options={[{ id: '', label: '미정' }, ...list.map(t => ({ id: t.id, label: t.name }))]}
      value={point.terminal} onChange={terminal => change({ ...point, terminal })} />
    {point.terminal && !list.some(t => t.id === point.terminal) ? <Notice>저장한 터미널을 찾지 못했습니다. 다시 선택하세요.</Notice> : null}
  </View>
}

function AirportInput({ label, point, korea, arrival, change }: {
  label: string; point: Point; korea: boolean; arrival: boolean; change(p: Point): void
}) {
  const airports = useContent().airports.filter(a => a.hasDetail && a.operating && (a.countryId === 'KR') === korea)
  return <View style={s.gapS}>
    <Txt bold>{label} 공항</Txt>
    <Choices label={label + ' 공항'} options={[{ id: '', label: '미정' }, ...airports.map(a => ({
      id: a.id, label: [a.nameKo, a.code].filter(Boolean).join(' ')
    }))]} value={point.airport} onChange={airport => { if (point.airport !== airport) change({ airport, terminal: '' }) }} />
    {point.airport ? <Terminals key={point.airport} label={label + ' 터미널'} point={point} arrival={arrival} change={change} /> : null}
  </View>
}

function Flight({ title, leg, outbound, change }: { title: string; leg: Leg; outbound: boolean; change(l: Leg): void }) {
  return <Card>
    <Heading level={2}>{title}</Heading>
    <AirportInput label={title + ' 출발'} point={leg.from} korea={outbound} arrival={false} change={from => change({ ...leg, from })} />
    <AirportInput label={title + ' 도착'} point={leg.to} korea={!outbound} arrival change={to => change({ ...leg, to })} />
    <Field label={title + ' 출발 날짜'} hint="예: 2027-03-01" value={leg.date} onChange={date => change({ ...leg, date })} numeric />
    <Field label={title + ' 편명'} hint="예: KE123" value={leg.flightNo ?? ''} onChange={v => change({ ...leg, flightNo: v.normalize('NFKC').toUpperCase().replace(/\s/g, '') })} />
    <Field label={title + ' 출발 시각'} hint="예: 09:30" value={leg.time ?? ''} onChange={time => change({ ...leg, time })} />
    <Field label={title + ' 도착 날짜'} hint="도착지 기준 YYYY-MM-DD" value={leg.arrivalDate ?? ''} onChange={arrivalDate => change({ ...leg, arrivalDate })} />
    <Field label={title + ' 도착 시각'} hint="예: 11:40" value={leg.arrivalTime ?? ''} onChange={arrivalTime => change({ ...leg, arrivalTime })} />
    <Field label={title + ' 항공사'} hint="실제 운항 항공사 이름" value={leg.airline} onChange={airline => change({ ...leg, airline })} />
    <Txt>항공사가 안내한 출발 전 기준을 분으로 입력하세요. 모르면 비워 두세요.</Txt>
    <Field label={title + ' 체크인 마감(출발 전 분)'} value={leg.checkinLead ?? ''} onChange={checkinLead => change({ ...leg, checkinLead })} numeric />
    <Field label={title + ' 탑승구 도착 기준(출발 전 분)'} value={leg.gateLead ?? ''} onChange={gateLead => change({ ...leg, gateLead })} numeric />
    <Field label={title + ' 도착 후 목적지'} hint="역 또는 정류장 이름" value={leg.city ?? ''} onChange={city => change({ ...leg, city })} />
  </Card>
}

export function TripEditor() {
  const { trip, saveTrip } = useGuideState()
  const { airports } = useContent()
  const { go } = usePlatform()
  const [draft, setDraft] = useState<Trip>(() => trip ?? { outbound: emptyLeg(), inbound: emptyLeg() })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  function update(next: Trip) { setDraft(next); setError(''); setConfirm(false) }
  async function save(next: Trip | null) {
    if (busy) return
    const problem = next && tripError(next, airports)
    if (problem) { setError(problem); return }
    setBusy(true)
    try {
      await saveTrip(next)
      go('/')
    } catch {
      setError(next ? '여행을 저장하지 못했습니다. 기기 저장 공간과 권한을 확인하세요.' : '여행을 삭제하지 못했습니다.')
      setBusy(false)
    }
  }
  return <Page title={trip ? '여행 수정' : '나의 여행 만들기'}>
    <Txt>이 기기에 여행 한 건을 저장합니다. 아는 공항부터 고르고 나머지는 미정으로 두세요. 출발과 도착은 각 공항의 현지 날짜와 시각을 적으세요. 예약번호와 여권번호는 입력하지 마세요.</Txt>
    {trip?.checklist ? <Txt>여행을 다시 저장하거나 삭제하면 준비 항목의 체크 기록도 지워집니다.</Txt> : null}
    <Flight title="가는 편" leg={draft.outbound} outbound change={outbound => update({ ...draft, outbound })} />
    <Flight title="오는 편" leg={draft.inbound} outbound={false} change={inbound => update({ ...draft, inbound })} />
    {draft.outbound.to.airport && draft.inbound.from.airport && draft.outbound.to.airport !== draft.inbound.from.airport
      ? <Notice>여행지 도착 공항과 귀국편 출발 공항이 다릅니다. 항공권을 확인하세요.</Notice> : null}
    {error ? <Notice role="alert">{error}</Notice> : null}
    {busy ? <Txt role="status">변경 사항을 반영하고 있습니다.</Txt> : confirm ? <Card>
      <Txt>왕복 일정을 삭제할까요? 터미널별 도착 계획은 그대로 남습니다.</Txt>
      <Btn onPress={() => save(null)}>삭제 확인</Btn>
      <Btn onPress={() => setConfirm(false)}>취소</Btn>
    </Card> : <>
      <Btn kind="main" onPress={() => save(draft)}>여행 저장</Btn>
      {trip ? <Btn onPress={() => setConfirm(true)}>여행 삭제</Btn> : null}
    </>}
  </Page>
}
