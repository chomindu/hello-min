import { findGates } from './gates.ts'
import { CATEGORIES, SERVICE_LABELS } from './schema.ts'
import type { Airport, AirportDetail } from './schema.ts'
import { normalize } from './text.ts'
import { stopMatch } from './transit.ts'

export type Hit = { type: 'category' | 'facility' | 'airline' | 'gate' | 'route' | 'stop'; id: string; label: string; to: string }

const matches = (q: string, ...texts: (string | undefined)[]) => texts.some(t => t && normalize(t).includes(q))

/** 국제선, 국내선, 정기편 없음 순. 같은 묶음에서는 자세한 안내가 있는 공항이 먼저다. */
export function searchAirports(airports: Airport[], q: string): Airport[] {
  const n = normalize(q)
  const order = Object.keys(SERVICE_LABELS)
  return airports.filter(a => matches(n, a.nameKo, a.nameLocal, a.city, a.code, ...(a.aliases ?? [])))
    .sort((a, b) => order.indexOf(a.service) - order.indexOf(b.service) || Number(b.hasDetail) - Number(a.hasDetail))
}

const SPECIAL: Record<string, string> = { info: '/info', food: '/food', airline: '/airlines', card: '/cards', rail: '/transit', bus: '/transit' }
export const categoryPath = (id: string) => SPECIAL[id] ?? `/facility?category=${id}`

/** 코드와 편명은 정확히, 이름은 두 글자부터 일부만 맞아도 찾는다. */
function isAirline(a: AirportDetail['airlines'][number], n: string, flight: string | undefined): boolean {
  const names = [a.code, ...(a.formerly ?? [])].map(normalize)
  return names.includes(n) || (flight !== undefined && names.includes(flight)) || (n.length > 1 && matches(n, a.nameKo, a.nameEn, ...(a.formerly ?? []).filter(x => x.length > 2)))
}

export function searchDetail(detail: AirportDetail, q: string): Hit[] {
  const n = normalize(q)
  if (!n) return []
  const flight = /^([a-z0-9]{2})\d{1,4}$/.exec(n)?.[1]
  const stops = new Map(detail.routes.flatMap(r => r.stops).filter(s => stopMatch(s, q) !== null).map(s => [s.nameKo, s]))
  const hits: Hit[] = [
    ...CATEGORIES.filter(c => matches(n, c.label)).map(c => ({ type: 'category' as const, id: c.id, label: c.label, to: categoryPath(c.id) })),
    ...detail.facilities.filter(f => matches(n, f.name, f.food?.nameLocal))
      .map(f => ({ type: 'facility' as const, id: f.id, label: f.name, to: categoryPath(f.category) })),
    ...detail.airlines.filter(a => isAirline(a, n, flight))
      .map(a => ({ type: 'airline' as const, id: a.id, label: `${a.nameKo} (${a.code})`, to: `/airlines?q=${a.code}` })),
    ...findGates(detail.gates, q).map(g => ({ type: 'gate' as const, id: g.id, label: `탑승구 ${q.trim()}`, to: `/gates?q=${encodeURIComponent(q.trim())}` })),
    ...detail.routes.filter(r => matches(n, r.name, r.nameLocal, r.number))
      .map(r => ({ type: 'route' as const, id: r.id, label: r.name, to: `/transit/route?id=${r.id}` })),
    ...[...stops.values()].map(s => ({ type: 'stop' as const, id: s.nameKo, label: `${s.nameKo} 가는 방법`, to: `/transit?q=${encodeURIComponent(s.nameKo)}` })),
  ]
  return hits.slice(0, 20)
}
