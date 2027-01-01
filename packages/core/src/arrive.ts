import type { CategoryId, Facility, Route } from './schema.ts'
import { covers, openAt } from './time.ts'

/** "2330", "9:05", "23시 30분"을 HH:mm으로 읽는다. 24시는 다음 날 0시다. 읽을 수 없으면 null. */
export function parseTime(text: string): string | null {
  const t = text.trim()
  const m = /^(\d{1,2})\s*(?:[:시]\s*(\d{1,2})?\s*분?)?$/.exec(t) ?? /^(\d{1,2})(\d{2})$/.exec(t)
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2] ?? 0)
  return h > 24 || min > 59 ? null : `${String(h % 24).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

/** 로비로 나와서 시내로 가기 전에 들르는 곳. 이 순서로 보여준다. */
export const FIRST_STOPS: CategoryId[] = ['exchange', 'atm', 'sim', 'ticket', 'convenience', 'info']
export type Service = { category: CategoryId; open: Facility[]; closed: Facility[]; unknown: Facility[] }

const usable = (f: Facility, terminalId: string) => f.terminalId === terminalId && f.area === 'public' && f.status !== 'absent' && f.status !== 'unverified'

export function servicesAt(facilities: Facility[], terminalId: string, at: string): Service[] {
  return FIRST_STOPS.map(category => {
    const here = facilities.filter(f => f.category === category && usable(f, terminalId))
    const by = (state: boolean | null) => here.filter(f => openAt(f.hours, at) === state)
    return { category, open: by(true), closed: by(false), unknown: by(null) }
  })
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const until = (from: string, to: string) => (minutes(to) - minutes(from) + 1440) % 1440

/** 그 터미널에서 떠나는 첫차와 막차. 터미널마다 다르지 않으면 노선의 시각이다. */
export function timesFrom(route: Route, terminalId: string): { first?: string; last?: string } {
  const here = route.boardings.find(b => b.terminalId === terminalId && (b.first || b.last))
  return { first: here?.first ?? route.first, last: here?.last ?? route.last }
}

const weekendTime = /^(\d{2}:\d{2})\(주말·공휴일 (\d{2}:\d{2})\)$/

export function hasWeekendTimes(route: Route): boolean {
  return [route, ...route.boardings].some(x => weekendTime.test(x.first ?? '') || weekendTime.test(x.last ?? ''))
}

/** 노선과 터미널 시각을 함께 골라 운행 판단과 화면 안내가 같은 시간표를 쓰게 한다. */
export function timetableFor(route: Route, weekend: boolean): Route {
  if (!hasWeekendTimes(route)) return route
  const pick = (time?: string) => time?.match(weekendTime)?.[weekend ? 2 : 1] ?? time
  const times = (x: { first?: string; last?: string }) => ({ first: pick(x.first), last: pick(x.last) })
  return { ...route, ...times(route), boardings: route.boardings.map(b => ({ ...b, ...times(b) })) }
}

/** "23:09(이후 …)"처럼 설명이 붙은 시각에서 앞의 시각만 읽는다. */
const clock = (t: string | undefined) => t?.match(/^\d{2}:\d{2}/)?.[0]

/** 하루 한 번뿐인 차를 기다릴 만한 시간(분) */
const WAIT_ONCE = 120

/** 그 시각에 다니는지. 첫차와 막차를 모두 알 때만 답한다. */
export function runsAt(route: Route, terminalId: string, at: string): boolean | null {
  const first = clock(timesFrom(route, terminalId).first), last = clock(timesFrom(route, terminalId).last)
  if (!first || !last) return null
  return first === last ? until(at, last) <= WAIT_ONCE : covers(first, last, at) || at === last
}

export function ridesAt(routes: Route[], terminalId: string, at: string): { running: Route[]; waiting: Route[]; unknown: Route[] } {
  const by = (state: boolean | null) => routes.filter(r => r.status !== 'absent' && runsAt(r, terminalId, at) === state)
  return { running: by(true), waiting: by(false), unknown: by(null) }
}

/** 막차까지 남은 분. 다니지 않거나 막차를 모르면 null. */
export function minutesToLast(route: Route, terminalId: string, at: string): number | null {
  const last = clock(timesFrom(route, terminalId).last)
  return last && runsAt(route, terminalId, at) ? until(at, last) : null
}

/** 첫차 전이거나 많은 노선이 끊기는 시간대 */
export const isNight = (at: string) => at >= '22:00' || at < '06:00'

const REST: CategoryId[] = ['hotel', 'lounge', 'shower', 'convenience', 'food', 'cafe']
/** 로비에서 24시간 여는 곳. 쉬는 곳을 먼저 보여준다. */
export const nightPlaces = (facilities: Facility[], terminalId: string): Facility[] =>
  REST.flatMap(c => facilities.filter(f => f.category === c && usable(f, terminalId) && f.hours.type === 'always'))
