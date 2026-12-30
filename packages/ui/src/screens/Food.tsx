import { useState } from 'react'
import { View } from 'react-native'
import { sortNearest } from '@guide/core/directions'
import { filterFood, isFood, kindsOf } from '@guide/core/food'
import type { FoodFilter } from '@guide/core/food'
import { AREA_LABELS, AREAS, FOOD_KINDS } from '@guide/core/schema'
import { countPlaces, mergeUnknown } from '@guide/core/status'
import type { Facility, FoodKind } from '@guide/core/schema'
import { isOpen } from '@guide/core/time'
import { HowTo } from '../components/HowTo.tsx'
import { Bullets, Card, Check, Choices, ExternalLink, Fold, Heading, LinkTo, LocalText, localLang, Notice, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { HoursLine, PlaceCard } from '../components/PlaceCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useNow, useSelection, useViewTerminal } from '../state/selection.tsx'
import { NoPlace, useNearest, ViewBar } from './Facilities.tsx'

const DIET = { vegetarian: '채식', halal: '할랄' } as const
const toggle = <T,>(list: T[], item: T, on: boolean) => on ? [...list, item] : list.filter(x => x !== item)

export function Food() {
  const { detail, terminal, exit, airport } = useSelection()
  const [view, setView] = useViewTerminal()
  const now = useNow()
  const all = detail.facilities.filter(x => x.terminalId === view.id && isFood(x))
  // 로비에 음식점이 없는 건물은 보안구역부터 보여준다
  const first = all.length && !all.some(x => x.area === 'public') ? 'airside' : 'public'
  const asked = usePlatform().useRoute().params.area
  const [picked, setF] = useState<Omit<FoodFilter, 'area'> & { area?: FoodFilter['area'] }>({ area: AREAS.find(a => a === asked), kinds: [], openNow: false, takeout: false, diet: [] })
  const f: FoodFilter = { ...picked, area: picked.area ?? first }
  const change = (patch: Partial<FoodFilter>) => setF({ ...picked, ...patch })
  const matched = filterFood(all, f, now, airport.timeZone)
  // 확인 중인 푸드코트는 이름만 나오므로 그 안의 매장을 따로 보여준다
  const courtOf = (x: Facility) => all.find(c => c.id === x.food?.foodCourtId && c.status !== 'unverified')?.id
  const courtIds = new Set(all.map(courtOf).filter(Boolean))
  const stallsOf = (court: Facility) => matched.filter(x => courtOf(x) === court.id)
  // 조건에 맞는 매장이 안에 있으면 푸드코트도 보여준다
  const shown = sortNearest(all.filter(x => courtOf(x) ? false : courtIds.has(x.id) ? matched.includes(x) || stallsOf(x).length > 0 : matched.includes(x)), detail.directions, view.id === terminal.id ? exit : null)
  // 영업 시간을 모르는 곳은 닫힌 것으로 치지 않고 따로 보여준다
  const unsure = f.openNow ? filterFood(all, { ...f, openNow: false }, now, airport.timeZone).filter(x => isOpen(x.hours, now, airport.timeZone) === null) : []
  const unsurePlaces = all.filter(x => !courtOf(x) && !shown.includes(x) && (unsure.includes(x) || unsure.some(y => courtOf(y) === x.id)))
  const stores = useNearest('convenience', view).filter(x => isOpen(x.hours, now, airport.timeZone))
  return (
    <Page title="음식점">
      <ViewBar view={view} onChange={id => { setView(id); change({ area: undefined }) }} />
      <Choices label="이용할 수 있는 때" value={f.area} onChange={area => change({ area })}
        options={AREAS.filter(a => a === 'public' || a === 'airside' || all.some(x => x.area === a)).map(a => ({ id: a, label: AREA_LABELS[a] }))} />
      <Check label="지금 영업 중" checked={f.openNow} onChange={openNow => change({ openNow })} />
      <Card><Fold title="음식 종류와 조건">
        <View style={[s.wrap, { columnGap: 20 }]}>
          {(Object.keys(FOOD_KINDS) as FoodKind[]).map(k => <Check key={k} label={FOOD_KINDS[k]} checked={f.kinds.includes(k)} onChange={on => change({ kinds: toggle(f.kinds, k, on) })} />)}
          <Check label="포장" checked={f.takeout} onChange={takeout => change({ takeout })} />
          {(['vegetarian', 'halal'] as const).map(d => <Check key={d} label={DIET[d]} checked={f.diet.includes(d)} onChange={on => change({ diet: toggle(f.diet, d, on) })} />)}
          {([['allday', '24시간'], ['late', '밤 11시에도'], ['early', '아침 6시부터']] as const).map(([t, label]) =>
            <Check key={t} label={label} checked={f.time === t} onChange={on => change({ time: on ? t : undefined })} />)}
        </View>
      </Fold></Card>
      <View testID="places" style={s.gapM}>
        <FoodCards items={shown} stallsOf={stallsOf} />
        {!all.some(x => x.area === f.area) ? <NoPlace category="food" view={view} /> : shown.length ? null : f.openNow ? <>
          <Notice>확인된 곳 중에는 지금 문 연 음식점이 없습니다. 다른 곳이 있을 수 있으니 안내소에 물어보세요.</Notice>
          {stores.map(x => <PlaceCard key={x.id} item={x} name={x.name} maxDays={180} targetId={x.id} />)}
        </> : <Notice>확인된 곳 중에는 조건에 맞는 음식점이 없습니다. 조건을 줄여 보세요.</Notice>}
        {unsurePlaces.length ? <><Heading level={2}>영업 시간을 모르는 곳</Heading><FoodCards items={unsurePlaces} stallsOf={court => unsure.filter(x => courtOf(x) === court.id)} /></> : null}
      </View>
      <Txt>빠진 음식점이 있을 수 있습니다.</Txt>
      <Txt>알레르기는 매장에 직접 확인하세요. 재료가 바뀌거나 같은 주방을 쓸 수 있습니다.</Txt>
      <LinkTo to="/dialogue?id=meal">주문할 때 쓰는 문장</LinkTo>
      <HowTo topic="food" />
    </Page>
  )
}

function Dish({ item }: { item: Facility }) {
  const { country } = useSelection()
  const { food } = item
  const extras = [food?.takeout ? '포장 가능' : null, ...(food?.diet ?? []).map(d => DIET[d])].filter(Boolean)
  return <>
    {!food || food.nameLocal === item.name ? null : <LocalText lang={localLang(country.id)} size={16}>{food.nameLocal}</LocalText>}
    <Txt>{[kindsOf(item).map(k => FOOD_KINDS[k]).join('·'), food?.dishes.length ? `메뉴 예: ${food.dishes.join(', ')}` : null, ...extras].filter(Boolean).join(', ')}</Txt>
    {food?.officialUrl ? <ExternalLink url={food.officialUrl}>공식 매장 안내</ExternalLink> : null}
  </>
}

const lastOrder = (f: Facility) => f.food?.lastOrder ? `마지막 주문 ${f.food.lastOrder}` : undefined

/** 확인 중인 곳은 이름밖에 없으므로 카드 하나에 이름을 모아 맨 뒤에 둔다. */
function FoodCards({ items, stallsOf }: { items: Facility[]; stallsOf(court: Facility): Facility[] }) {
  const unknown = items.filter(x => x.status === 'unverified')
  return <>
    {items.filter(x => x.status !== 'unverified').map(x => <FoodCard key={x.id} item={x} stalls={stallsOf(x)} />)}
    {unknown.length ? <PlaceCard item={{ ...unknown[0], places: countPlaces(unknown) }} name="확인 중인 음식점" maxDays={90} targetId={unknown[0].id}
      note={<Bullets items={mergeUnknown(unknown, x => x.name).map(x => x.places ? `${x.name} ${x.places}곳` : x.name)} />} /> : null}
  </>
}

function FoodCard({ item, stalls }: { item: Facility; stalls: Facility[] }) {
  return (
    <PlaceCard item={item} name={item.name} maxDays={90} targetId={item.id} hoursExtra={lastOrder(item)}>
      <Dish item={item} />
      {stalls.length ? <Fold title={`매장 ${stalls.length}곳`}>{stalls.map(x => (
        <View key={x.id} style={s.gapS}><Txt bold>{x.name}</Txt><Dish item={x} />{x.status === 'unverified' ? null : <HoursLine hours={x.hours} extra={lastOrder(x)} />}</View>
      ))}</Fold> : null}
    </PlaceCard>
  )
}
