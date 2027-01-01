import { usePlatform } from '../platform.tsx'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { hasWeekendTimes, timetableFor, isNight, minutesToLast, nightPlaces, parseTime, ridesAt, servicesAt, timesFrom } from '@guide/core/arrive'
import type { Service } from '@guide/core/arrive'
import { CATEGORIES } from '@guide/core/schema'
import type { Facility, Route } from '@guide/core/schema'
import { categoryPath } from '@guide/core/search'
import { countPlaces } from '@guide/core/status'
import { localTime } from '@guide/core/time'
import { routesTo } from '@guide/core/transit'
import { Btn, Card, Choices, Field, Fold, Heading, LinkTo, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { useNow, useSelection } from '../state/selection.tsx'
import { color } from '../theme.tsx'
import { examplesFor } from './Home.tsx'

/** 한 번에 보여주는 곳과 노선 수 */
const MAX_PLACES = 2
const MAX_ROUTES = 5
/** 막차가 이만큼(분) 남으면 알린다. */
const HURRY = 60

const placeText = (f: Facility) => [f.name, f.floor, f.places && `${f.places}곳`].filter(Boolean).join(' ')

export function Arrive() {
  const { airport, terminal, detail } = useSelection()
  const now = useNow()
  const [time, setTime] = useState('')
  const [to, setTo] = useState('')
  const [weekend, setWeekend] = useState(false)
  const split = detail.routes.some(hasWeekendTimes)
  const at = time.trim() ? parseTime(time) : localTime(now, airport.timeZone)
  return (
    <Page title="도착 계획">
      <Txt>{`${airport.nameKo} ${terminal.name}에 도착해서 할 일을 순서대로 보여 줍니다.`}</Txt>
      <Field label="로비로 나오는 시각" value={time} onChange={setTime} hint="예: 23:30 (비워 두면 지금)" numeric />
      <Txt size={15}>입국심사와 짐 찾기에 걸리는 시간을 비행기 도착 시각에 더해 적으세요.</Txt>
      <Field label="가려는 곳" value={to} onChange={setTo} hint={`예: ${examplesFor(airport).join(', ')}`} />
      {split ? <>
        <Txt bold>교통편 시간표</Txt>
        <Choices label="교통편 시간표" options={[{ id: 'weekday', label: '평일' }, { id: 'weekend', label: '주말·공휴일' }]}
          value={weekend ? 'weekend' : 'weekday'} onChange={id => setWeekend(id === 'weekend')} />
        <Txt size={15}>자정을 넘긴 막차는 전날 시간표를 선택하세요. 요일별 시각이 있는 노선에만 적용됩니다.</Txt>
      </> : null}
      <PlanActions weekend={split ? weekend : undefined} key={airport.id + '/' + terminal.id} at={at} to={to.trim()}
        restore={plan => { setTime(plan.at); setTo(plan.to); setWeekend(plan.weekend === true) }} />
      {at ? <>
        <Txt bold>{`${at} 기준`}</Txt>
        <Heading level={2}>1. 입국하고 짐 찾기</Heading>
        <Card><LinkTo to="/use?topic=arrival">입국 순서</LinkTo><LinkTo to="/use?topic=declareIn">입국 신고</LinkTo></Card>
        <Heading level={2}>2. 로비에서 들를 곳</Heading>
        <Card>{servicesAt(detail.facilities, terminal.id, at).map(x => <ServiceLine key={x.category} service={x} />)}</Card>
        <Heading level={2}>{to.trim() ? `3. ${to.trim()}까지 가기` : '3. 시내로 가기'}</Heading>
        <Rides weekend={weekend} routes={to.trim() ? routesTo(detail.routes, to).map(w => w.route) : detail.routes} at={at} />
        <LinkTo to={to.trim() ? `/transit?q=${encodeURIComponent(to.trim())}` : '/transit'}>요금과 정류장까지 자세히 보기</LinkTo>
        {isNight(at) ? <Night /> : null}
      </> : <Notice role="status">시각을 읽지 못했습니다. 23:30처럼 적어 주세요.</Notice>}
    </Page>
  )
}

type Plan = { at: string; to: string; weekend?: boolean }
const scheduleLabel = (weekend?: boolean) => weekend === undefined ? '' : weekend ? '주말·공휴일 시간표' : '평일 시간표'

function PlanActions({ at, to, weekend, restore }: { weekend?: boolean; at: string | null | undefined; to: string; restore(plan: Plan): void }) {
  const { airport, terminal } = useSelection()
  const { storage: defaultStorage, planStorage, sharePlan } = usePlatform()
  const storage = planStorage ?? defaultStorage
  const key = `airport-guide:arrival:${airport.id}:${terminal.id}`
  const [saved, setSaved] = useState<Plan | null>(null)
  const [busy, setBusy] = useState(true)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const raw = await storage.get(key)
        if (!active || !raw) return
        const plan = JSON.parse(raw)
        if (typeof plan?.at !== 'string' || !parseTime(plan.at) || typeof plan.to !== 'string') throw new Error()
        setSaved(plan)
      } catch {
        if (active) setNotice('저장한 계획을 읽지 못했습니다.')
      } finally {
        if (active) setBusy(false)
      }
    }
    void load()
    return () => { active = false }
  }, [key, storage])

  async function save(plan: Plan | null) {
    setBusy(true)
    try {
      await storage.set(key, plan ? JSON.stringify(plan) : '')
      setSaved(plan)
      setNotice(plan ? '계획을 저장했습니다.' : '저장한 계획을 삭제했습니다.')
    } catch {
      setNotice(plan ? '계획을 저장하지 못했습니다.' : '계획을 삭제하지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  async function share() {
    if (!sharePlan || !at) return
    const text = [
      `${airport.nameKo} (${airport.id}) · ${terminal.name} (${terminal.id})`,
      `로비로 나오는 시각 ${at} (공항 현지 시각)`,
      scheduleLabel(weekend),
      to && `목적지 ${to}`,
    ].filter(Boolean).join('\n')
    setNotice('')
    try {
      const result = await sharePlan(text)
      if (result === 'copied') setNotice('계획을 복사했습니다. 대화창에 붙여 넣으세요.')
    } catch {
      setNotice('공유하지 못했습니다. 아래 내용을 직접 전달하세요.\n' + text)
    }
  }

  return <Card>
    <Txt size={15}>이 기기에서 터미널별로 계획을 하나씩 저장할 수 있습니다.</Txt>
    {saved && !busy ? <>
      <Txt bold>{`저장한 계획 · ${saved.at}${saved.weekend === undefined ? '' : ' · ' + scheduleLabel(saved.weekend)}${saved.to ? ' · ' + saved.to : ''}`}</Txt>
      <Btn onPress={() => { restore(saved); setNotice('계획을 불러왔습니다.') }}>저장한 계획 불러오기</Btn>
      <Btn onPress={() => save(null)}>저장한 계획 삭제</Btn>
    </> : null}
    {at && !busy ? <Btn onPress={() => save({ at, to, weekend })}>{saved ? '저장한 계획 덮어쓰기' : '계획 저장'}</Btn> : null}
    {at && sharePlan ? <Btn onPress={share}>계획 공유</Btn> : null}
    {notice ? <Txt role="status">{notice}</Txt> : null}
  </Card>
}

function ServiceLine({ service }: { service: Service }) {
  const { category, open, closed, unknown } = service
  const { terminal } = useSelection()
  const label = CATEGORIES.find(c => c.id === category)!.label
  const none = !open.length && !closed.length && !unknown.length
  const more = countPlaces(open.slice(MAX_PLACES))
  const names = `${open.slice(0, MAX_PLACES).map(placeText).join(', ')}${more ? ` 외 ${more}곳` : ''}`
  return (
    <View testID={`service-${category}`}>
      <LinkTo to={categoryPath(category, terminal.id)}>{label}</LinkTo>
      {open.length ? <Txt>{names}</Txt> : none ? <Txt>위치 확인 중</Txt> : closed.length ? <Txt tone={color.stop}>{unknown.length ? '이 시각에 연 곳을 확인하지 못했습니다' : '이 시각에 연 곳이 없습니다'}</Txt> : null}
      {unknown.length ? <Txt size={15} tone={color.muted}>{`영업 시간을 모르는 곳 ${countPlaces(unknown)}곳`}</Txt> : null}
    </View>
  )
}

function Rides({ routes, at, weekend }: { weekend: boolean; routes: Route[]; at: string }) {
  const { terminal } = useSelection()
  const { running, waiting, unknown } = ridesAt(routes.map(r => timetableFor(r, weekend)), terminal.id, at)
  if (!routes.length) return <Notice>바로 가는 노선을 찾지 못했습니다. 큰 역 이름으로 찾거나 안내소에 물어보세요.</Notice>
  return <>
    <Group id="running" title="이 시각에 다닙니다" routes={running} at={at} />
    <Group id="unknown" title="운행 시각을 확인하지 못했습니다" routes={unknown} at={at} />
    <Group id="waiting" title="이 시각에는 다니지 않습니다" routes={waiting} at={at} />
  </>
}

function Group({ id, title, routes, at }: { id: string; title: string; routes: Route[]; at: string }) {
  if (!routes.length) return null
  const lines = (list: Route[]) => list.map(r => <RideLine key={r.id} route={r} at={at} />)
  const rest = routes.slice(MAX_ROUTES)
  return (
    <View testID={`rides-${id}`}><Card>
      <Heading level={3}>{title}</Heading>
      {lines(routes.slice(0, MAX_ROUTES))}
      {rest.length ? <Fold title={`다른 노선 ${rest.length}개`}>{lines(rest)}</Fold> : null}
    </Card></View>
  )
}

function RideLine({ route, at }: { route: Route; at: string }) {
  const { detail, terminal } = useSelection()
  const { first, last } = timesFrom(route, terminal.id)
  const left = minutesToLast(route, terminal.id, at)
  const here = route.boardings.filter(b => b.terminalId === terminal.id)
  const names = [...new Set(route.boardings.map(b => detail.terminals.find(t => t.id === b.terminalId)?.name))].join(', ')
  const spot = here.map(b => [b.floor, b.platform].filter(Boolean).join(' ')).filter(Boolean).join(', ')
  return (
    <View style={s.gapS}>
      <Txt bold>{route.name}</Txt>
      <Txt>{[`${route.toward} 방향`, spot].filter(Boolean).join(', ')}</Txt>
      {!here.length && names ? <Notice>{`${names}에서 탑니다`}</Notice> : null}
      {left !== null && left <= HURRY ? <Tag tone={color.warn} bg={color.warnBg}>{`막차 ${last}까지 ${left}분`}</Tag> : first && last ? <Txt size={15}>{`첫차 ${first}, 막차 ${last}`}</Txt> : null}
    </View>
  )
}

function Night() {
  const { detail, terminal } = useSelection()
  const places = nightPlaces(detail.facilities, terminal.id)
  return <>
    <Heading level={2}>4. 밤에 도착할 때</Heading>
    <View testID="night"><Card>
      <Txt>막차를 놓칠 것 같으면 택시 타는 곳과 근처 숙소를 먼저 확인하세요.</Txt>
      {places.length ? <>
        <Txt bold>로비에서 24시간 여는 곳</Txt>
        {places.map(f => <Txt key={f.id}>{placeText(f)}</Txt>)}
      </> : <Txt>로비에서 24시간 여는 곳을 아직 확인하지 못했습니다. 밤에 건물이 닫히는지 안내소에 물어보세요.</Txt>}
      <LinkTo to="/facility?category=taxi">택시 타는 곳</LinkTo>
      <LinkTo to="/trouble?topic=lasttrain">막차가 끊겼을 때 할 일</LinkTo>
      <LinkTo to="/dialogue?id=latenight">늦은 밤에 쓰는 문장</LinkTo>
    </Card></View>
  </>
}
