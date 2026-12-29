import type { Route, Stop } from './schema.ts'
import { normalize } from './text.ts'

export type Way = { route: Route; stop: Stop; services: string[] }

/** 목적지에 서는 노선. 공항 안 정류장은 목적지로 보지 않는다. */
export function routesTo(routes: Route[], q: string): Way[] {
  const n = normalize(q)
  if (!n) return []
  return routes.flatMap(route => {
    const stop = route.stops.find((s, i) => i > 0 && !s.terminalId && [s.nameKo, s.nameLocal, s.number].some(t => t && normalize(t).includes(n)))
    return stop && stop.serves.length ? [{ route, stop, services: stop.serves }] : []
  })
}

export function stopsFor(route: Route, serviceId: string | null): { stop: Stop; stopsHere: boolean }[] {
  return route.stops.map(stop => ({ stop, stopsHere: serviceId === null || stop.serves.includes(serviceId) }))
}
