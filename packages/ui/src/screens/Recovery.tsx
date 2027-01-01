import { useState } from 'react'
import { findGates } from '@guide/core/gates'
import { categoryPath } from '@guide/core/search'
import { routesAt } from '@guide/core/transit'
import { localTime } from '@guide/core/time'
import { Card, Choices, Field, Heading, LinkTo, Notice, PhoneLink, Txt } from '../components/kit.tsx'
import { StatusLine } from '../components/StatusLine.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useOptionalSelection, useViewCountry, type Selection } from '../state/selection.tsx'
import { ShuttleSteps, type GuidedShuttle } from './Move.tsx'

export const issues = [
  { id: 'terminal', label: '터미널 착오', phrase: 'where' },
  { id: 'gate', label: '탑승구 변경', phrase: 'boarding' },
  { id: 'checkin', label: '체크인 마감 임박', phrase: 'airline' },
  { id: 'baggage', label: '위탁 수하물 미도착', phrase: 'baggage' },
  { id: 'lost', label: '개인 물건 분실', phrase: 'emergency' },
  { id: 'lasttrain', label: '막차 놓침', phrase: 'transit', focus: 'transit.missed' },
  { id: 'offline', label: '인터넷 끊김', phrase: 'where', focus: 'wifi.connect' },
  { id: 'help', label: '직원에게 질문', phrase: 'where' },
]

export function Recovery({ issue, onChange }: { issue?: string; onChange(value: string): void }) {
  const selected = useOptionalSelection()
  const country = useViewCountry()
  const here = selected?.country.id === country.id ? selected : null
  const online = usePlatform().useOnline()
  const now = useNow()
  const current = issues.find(i => i.id === issue)
  const id = here?.terminal.id
  const lost = here?.detail.facilities.find(f => f.terminalId === id && f.category === 'lost' && f.status === 'verified')
  const claim = here?.detail.facilities.find(f => f.terminalId === id && f.category === 'lostbag' && f.area === 'arrival' && f.status === 'verified')
  const baggage = here?.terminal.baggageHelp
  const night = here && routesAt(here.detail.routes, here.terminal.id, 'bus').some(r => r.kind === 'nightbus' && r.status === 'verified')
  return <Card>
    <Heading level={2}>상황에 맞게 다시 찾기</Heading>
    {here ? <Txt>{`${here.airport.nameKo} · ${here.terminal.name} · 현지 ${localTime(now, here.airport.timeZone)}`}</Txt> : null}
    {!online ? <Notice>인터넷 연결이 끊겨 운항 변경을 확인할 수 없습니다. 전광판과 직원 안내를 우선하세요.</Notice> : null}
    <Choices label="지금 겪는 문제" options={issues} value={issue ?? null} onChange={onChange} />
    {current ? <>
      {!here ? <LinkTo to="/pick">이용 중인 공항과 터미널 선택</LinkTo> : null}
      {issue === 'terminal' && here ? <WrongTerminal key={here.airport.id} here={here} /> : null}
      {issue === 'gate' ? <ChangedGate here={here} /> : null}
      {issue === 'checkin' ? <>
        <Notice>줄에서 기다리기 전에 실제 운항사 직원에게 항공권을 보여 주고 체크인과 짐 위탁 마감 시각을 각각 확인하세요.</Notice>
        {here ? <LinkTo to="/airlines">운항사 카운터와 출발 안내 확인</LinkTo> : null}
      </> : null}
      {issue === 'baggage' ? <>
        <Notice>아직 수취 구역이라면 로비로 나가기 전에 신고하세요. 이미 나왔다면 임의로 다시 들어가지 말고 운항사에 문의하세요.</Notice>
        {baggage?.status === 'verified' ? <><Txt>{baggage.description}</Txt><StatusLine item={baggage} maxDays={180} /></> : null}
        {claim ? <Txt>{[claim.floor, claim.name, claim.description].join(' ')}</Txt> : null}
        <Txt>수하물표와 탑승권을 제시하고 접수번호와 연락처를 받아 두세요.</Txt>
      </> : null}
      {issue === 'lost' ? <>
        <Txt>기내에 두고 내린 물건은 항공사에 문의하세요. 공항에서 잃어버렸다면 마지막으로 본 구역과 시각을 알려 주세요.</Txt>
        {lost?.lostContacts?.map(c => <PhoneLink key={c.phone} name={`${c.label} (${c.hours})`} phone={c.phone} />)}
        {here ? <LinkTo to={categoryPath('lost', id)}>유실물 문의처 확인</LinkTo> : null}
      </> : null}
      {issue === 'lasttrain' ? <>
        <Txt>목적지와 환승할 노선의 막차까지 확인하세요. 운행이 끝났다면 현장 안내소에서 대체편과 요금을 확인하세요.</Txt>
        {night ? <LinkTo to={categoryPath('bus', id)}>심야버스 노선과 시간 확인</LinkTo> : null}
        {here ? <><LinkTo to={categoryPath('taxi', id)}>택시 승차 위치 확인</LinkTo>
          <LinkTo to="/transit">목적지로 다른 교통편 찾기</LinkTo></> : null}
      </> : null}
      {issue === 'offline' || issue === 'help' ? <>
        <Txt>탑승권과 현재 위치 표지를 직원에게 보여 주세요. 연결이 끊겼다면 마지막으로 본 탑승구와 시각을 현장에서 다시 확인하세요.</Txt>
        {here ? <LinkTo to={categoryPath('info', id)}>현재 터미널 안내소 찾기</LinkTo> : null}
      </> : null}
      <LinkTo to={`/phrases?situation=${current.phrase}${current.focus ? '&focus=' + current.focus : ''}`}>현지어로 도움 요청</LinkTo>
    </> : null}
  </Card>
}

