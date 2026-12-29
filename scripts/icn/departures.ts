import type { Airline, Counter } from '../../packages/core/src/schema.ts'
import { mergeChecked } from './merge.ts'

export type Departure = { code: string; airline: string; codeshare: boolean; terminalId: 'T1' | 'CA' | 'T2'; counters: string }
export const DAYS = 7
const SOURCE = 'https://www.data.go.kr/data/15140153/openapi.do'
const TERMINALS: Record<string, Departure['terminalId']> = { P01: 'T1', P02: 'CA', P03: 'T2' }

/** 항공편 번호, 시각, 탑승구는 버리고 항공사와 카운터만 남긴다. */
export function toDeparture(raw: Record<string, string>): Departure {
  const terminalId = TERMINALS[raw.terminalId]
  if (!terminalId || !/^[A-Z0-9]{2}\d/.test(raw.flightId ?? '')) throw new Error(`출발편 자료의 모양이 다릅니다: 터미널 ${raw.terminalId}, 편명 ${raw.flightId}`)
  return { code: raw.flightId.slice(0, 2), airline: raw.airline, codeshare: raw.codeshare === 'Slave', terminalId, counters: raw.chkinRange ?? '' }
}

/** "A01-A18"은 A, "B20-C05"는 B와 C. */
function zonesOf(counters: string): string[] {
  return [...new Set(counters.split(/[,/]/).flatMap(part => {
    const letters = [...part.matchAll(/([A-N])\d*/g)].map(m => m[1].charCodeAt(0))
    if (!letters.length) return []
    const [from, to] = [Math.min(...letters), Math.max(...letters)]
    return Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i))
  }))]
}

/** 실제로 운항하는 항공사마다 체크인하는 터미널과, 열 번에 한 번 이상 쓴 카운터 구역. 탑승동 항공편도 체크인은 제1터미널에서 한다. */
export function summarize(rows: Departure[]): { code: string; airline: string; terminalIds: string[]; zones: string[] }[] {
  const own = rows.filter(r => !r.codeshare)
  return [...new Set(own.map(r => r.code))].sort().map(code => {
    const flights = own.filter(r => r.code === code)
    const used = flights.map(r => zonesOf(r.counters)).filter(z => z.length)
    const zones = [...new Set(used.flat())].sort().filter(z => used.filter(u => u.includes(z)).length * 10 >= used.length)
    return { code, airline: flights[0].airline, terminalIds: [...new Set(flights.map(r => r.terminalId === 'CA' ? 'T1' : r.terminalId))].sort(), zones }
  })
}

const isAuto = (id: string) => id.startsWith('ICN.checkin.')
export const countAuto = (list: Counter[]) => list.filter(c => isAuto(c.id)).length

export function mergeAirlines(old: { airlines: Airline[]; counters: Counter[] }, rows: Departure[], today: string) {
  const seen = new Map(summarize(rows).map(s => [s.code, s]))
  const moved: string[] = []
  const airlines = old.airlines.map((a): Airline => {
    const terminalIds = seen.get(a.code)?.terminalIds
    if (!terminalIds || terminalIds.join() === a.terminalIds.toSorted().join()) return a
    moved.push(`${a.nameKo}: ${a.terminalIds.join('·') || '모름'} → ${terminalIds.join('·')}`)
    // 사람이 확인한 것은 전의 터미널이다
    return { ...a, terminalIds, purchase: a.purchase.status === 'verified' ? { ...a.purchase, status: 'draft' } : a.purchase }
  })
  // 두 터미널을 쓰는 항공사는 터미널마다 구역이 다르다
  const written = new Set(old.counters.filter(c => !isAuto(c.id) && c.use !== 'purchase').map(c => `${c.airlineId} ${c.terminalId} ${c.zone}`))
  const next = airlines.flatMap(a => a.terminalIds.flatMap(terminalId =>
    summarize(rows.filter(r => r.code === a.code && (r.terminalId === 'CA' ? 'T1' : r.terminalId) === terminalId)).flatMap(s => s.zones).map((zone): Counter => ({
      id: `ICN.checkin.${a.code}.${terminalId}.${zone}`, airlineId: a.id, use: 'checkin', terminalId, floor: '3층', area: 'public', zone, hours: { type: 'unknown' },
      description: `${today}부터 ${DAYS}일 동안 쓴 구역`, status: 'draft', sourceUrl: SOURCE, checkedAt: today,
    })))).filter(c => !written.has(`${c.airlineId} ${c.terminalId} ${c.zone}`))
  const { list, added, changed, removed } = mergeChecked(old.counters, next, isAuto, ['description'])
  const known = new Set(airlines.map(a => a.code))
  return { airlines, counters: list, moved, added, changed, removed, unknown: [...seen.values()].filter(s => !known.has(s.code)).map(s => `${s.code} ${s.airline}`) }
}
