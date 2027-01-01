import { z } from 'zod'
import type { Airport } from './schema.ts'

export const TRIP_KEY = 'airport-guide:trip:v1'
const point = z.object({ airport: z.string(), terminal: z.string() })
const leg = z.object({ from: point, to: point, date: z.string(), airline: z.string() })
const schema = z.object({ outbound: leg, inbound: leg })
export type Trip = z.infer<typeof schema>
export type Leg = Trip['outbound']
export type Point = Leg['from']

export const emptyLeg = (): Leg => ({
  from: { airport: '', terminal: '' }, to: { airport: '', terminal: '' }, date: '', airline: '',
})

export function tripError(trip: Trip, airports: Airport[]): string | null {
  const { outbound, inbound } = trip
  const points = [outbound.from, outbound.to, inbound.from, inbound.to]
  if (!points.some(p => p.airport)) return '공항을 한 곳 이상 선택하세요.'
  for (const [i, p] of points.entries()) {
    if (!p.airport && !p.terminal) continue
    const airport = airports.find(a => a.id === p.airport && a.hasDetail && a.operating)
    if (!airport || (airport.countryId === 'KR') !== (i === 0 || i === 3)) return '공항을 다시 선택해 주세요.'
  }
  for (const date of [outbound.date, inbound.date]) {
    if (date && !z.iso.date().safeParse(date).success) return '실제 날짜를 2027-03-01 형식으로 적어 주세요.'
  }
  if (outbound.date && inbound.date && inbound.date < outbound.date) return '오는 편 출발 날짜가 가는 편보다 빠릅니다.'
  return null
}

export function readTrip(raw: string | null, airports: Airport[]): Trip | null {
  if (!raw) return null
  const trip = schema.parse(JSON.parse(raw))
  if (tripError(trip, airports)) throw new Error('Invalid trip')
  return trip
}

export function legSummary(leg: Leg, airports: Airport[]) {
  const name = (p: Point) => airports.find(a => a.id === p.airport)?.nameKo ?? '미정'
  return [`${name(leg.from)} → ${name(leg.to)}`, leg.date, leg.airline].filter(Boolean).join(' · ')
}
