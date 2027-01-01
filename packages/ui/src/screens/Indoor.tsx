import { useState } from 'react'
import { CATEGORIES, type Area } from '@guide/core/schema'
import { findGates, parseGate } from '@guide/core/gates'
import { normalize } from '@guide/core/text'
import { sortNearest, verifiedDirection } from '@guide/core/directions'
import { matchingCategories, preferElevator } from './TravelerNeeds.tsx'
import { Btn, Card, Check, Choices, ExternalLink, Field, Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useGuideState, useOptionalSelection, useSelection } from '../state/selection.tsx'
import { BoardingPlan } from './BoardingPlan.tsx'
import { Zone } from './Gates.tsx'
import { ExitPicker } from './Home.tsx'
import { ShuttleSteps, type GuidedShuttle } from './Move.tsx'

const areas: { id: Area; label: string }[] = [
  {id:'public', label:'일반구역·로비'}, {id:'airside', label:'출국심사 후'},
  {id:'arrival', label:'입국 로비로 나오기 전'}, {id:'domestic', label:'국내선 보안검색 후'},
]
const targets = [
  {id:'gate', label:'탑승구로 이동'}, {id:'facility', label:'편의시설 찾기'}, {id:'terminal', label:'다른 터미널로 이동'},
]
const labels = new Map(CATEGORIES.map(c => [c.id,c.label]))

export function Indoor() {
  const selection = useOptionalSelection()
  const { trip, choose } = useGuideState()
  const key = usePlatform().useRoute().params.leg
  const from = key === 'outbound' || key === 'inbound' ? trip?.[key].from : undefined
  const mismatch = from?.airport && from.terminal && (from.airport !== selection?.airport.id || from.terminal !== selection?.terminal.id)
  return <Page title="공항 안 길찾기">
    {mismatch ? <Card>
      <Txt>저장한 출발 공항과 터미널이 현재 선택과 다릅니다. 지금 위치를 확인하세요.</Txt>
      <Btn onPress={() => choose(from.airport, from.terminal)}>{from.airport + ' ' + from.terminal + ' 기준으로 보기'}</Btn>
      <LinkTo to="/use?tool=indoor">현재 선택으로 길찾기</LinkTo>
    </Card> : selection ? <RoutePicker key={selection.airport.id + '/' + selection.terminal.id} /> :
      <LinkTo to="/pick">현재 공항과 터미널 선택</LinkTo>}
  </Page>
}

function RoutePicker() {
  const { airport, terminal, detail } = useSelection()
  const [area, setArea] = useState<Area>('public')
  const personal = usePlatform().useRoute().params.target === 'personal'
  const [target, setTarget] = useState(personal ? 'facility' : 'gate')
  const shuttles = detail.facilities.filter((f): f is GuidedShuttle => f.terminalId === terminal.id &&
    f.area === 'public' && f.category === 'shuttle' && f.status === 'verified' && !!f.shuttleGuide)
  return <>
    <Card>
      <Heading level={2}>{airport.nameKo + ' · ' + terminal.name}</Heading>
      <LinkTo to="/pick">현재 공항·터미널 바꾸기</LinkTo>
      <Txt bold>지금 어디에 계세요?</Txt>
      <Choices<Area> label="현재 구역" options={areas} value={area} onChange={setArea} />
      <Txt bold>어디로 가세요?</Txt>
      <Choices label="이동 목적" options={targets} value={target} onChange={setTarget} />
    </Card>
    {target === 'facility' ? <Facilities area={area} initial={personal} /> : target === 'gate' ?
      area === 'arrival' ? <Card><Notice>환승 중이면 입국장으로 나가기 전에 환승 표지와 항공사 안내를 확인하세요.</Notice>
        <LinkTo to="/use?topic=transfer">환승 순서 확인</LinkTo></Card> :
        <GateRoute key={area} area={area} /> :
      area !== 'public' ? <Card><Notice>일반구역 셔틀을 이용하기 전에 환승 안내소에서 보안구역 내 이동 방법을 확인하세요.</Notice>
        <LinkTo to="/use?topic=transfer">환승 안내 보기</LinkTo></Card> :
      shuttles.length ? <ShuttleSteps options={shuttles} /> : <Notice>이 터미널에서 출발하는 경로는 확인되지 않았습니다.</Notice>}
    {airport.mapUrl ? <ExternalLink url={airport.mapUrl}>공항 공식 지도 보기</ExternalLink> : null}
    <LinkTo to="/info">현재 터미널 안내소 찾기</LinkTo>
  </>
}

