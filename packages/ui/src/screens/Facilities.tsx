import { AreaFinder } from './AreaFinder.tsx'
import { useState } from 'react'
import { View } from 'react-native'
import { sortNearest } from '@guide/core/directions'
import { CATEGORIES } from '@guide/core/schema'
import type { CategoryId, Terminal } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { countPlaces, mergeUnknown } from '@guide/core/status'
import { isOpen } from '@guide/core/time'
import { routesAt } from '@guide/core/transit'
import { ByArea } from '../components/ByArea.tsx'
import { DirectionBase } from '../components/DirectionLine.tsx'
import { HowTo } from '../components/HowTo.tsx'
import { Card, Check, Choices, ExternalLink, Heading, LinkTo, Notice, PhoneLink, s, Tag, Txt } from '../components/kit.tsx'
import { CarryLink } from '../components/TravelLinks.tsx'
import { Page } from '../components/Page.tsx'
import { PlaceCard } from '../components/PlaceCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useSelection, useViewTerminal } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { ExitPicker } from './Home.tsx'
import { RouteCard } from './Transit.tsx'

export function useNearest(category: CategoryId, view: Terminal) {
  const { detail, terminal, exit } = useSelection()
  return sortNearest(detail.facilities.filter(f => f.terminalId === view.id && f.category === category), detail.directions, view.id === terminal.id ? exit : null)
}

function TerminalChooser({ view, onChange }: { view: Terminal; onChange(id: string): void }) {
  const { terminals } = useSelection().detail
  if (terminals.length < 2) return null
  return <View style={s.gapS}><Txt bold>볼 터미널</Txt><Choices label="볼 터미널" options={terminals.map(t => ({ id: t.id, label: t.name }))} value={view.id} onChange={onChange} /></View>
}

/** 볼 터미널과 나온 출구. 다른 터미널을 볼 때는 출구 기준 방향이 맞지 않으므로 출구를 묻지 않는다. */
export function ViewBar({ view, onChange }: { view: Terminal; onChange(id: string): void }) {
  const here = view.id === useSelection().terminal.id
  return <><TerminalChooser view={view} onChange={onChange} />{here ? <><ExitPicker /><DirectionBase /></> : null}</>
}

/** 등록된 시설이 없을 때: 없음으로 확인됐는지, 아직 모르는지 구분한다. */
export function NoPlace({ category, view }: { category: CategoryId; view: Terminal }) {
  const { airport, terminal } = useSelection()
  const desk = category === 'info'
    ? airport.phone ? <PhoneLink phone={airport.phone} name="공항 대표 전화" /> : null
    : <LinkTo to={categoryPath('info', view.id === terminal.id ? undefined : view.id)}>가까운 안내소 보기</LinkTo>
  if (view.survey[category] === 'absent') return <Card><Txt bold>이 터미널에는 없음</Txt></Card>
  return <Card><Tag tone={color.warn} bg={color.warnBg}>확인 중</Tag><Txt>이 시설의 위치는 아직 확인하지 못했습니다.</Txt>
    <ExternalLink url={airport.siteUrl}>공항 공식 사이트에서 확인</ExternalLink>{desk}</Card>
}

export function Facility() {
  const id = usePlatform().useRoute().params.category
  const category = CATEGORIES.find(c => c.id === id)
  if (!category) return <Page title="없는 분류입니다"><LinkTo to="/facilities">전체 시설 보기</LinkTo></Page>
  return <CategoryPage id={category.id} label={category.label} />
}

/** 이보다 적으면 거르지 않아도 한눈에 보인다. */
const MANY = 4

