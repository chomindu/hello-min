import { useEffect, useRef, useState } from 'react'
import { board, type Board } from '@guide/core/flights'
import { localDate, localTime } from '@guide/core/time'
import { matchingFlight } from '@guide/core/dashboard'
import { changes } from '@guide/core/flight-watch'
import { FlightActions } from './FlightActions.tsx'
import { Btn, Card, Check, Choices, ExternalLink, Field, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useGuideState, useNow, useOptionalSelection } from '../state/selection.tsx'

const directions = [{ id: 'departure', label: '출발' }, { id: 'arrival', label: '도착' }]
const scopes = [{ id: 'all', label: '전체 항공편' }, { id: 'flight', label: '편명 검색' }]
const unavailable = '앱에서 운항 정보를 불러올 수 없습니다. 공항 공식 사이트에서 확인해 주세요.'

export function Flights() {
  const platform = usePlatform()
  const online = platform.useOnline()
  const { params } = platform.useRoute()
  const { trip, setRecent } = useGuideState()
  const leg = params.leg === 'outbound' || params.leg === 'inbound' ? trip?.[params.leg] : undefined
  const { countries, airports: allAirports } = useContent()
  const selected = useOptionalSelection()
  const arrival = !!leg && params.direction === 'arrival'
  const [direction, setDirection] = useState(arrival ? 'arrival' : 'departure')
  const [pickedScope, setScope] = useState<'all' | 'flight'>()
  const [id, setId] = useState((arrival ? leg?.to.airport : leg?.from.airport) || selected?.airport.id || 'ICN')
  const operating = allAirports.filter(a => a.operating)
  const airport = operating.find(a => a.id === id) ?? operating[0]
  const airports = operating.filter(a => a.countryId === airport?.countryId)
  const [date, setDate] = useState<string | null>((arrival ? leg?.arrivalDate : leg?.date) || null)
  const [number, setNumber] = useState(leg?.flightNo ?? '')
  const [result, setResult] = useState<Board>()
  const [watching, setWatching] = useState(false)
  const [updates, setUpdates] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  const now = useNow()
  const today = airport ? localDate(now, airport.timeZone) : ''
  const day = date === null ? today : date
  const icn = airport?.id === 'ICN'
  const supported = icn || ['GMP','PUS'].includes(airport?.id)
  const scope = pickedScope ?? (params.board === '1' && !supported ? 'all' : 'flight')
  const departure = direction === 'departure'
  const origin = platform.flightOrigin?.replace(/\/$/, '')
  const age = result ? now.getTime() - Date.parse(result.checkedAt) : 0
  const stale = age >= 300000 || age < -120000
  const reset = () => {
    active.current?.abort()
    active.current = null
    setWatching(false)
    setUpdates([])
    setResult(undefined)
    setMessage('')
    setBusy(false)
  }
  useEffect(() => {
    reset()
    return () => active.current?.abort()
  }, [online, today])

  async function search() {
    if (busy || !online) return
    setMessage('')
    const flight = number.normalize('NFKC').toUpperCase().replace(/\s/g, '')
    if (!/^(?!\d\d)[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight)) {
      return setMessage('항공사 코드와 숫자를 함께 입력해 주세요. 예시 KE123')
    }
    const delta = (Date.parse(day) - Date.parse(today)) / 86400000
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(delta) || new Date(day).toISOString().slice(0,10) !== day ||
        (icn ? delta < -3 || delta > 6 : day !== today)) {
      return setMessage(icn ? '오늘 기준 3일 전부터 6일 후까지 날짜를 확인해 주세요.' : '오늘 국제선만 조회할 수 있습니다.')
    }
    setRecent(null)
    const controller = new AbortController()
    active.current = controller
    const timer = setTimeout(() => controller.abort(), 10000)
    setBusy(true)
    try {
      const query = new URLSearchParams({ airport: airport.id, direction, date: day, flight })
      const response = await fetch(origin + '/api/flights/?' + query, { signal: controller.signal, cache: 'no-store' })
      if (!response.ok) throw Error()
      const data = board.parse(await response.json())
      if (active.current !== controller) return
      if (data.rows.some(row => row.flight !== flight)) throw Error()
      if (result && Date.parse(data.checkedAt) < Date.parse(result.checkedAt)) throw Error()
      if (result && data.checkedAt !== result.checkedAt) {
        const diff = changes(result, data)
        if (diff.length) setUpdates(diff)
        else if (JSON.stringify(result.rows) !== JSON.stringify(data.rows)) setUpdates([])
      }
      if (data.rows.length !== 1 || !data.rows[0]?.city || /결항|취소/.test(data.rows[0]?.status ?? '')) setWatching(false)
      if (leg && matchingFlight(leg, departure, airport.id, day, data)) {
        setRecent({ leg, departure, board: data })
      }
      setResult(data)
    } catch {
      if (active.current === controller) {
        reset()
        setMessage(unavailable)
      }
    } finally {
      clearTimeout(timer)
      if (active.current === controller) setBusy(false)
    }
  }

  useEffect(() => {
    if (!watching || busy || !online || !result) return
    const timer = setInterval(() => {
      if (platform.isForeground?.() !== false) void search()
    }, 120000)
    return () => clearInterval(timer)
  }, [watching, busy, online, result])

  if (!airport) return <Page title="항공편 출발·도착 조회"><Notice>이 나라의 공항 목록이 준비되지 않았습니다.</Notice></Page>
  return <Page title="항공편 출발·도착 조회">
    {leg ? <Txt bold>{[params.leg === 'inbound' ? '오는 편' : '가는 편', leg.from.airport, '→', leg.to.airport, leg.flightNo].join(' ')}</Txt> : null}
    <Card>
      <Choices label="나라" options={countries.filter(c => operating.some(a => a.countryId === c.id)).map(c => ({ id: c.id, label: c.name }))}
        value={airport.countryId} onChange={v => {
          if (v === airport.countryId) return
          reset()
          setId(operating.find(a => a.countryId === v)!.id)
          setDate(null)
        }} />
      <Choices label="운항 방향" options={directions} value={direction} onChange={value => {
        reset()
        setDirection(value)
        if (leg) {
          const next = value === 'departure' ? leg.from.airport : leg.to.airport
          if (next) setId(next)
          setDate(value === 'departure' ? leg.date : leg.arrivalDate ?? null)
        }
      }} />
      <Txt bold>{departure ? '출발 공항' : '도착 공항'}</Txt>
      <Choices label="조회 공항" options={airports.map(a => ({ id:a.id, label:a.nameKo + ' ' + a.id }))}
        value={airport.id} onChange={v => { reset(); setId(v); setDate(null) }} />
      {leg && !departure && !leg.arrivalDate ? <Txt>도착일이 저장되지 않았습니다. 현지 날짜를 확인해 주세요.</Txt> : null}
      <Choices label="항공편 범위" options={scopes} value={scope} onChange={v => { reset(); setScope(v as 'all' | 'flight') }} />
      {scope === 'all' ? <Card>
        <Txt bold>{'오늘 전체 ' + (departure ? '출발' : '도착') + ' 항공편'}</Txt>
        <Txt>{airport.nameKo + ' · ' + day + ' · 현지 시각'}</Txt>
        <Txt>항공편·항공사, 상대 공항, 예정·변경 시각, 운항 상태를 표시합니다.</Txt>
        <Txt>터미널·탑승구·수하물 벨트는 공항 자료에서 제공할 때 표시합니다.</Txt>
        <Notice>전체 전광판 API 연결 전입니다. 현재는 편명을 입력해 지원되는 운항 조회를 사용할 수 있습니다.</Notice>
        <ExternalLink url={(departure && airport.flightStatusUrl) || airport.siteUrl}>{airport.nameKo + ' 공식 전광판 보기'}</ExternalLink>
      </Card> : null}
      {supported && scope === 'flight' ? <>
        <Field label="편명" hint="예시 KE123" value={number} onChange={v => { reset(); setNumber(v) }} />
        {icn ? <>
          <Choices label="빠른 날짜 선택" value={day} options={['어제', '오늘', '내일'].map((label, i) => ({
            id: new Date(Date.parse(today) + (i - 1) * 86400000).toISOString().slice(0, 10), label,
          }))} onChange={v => { reset(); setDate(v) }} />
          <Field label="공항 현지 날짜" hint="YYYY-MM-DD" value={day} onChange={v => { reset(); setDate(v) }} />
        </> : <>
          <Txt>{'공항 현지 날짜 ' + day}</Txt>
          {day !== today ? <Btn onPress={() => { reset(); setDate(today) }}>오늘로 변경</Btn> : null}
        </>}
        <Txt size={14}>{icn ? '예정일 기준 · 3일 전부터 6일 후까지' : '오늘 국제선만 조회 · 응답에 날짜가 없어 항공권과 대조해 주세요.'}</Txt>
        {!online ? <Notice>인터넷 연결 후 다시 조회해 주세요.</Notice> :
          origin === '' || origin?.startsWith('https://') ?
            <Btn kind="main" onPress={search}>{busy ? '조회 중…' : result ? '다시 조회' : '운항 정보 조회'}</Btn> :
            <Notice>{unavailable}</Notice>}
      </> : scope === 'flight' ? <Txt>이 공항은 공식 사이트의 운항 안내에서 편명을 검색해 주세요.</Txt> : null}
    </Card>
    {message ? <Notice role="status">{message}</Notice> : null}
    {online && result && result.rows.length === 1 && result.rows[0].city && !/결항|취소/.test(result.rows[0].status ?? '') ?
      <Check label="변경 알림 받기 · 이 화면을 보는 동안 2분마다 조회" checked={watching} onChange={setWatching} /> : null}
    {online && result ? stale ? <Notice>조회 시각을 확인해 다시 조회해 주세요.</Notice> : <>
      <Txt bold>{[airport.id, departure ? '출발' : '도착', day, '현지 시각'].join(' · ')}</Txt>
      <Txt size={14}>{(icn ? '인천국제공항공사' : '한국공항공사') + ' · 서버 조회 ' + localDate(new Date(result.checkedAt), airport.timeZone) + ' ' + localTime(new Date(result.checkedAt), airport.timeZone)}</Txt>
      {age >= 120000 ? <Notice>조회 후 2분이 지났습니다. 다시 조회해 주세요.</Notice> : null}
      {updates.length ? <Notice role="alert">
        <Txt bold>최근 운항 변경</Txt>
        {updates.map(line => <Txt key={line}>{line}</Txt>)}
        <Btn onPress={() => setUpdates([])}>변경 내용 확인</Btn>
      </Notice> : null}
      {!result.rows.length ? <Notice>해당 편명을 찾지 못했습니다. 날짜와 공동운항 편명을 확인해 주세요.</Notice> : null}
      {result.rows.map((row, i) => <Card key={i}>
        <Txt bold>{[row.flight, row.airline, row.city && row.city + (departure ? '행' : ' 출발')].filter(Boolean).join(' · ')}</Txt>
        <Txt bold>{row.status || '상태 미제공'}</Txt>
        <Txt>{'예정 ' + row.scheduled + '  ·  변경/예상 ' + (row.updated || '미제공')}</Txt>
        {row.operatingFlight && row.operatingFlight !== row.flight ? <Txt>{'운항 편명 ' + row.operatingFlight}</Txt> : null}
        {row.terminal ? <Txt>{'터미널 ' + row.terminal}</Txt> : null}
        {row.gate ? <Txt>{'탑승구 ' + row.gate}</Txt> : null}
        {row.carousel ? <Txt>{'수하물 벨트 ' + row.carousel}</Txt> : null}
        {result.rows.length === 1 ? <FlightActions row={row} airport={airport.id} day={day} departure={departure}
          zone={airport.timeZone} leg={leg} now={now} /> : null}
      </Card>)}
      <Txt>저장한 일정은 그대로 유지됩니다. 지연 시에도 수속 마감과 탑승구는 항공사와 현장 전광판에서 확인하세요.</Txt>
      <LinkTo to="/trouble">운항 변경 시 대처 방법</LinkTo>
    </> : null}
    <ExternalLink url={(departure && airport.flightStatusUrl) || airport.siteUrl}>{airport.nameKo + ' 공식 사이트에서 확인'}</ExternalLink>
  </Page>
}




