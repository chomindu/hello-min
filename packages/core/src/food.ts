import type { Area, Facility, FoodKind } from './schema.ts'
import { covers, isOpen, localTime } from './time.ts'

export type FoodFilter = {
  area: Area; kinds: FoodKind[]; openNow: boolean; time?: 'allday' | 'late' | 'early'; takeout: boolean; diet: ('vegetarian' | 'halal')[]
}

/** 음식점 화면에 나오는 곳. 카페에는 음식 정보가 없을 수 있다. */
export const isFood = (f: Facility) => f.food !== undefined || f.category === 'cafe'
export const kindsOf = (f: Facility): FoodKind[] => f.food?.kinds ?? (f.category === 'cafe' ? ['cafe'] : [])

/** 마지막 주문이 지났으면 문을 연 것으로 보지 않는다. */
export function takesOrders(f: Facility, now: Date, timeZone: string): boolean {
  if (isOpen(f.hours, now, timeZone) !== true) return false
  const last = f.food?.lastOrder
  if (!last || f.hours.type !== 'daily') return true
  return covers(f.hours.open, last, localTime(now, timeZone))
}

const openAt = (f: Facility, at: string) => f.hours.type === 'always' || (f.hours.type === 'daily' && covers(f.hours.open, f.hours.close, at))

export function filterFood(items: Facility[], f: FoodFilter, now: Date, timeZone: string): Facility[] {
  return items.filter(x => isFood(x) && x.area === f.area
    && (!f.kinds.length || f.kinds.some(k => kindsOf(x).includes(k)))
    && (!f.openNow || takesOrders(x, now, timeZone))
    && (!f.takeout || x.food?.takeout === true)
    && f.diet.every(d => x.food?.diet?.includes(d))
    && (f.time !== 'allday' || x.hours.type === 'always')
    && (f.time !== 'late' || openAt(x, '23:00'))
    && (f.time !== 'early' || openAt(x, '06:00')))
}