function GateRoute({ area }: { area: Area }) {
  const { terminal, detail } = useSelection()
  const [q, setQ] = useState('')
  const gate = String(parseGate(q)?.number ?? '')
  const zones = findGates(detail.gates, q).filter(z => z.status === 'verified')
  const secured = area !== 'public'
  const matches = zones.filter(z => ((secured && z.terminalId === terminal.id) || (z.departureTerminalId ?? z.terminalId) === terminal.id)
    && (area === 'public' || z.flights === 'both' || z.flights === (area === 'domestic' ? 'domestic' : 'international')))
  const zone = matches.length === 1 ? matches[0] : undefined
  return <>
    <Field label="탑승구 번호" hint="탑승권에 적힌 문자와 숫자" value={q} onChange={setQ} />
    {q.trim() && !zone ? <Notice>{!zones.length ? '확인된 탑승구 경로가 없습니다. 번호와 터미널을 확인하세요.' :
      !matches.length ? '탑승구 구역 또는 출발 터미널이 선택한 터미널과 다릅니다. 직원에게 이동 경로를 확인하세요.' :
      '여러 구역에 같은 번호가 있습니다. 전광판과 안내소에서 확인하세요.'}</Notice> : null}
    {zone ? <>
      {secured ? <Notice>아래는 전체 이동 순서입니다. 이미 지난 수속 단계로 돌아가지 말고 현재 구역의 탑승구 표지를 따르세요.</Notice> :
        terminal.departureAccess?.status === 'verified' ? <Card>
          <Heading level={2}>출국장까지 이동</Heading>
          <Txt>{terminal.departureAccess.description}</Txt>
          <StatusLine item={terminal.departureAccess} maxDays={180} />
        </Card> : null}
      <Zone key={q} zone={zone.walk?.status === 'verified' ? zone : {...zone,walk:undefined}} gate={gate} secured={secured} />
      <BoardingPlan key={'plan/' + q} zone={zone} gate={gate} />
    </> : null}
  </>
}

function Facilities({ area, initial }: { area: Area; initial: boolean }) {
  const { terminal, detail, exit } = useSelection()
  const needs = useGuideState().answers.travelers?.needs ?? []
  const categories = matchingCategories(needs)
  const [personal, setPersonal] = useState(initial && categories.size > 0)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(6)
  const origin = area === 'public' ? exit : null
  const term = normalize(query)
  const results = sortNearest(detail.facilities.filter(f => f.status === 'verified' && f.area === area &&
    (!personal || categories.has(f.category) || f.desk?.topics.some(t =>
      (preferElevator(needs) && t.includes('휠체어')) || (needs.includes('family') && t.includes('유모차')))) &&
    f.terminalId === terminal.id && (!term || [f.name, labels.get(f.category), f.food?.nameLocal, f.description]
      .some(value => value && normalize(value).includes(term)))), detail.directions, origin)
  return <>
    {area === 'public' && terminal.exits.length ? <ExitPicker /> : null}
    {categories.size ? <Check label="맞춤 시설만 보기" checked={personal} onChange={on => {setPersonal(on); setLimit(6)}} /> : null}
    <Field label="시설 이름 또는 종류" hint="예시 환전, 약국, 렌터카" value={query} onChange={v => {setQuery(v); setLimit(6)}} />
    {!results.length ? <Notice>현재 구역에서 확인된 시설이 없습니다. 다른 구역으로 이동하기 전 안내소에 문의하세요.</Notice> :
      <Txt>{'현재 구역에서 확인된 항목 ' + results.length + '개'}</Txt>}
    {results.slice(0,limit).map(f => <PlaceCard key={f.id} item={f} name={f.name} targetId={f.id} maxDays={90}>
      {!verifiedDirection(detail.directions, origin?.id ?? null, f.id) ? <Txt>현재 위치부터의 방향·거리·시간은 확인되지 않았습니다.</Txt> : null}
    </PlaceCard>)}
    {results.length > limit ? <Btn onPress={() => setLimit(limit + 6)}>시설 더 보기</Btn> : null}
  </>
}