function CategoryPage({ id, label }: { id: CategoryId; label: string }) {
  const [view, setView] = useViewTerminal()
  const all = useNearest(id, view)
  const now = useNow()
  const [openOnly, setOpenOnly] = useState(false)
  const { timeZone } = useSelection().airport
  const canFilter = all.length >= MANY && all.some(f => isOpen(f.hours, now, timeZone) !== null)
  const filtering = canFilter && openOnly
  const places = filtering ? all.filter(f => isOpen(f.hours, now, timeZone)) : all
  const unsure = filtering ? countPlaces(all.filter(f => isOpen(f.hours, now, timeZone) === null)) : 0
  const rides = routesAt(useSelection().detail.routes, view.id, id)
  return (
    <Page title={label}>
      <ViewBar view={view} onChange={setView} />
      {canFilter ? <Check label="지금 연 곳만" checked={openOnly} onChange={setOpenOnly} /> : null}
      {unsure ? <Txt>{`영업 시간을 모르는 ${unsure}곳은 빠졌습니다.`}</Txt> : null}
      <View testID="places" style={s.gapM}>
        {filtering && !places.length ? <Notice>지금 연 곳을 확인하지 못했습니다.</Notice> : null}
        {places.length ? <ByArea key={view.id} items={places}>{f => <PlaceCard item={f} name={f.name} maxDays={180} targetId={f.id} />}</ByArea> : null}
        {rides.map(r => <RouteCard key={r.id} route={r} at={view} />)}
        {all.length || rides.length ? null : <NoPlace category={id} view={view} />}
      </View>
      {id === 'pharmacy' ? <PharmacyHelp view={view} /> : null}
      <HowTo topic={id} />
    </Page>
  )
}

function PharmacyHelp({ view }: { view: Terminal }) {
  const { airport } = useSelection()
  const now = useNow()
  const pharmacies = useNearest('pharmacy', view)
  const clinics = useNearest('clinic', view)
  const shops = useNearest('shop', view).filter(f => /의약품/.test(f.name + (f.description ?? '')))
  // 로비로 나온 사람은 보안구역 약국에 갈 수 없다
  const reachable = view.handlesArrivals ? pharmacies.filter(f => f.area === 'public') : pharmacies
  const open = reachable.map(f => isOpen(f.hours, now, airport.timeZone))
  const allClosed = open.length > 0 && open.every(o => o === false)
  return (
    <View style={s.gapM}>
      {open.includes(true) ? null : <>
        <Notice>{allClosed ? `${reachable.length < pharmacies.length ? '로비에는 ' : ''}지금 문 연 약국이 없습니다` : '문 연 약국을 확인하지 못했습니다. 아래 병원이나 안내소에 먼저 물어보세요.'}</Notice>
        {mergeUnknown([...clinics, ...shops], f => f.name).map(f => <PlaceCard key={f.id} item={f} name={f.name} maxDays={180} targetId={f.id} helpLink={false} />)}
        <LinkTo to="/info">안내소에 물어보기</LinkTo>
      </>}
      <Card>
        <Heading level={2}>몸이 아플 때</Heading>
        <LinkTo to="/phrases?situation=emergency">증상을 말하는 문장</LinkTo>
        <LinkTo to="/prep?topic=emergency">긴급 연락처</LinkTo>
        <CarryLink from={airport.countryId} q="약">가져온 약의 반입 규정 확인</CarryLink>
      </Card>
    </View>
  )
}

export function Facilities() {
  return usePlatform().useRoute().params.mode === 'area' ? <AreaFinder /> : <AllFacilities />
}

function AllFacilities() {
  const { detail, terminal } = useSelection()
  const [view, setView] = useViewTerminal()
  const groups = [...new Set(CATEGORIES.map(c => c.group))]
  const state = (id: CategoryId) => {
    const survey = view.survey[id]
    const known = detail.facilities.filter(f => f.terminalId === view.id && f.category === id).map(f => f.status)
    if (known.some(x => x !== 'unverified' && x !== 'absent')) return '있음'
    if (survey === 'present' && !known.length) return '있음'
    return survey === 'absent' || known.includes('absent') ? '없음' : '확인 중'
  }
  const { Link } = usePlatform()
  return (
    <Page title="전체 시설">
      <LinkTo to="/facilities?mode=area">구역별 시설 찾기</LinkTo>
      <TerminalChooser view={view} onChange={setView} />
      {groups.map(g => (
        <Card key={g}>
          <Heading level={2}>{g}</Heading>
          {CATEGORIES.filter(c => c.group === g).map(c => {
            const now = state(c.id)
            return (
              <Link key={c.id} to={categoryPath(c.id, view.id === terminal.id ? undefined : view.id)}>
                <View style={[s.fold, { justifyContent: 'space-between' }]}><Txt bold tone={color.link} style={s.flex}>{c.label}</Txt>
                  <Tag tone={now === '있음' ? color.open : now === '없음' ? color.muted : color.warn} bg={now === '확인 중' ? color.warnBg : color.floor}>{now}</Tag></View>
              </Link>
            )
          })}
        </Card>
      ))}
    </Page>
  )
}
