import { useState } from 'react'
import { sortNearest, verifiedDirection } from '@guide/core/directions'
import { CATEGORIES, type Area } from '@guide/core/schema'
import { countPlaces } from '@guide/core/status'
import { normalize } from '@guide/core/text'
import { isOpen } from '@guide/core/time'
import { Btn, Card, Check, Choices, ExternalLink, Field, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useSelection, useViewTerminal } from '../state/selection.tsx'
import { ExitPicker } from './Home.tsx'

const areas = [
  { id: 'public', label: '일반 구역·로비' },
  { id: 'airside', label: '출국심사 후' },
  { id: 'arrival', label: '입국 로비로 나오기 전' },
  { id: 'domestic', label: '국내선 보안검색 후' },
] as const
const labels = new Map(CATEGORIES.map(c => [c.id, c.label]))
const PAGE_SIZE = 10

export function AreaFinder() {
  const { airport, detail, terminal, exit } = useSelection()
  const [view, setView] = useViewTerminal()
  const requested = usePlatform().useRoute().params.area
  const [area, setArea] = useState<Area>(areas.find(a => a.id === requested)?.id ?? 'public')
  const [query, setQuery] = useState('')
  const [onlyOpen, setOnlyOpen] = useState(false)
  const [limit, setLimit] = useState(PAGE_SIZE)
  const now = useNow()
  const here = view.id === terminal.id
  const lobby = area === 'public' && here
  const origin = lobby ? exit : null
  const term = normalize(query)
  const matches = detail.facilities.filter(f => f.terminalId === view.id && f.status === 'verified'
    && (!term || [f.name, labels.get(f.category), f.food?.nameLocal, f.floor, f.description].some(t => t && normalize(t).includes(term))))
  const inArea = matches.filter(f => f.area === area)
  const unknownHours = countPlaces(inArea.filter(f => isOpen(f.hours, now, airport.timeZone) === null))
  const visible = onlyOpen ? inArea.filter(f => isOpen(f.hours, now, airport.timeZone) === true) : inArea
  const results = sortNearest(visible, detail.directions, origin)
  const hasDirection = origin && results.some(f => verifiedDirection(detail.directions, origin.id, f.id))
  const other = areas.filter(a => a.id !== area && matches.some(f => f.area === a.id))
  return <Page title="구역별 시설 찾기">
    <Txt bold>{airport.nameKo}</Txt>
    <Card>
      <Txt bold>볼 터미널</Txt>
      <Choices label="볼 터미널" options={detail.terminals.map(t => ({ id: t.id, label: t.name }))}
        value={view.id} onChange={id => { setView(id); setLimit(PAGE_SIZE) }} />
      {!here ? <>
        <Notice>{`현재 선택한 ${terminal.name}과 다른 곳입니다. 원래 출구 기준 방향은 표시하지 않습니다.`}</Notice>
        <LinkTo to="/move">터미널 이동 방법</LinkTo>
      </> : null}
      <Txt bold>어느 구역에서 찾으세요?</Txt>
      <Choices label="시설 구역" value={area} options={areas.map(a => ({ ...a }))}
        onChange={id => { setArea(id); setLimit(PAGE_SIZE) }} />
      {lobby && terminal.exits.length ? <ExitPicker /> : null}
    </Card>
    <Field label="시설 이름이나 종류" value={query} hint="예: 화장실, 환전, 약국, 3층"
      onChange={text => { setQuery(text); setLimit(PAGE_SIZE) }} />
    <Check label="지금 연 곳만" checked={onlyOpen} onChange={on => { setOnlyOpen(on); setLimit(PAGE_SIZE) }} />
    {onlyOpen && unknownHours ? <Txt>{`운영 시간을 모르는 ${unknownHours}곳은 제외했습니다.`}</Txt> : null}
    <Txt bold role="status">{`${view.name} · 확인된 시설 ${countPlaces(results)}곳`}</Txt>
    {!inArea.length ? <Notice>
      <Txt>{term ? '이 구역에서 확인된 검색 결과가 없습니다.' : '이 구역에서 확인된 시설이 없습니다.'}</Txt>
      {other.length ? <Txt>{`다른 구역에 검색 결과가 있습니다. 이동 전에 출입 조건을 확인하세요. ${other.map(a => a.label).join(', ')}`}</Txt> : null}
    </Notice> : !results.length ? <Notice>지금 영업 중인 곳을 확인하지 못했습니다. ‘지금 연 곳만’을 해제해 보세요.</Notice> : null}
    {hasDirection ? <Txt>화살표는 입국장 출구를 등지고 로비를 바라본 방향입니다.</Txt>
      : lobby && terminal.exits.length && !origin ? <Txt>입국장 출구를 선택하면 해당 출구에서 확인된 방향만 표시합니다.</Txt>
      : <Txt>확인된 이동 경로가 없습니다. 층과 위치 설명을 확인하고 현장 표지판을 따라가세요.</Txt>}
    {airport.mapUrl ? <ExternalLink url={airport.mapUrl}>공항 공식 지도</ExternalLink>
      : <ExternalLink url={airport.siteUrl}>공항 공식 사이트에서 확인</ExternalLink>}
    <LinkTo to={`/info?terminal=${view.id}`}>이 터미널 안내소 보기</LinkTo>
    {results.slice(0, limit).map(f =>
      <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} helpLink={false} />)}
    {results.length > limit ? <Btn onPress={() => setLimit(limit + PAGE_SIZE)}>시설 더 보기</Btn> : null}
  </Page>
}
