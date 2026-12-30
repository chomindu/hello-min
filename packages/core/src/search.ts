import { findGates } from './gates.ts'
import { AREA_LABELS, CATEGORIES, SERVICE_LABELS } from './schema.ts'
import type { Airport, AirportDetail, Area } from './schema.ts'
import { countPlaces } from './status.ts'
import { normalize } from './text.ts'
import { stopMatch } from './transit.ts'

export type Hit = { type: 'category' | 'facility' | 'airline' | 'gate' | 'route' | 'stop'; id: string; label: string; to: string; count?: number }

const matches = (q: string, ...texts: (string | undefined)[]) => texts.some(t => t && normalize(t).includes(q))

/** 국제선, 국내선, 정기편 없음 순. 같은 묶음에서는 자세한 안내가 있는 공항이 먼저다. */
export function searchAirports(airports: Airport[], q: string): Airport[] {
  const n = normalize(q)
  const order = Object.keys(SERVICE_LABELS)
  return airports.filter(a => matches(n, a.nameKo, a.nameLocal, a.city, a.code, ...(a.aliases ?? [])))
    .sort((a, b) => order.indexOf(a.service) - order.indexOf(b.service) || Number(b.hasDetail) - Number(a.hasDetail))
}

const SPECIAL: Record<string, string> = { info: '/info', food: '/food', airline: '/airlines', card: '/cards', rail: '/transit', bus: '/transit' }
/** 터미널마다 다른 목록을 보여주는 화면에만 터미널을, 구역을 골라서 보는 음식점 화면에만 구역을 붙인다. */
export function categoryPath(id: string, terminalId?: string, area: Area = 'public'): string {
  const path = SPECIAL[id] ?? `/facility?category=${id}`
  const more = [terminalId && !['/airlines', '/cards', '/transit'].includes(path) && `terminal=${terminalId}`, path === '/food' && area !== 'public' && `area=${area}`].filter(Boolean).join('&')
  return more ? `${path}${path.includes('?') ? '&' : '?'}${more}` : path
}

/** 코드와 편명은 정확히, 이름은 두 글자부터 일부만 맞아도 찾는다. 지금 코드, 옛 이름과 코드, 이름 일부 순이며 맞지 않으면 null이다. */
function airlineRank(a: AirportDetail['airlines'][number], n: string, flight: string | undefined): number | null {
  const asked = [n, flight]
  if (asked.includes(normalize(a.code))) return 0
  if ((a.formerly ?? []).some(x => asked.includes(normalize(x)))) return 1
  return n.length > 1 && matches(n, a.nameKo, a.nameEn, ...(a.formerly ?? []).filter(x => x.length > 2)) ? 2 : null
}

/** 이름, 분류, 터미널이 같은 시설은 한 줄로 묶는다. 음식점은 구역마다 다른 목록이라 구역도 나눈다. 고른 터미널이 먼저다. */
function facilityHits(detail: AirportDetail, n: string, terminalId: string | undefined): Hit[] {
  const groups = new Map<string, AirportDetail['facilities']>()
  for (const f of detail.facilities.filter(x => matches(n, x.name, x.food?.nameLocal))) {
    const key = JSON.stringify([f.name, f.category, f.terminalId, f.category === 'food' && f.area])
    groups.set(key, [...(groups.get(key) ?? []), f])
  }
  const other = (f: AirportDetail['facilities'][number]) => terminalId !== undefined && f.terminalId !== terminalId
  return [...groups.values()].sort((a, b) => Number(other(a[0])) - Number(other(b[0]))).map(list => {
    const [f] = list, count = countPlaces(list)
    const terminal = other(f) ? detail.terminals.find(t => t.id === f.terminalId)?.name : undefined
    const notes = [terminal, f.category === 'food' && f.area !== 'public' && AREA_LABELS[f.area]].filter(Boolean).join(', ')
    return {
      type: 'facility', id: f.id, label: [f.name, count > 1 && `${count}곳`, notes && `(${notes})`].filter(Boolean).join(' '),
      to: categoryPath(f.category, terminal && f.terminalId, f.area), ...(count > 1 ? { count } : {}),
    }
  })
}

export function searchDetail(detail: AirportDetail, q: string, { terminalId, limit = 20 }: { terminalId?: string; limit?: number } = {}): Hit[] {
  const n = normalize(q)
  if (!n) return []
  const flight = /^([a-z0-9]{2})\d{1,4}$/.exec(n)?.[1]
  const stops = new Map(detail.routes.flatMap(r => r.stops).filter(s => stopMatch(s, q) !== null).map(s => [s.nameKo, s]))
  const hits: Hit[] = [
    ...CATEGORIES.filter(c => matches(n, c.label)).map(c => ({ type: 'category' as const, id: c.id, label: c.label, to: categoryPath(c.id) })),
    ...facilityHits(detail, n, terminalId),
    ...detail.airlines.map(a => ({ a, rank: airlineRank(a, n, flight) })).filter(x => x.rank !== null).sort((x, y) => x.rank! - y.rank!)
      .map(({ a }) => ({ type: 'airline' as const, id: a.id, label: `${a.nameKo} (${a.code})`, to: `/airlines?q=${a.code}` })),
    ...findGates(detail.gates, q).map(g => ({ type: 'gate' as const, id: g.id, label: `탑승구 ${q.trim()}`, to: `/gates?q=${encodeURIComponent(q.trim())}` })),
    ...detail.routes.filter(r => matches(n, r.name, r.nameLocal, r.number))
      .map(r => ({ type: 'route' as const, id: r.id, label: r.name, to: `/transit/route?id=${r.id}` })),
    ...[...stops.values()].map(s => ({ type: 'stop' as const, id: s.nameKo, label: `${s.nameKo} 가는 방법`, to: `/transit?q=${encodeURIComponent(s.nameKo)}` })),
  ]
  return hits.slice(0, limit)
}