function WrongTerminal({ here }: { here: Selection }) {
  const [area, setArea] = useState<string | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const routes = here.detail.facilities.filter((f): f is GuidedShuttle =>
    f.category === 'shuttle' && f.status === 'verified' && !!f.shuttleGuide)
  const terminals = here.detail.terminals.filter(t => routes.some(f => f.terminalId === t.id))
  const options = routes.filter(f => f.terminalId === from)
  return <>
    <Txt bold>지금 어느 구역에 계세요?</Txt>
    <Choices label="현재 구역" value={area} onChange={a => { setArea(a); setFrom(null) }} options={[
      { id: 'public', label: '보안검색 전 일반구역' }, { id: 'other', label: '보안검색 후 또는 잘 모르겠어요' },
    ]} />
    {area === 'other' ? <Notice>일반구역으로 나가지 말고 가까운 항공사 직원에게 탑승권을 보여 주고 이동 경로를 확인하세요.</Notice> : null}
    {area === 'public' && terminals.length ? <>
      <Txt>현재 있는 터미널을 표지판에서 확인하고 항공권의 목적 터미널을 고르세요. 저장한 위치는 바뀌지 않습니다.</Txt>
      <Choices label="현재 있는 터미널" value={from} onChange={setFrom} options={terminals.map(t => ({ id: t.id, label: t.name }))} />
      {options.length ? <ShuttleSteps key={from} options={options} /> : null}
    </> : area === 'public' ? <Txt>확인된 경로가 없습니다. 가까운 직원에게 문의하세요.</Txt> : null}
  </>
}

function ChangedGate({ here }: { here: Selection | null }) {
  const [input, setInput] = useState('')
  const q = input.normalize('NFKC').replace(/\s+/g, '').toUpperCase()
  const matches = here ? findGates(here.detail.gates.filter(g => g.status === 'verified'), q) : []
  return <>
    <Notice>이전 경로와 이동 시간은 사용하지 마세요. 전광판에서 편명과 새 번호를 확인하세요. 이미 보안검색을 마쳤다면 출국장으로 되돌아가지 마세요.</Notice>
    {here ? <>
      <Field label="변경된 탑승구 번호" value={input} onChange={setInput} hint="예: 110 또는 R1" />
      {q && matches.length === 1 ? <LinkTo to={`/gates?q=${encodeURIComponent(q)}`}>새 탑승구 경로와 이동 시각 다시 계산</LinkTo>
        : q ? <Txt>경로를 특정할 수 없습니다. 터미널과 번호를 직원에게 확인하세요.</Txt> : null}
    </> : null}
  </>
}
