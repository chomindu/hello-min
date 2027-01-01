import type { CategoryId, Route, Stop } from './schema.ts'
import { normalize } from './text.ts'

/** stop이 없으면 노선 이름만 맞은 것이다. */
export type Way = { route: Route; stop: Stop | null; services: string[] }

/** 괄호 설명, 앞의 JR, 뒤의 역을 뺀 이름. "JR나라"와 "나라역"을 같은 곳으로 본다. */
const base = (text: string) => normalize(text).replace(/\(.*?\)/g, '').replace(/^jr(?=.)/, '').replace(/(?<=.)[역駅]$/, '')

/** "오사카"로 찾을 때 "오사카공항"은 다른 곳이다. */
const contains = (text: string, n: string) => normalize(text).replaceAll(`${n}공항`, '').replaceAll(`${n}空港`, '').includes(n)

/** 0은 같은 이름, 1은 일부만 같은 이름, null은 다른 곳. 공항 안 정류장은 목적지로 보지 않는다. */
export function stopMatch(stop: Stop, q: string): 0 | 1 | null {
  const n = normalize(q)
  if (!n || stop.terminalId) return null
  const names = [stop.nameKo, stop.nameLocal, stop.number, ...(stop.aliases ?? [])].filter(t => t !== undefined)
  if (names.some(t => base(t) === base(q))) return 0
  return names.some(t => contains(t, n)) ? 1 : null
}

/** 목적지에 서는 노선. 정류장이 맞지 않아도 노선 이름이나 방향이 맞으면 함께 돌려준다. */
export function routesTo(routes: Route[], q: string): Way[] {
  const n = normalize(q)
  if (!n) return []
  return routes.flatMap((route): Way[] => {
    const served = route.stops.slice(1).filter(s => s.serves.length)
    const stop = served.find(s => stopMatch(s, q) === 0) ?? served.find(s => stopMatch(s, q) === 1)
    if (stop) return [{ route, stop, services: stop.serves }]
    const named = [route.name, route.nameLocal, route.number, route.toward, ...route.services.map(s => s.name)].some(t => t && contains(t, n))
    return named ? [{ route, stop: null, services: [] }] : []
  })
}

/** 교통편이 드는 시설 분류. 배는 맞는 분류가 없다. */
const ROUTE_CATEGORY: Partial<Record<Route['kind'], CategoryId>> = { rail: 'rail', metro: 'rail', bus: 'bus', nightbus: 'bus', taxi: 'taxi' }

/** 이 터미널에 타는 곳이 알려진, 그 분류의 교통편. */
export const routesAt = (routes: Route[], terminalId: string, category: CategoryId): Route[] =>
  routes.filter(r => r.status !== 'absent' && ROUTE_CATEGORY[r.kind] === category && r.boardings.some(b => b.terminalId === terminalId && b.status !== 'unverified' && b.status !== 'absent'))

/** 걸리는 시간을 재기 시작한 공항 정류장의 터미널. 모르면 null. */
export const timedFrom = (route: Route): string | null =>
  route.stops.find(s => s.terminalId && Object.values(s.minutes ?? {}).includes(0))?.terminalId ?? null

export function stopsFor(route: Route, serviceId: string | null): { stop: Stop; stopsHere: boolean }[] {
  const stops = route.separateDirections && serviceId
    ? route.stops.filter(stop => stop.serves.includes(serviceId))
    : route.stops
  return stops.map(stop => ({ stop, stopsHere: serviceId === null || stop.serves.includes(serviceId) }))
}
