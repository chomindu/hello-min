import { z } from 'zod'
import { localDate, localTime } from './time.ts'
import type { Airport } from './schema.ts'

export const TRIP_KEY = 'airport-guide:trip:v1'
const point = z.object({ airport: z.string(), terminal: z.string() })
const leg = z.object({
  from: point, to: point, date: z.string(), airline: z.string(),
  flightNo: z.string().optional(), time: z.string().optional(), arrivalDate: z.string().optional(),
  arrivalTime: z.string().optional(), checkinLead: z.string().optional(), gateLead: z.string().optional(),
  city: z.string().optional(),
})
const checklist = z.partialRecord(z.enum(['prepare','departure','arrival','city','return','home']), z.array(z.string().max(80)).max(3))
const schema = z.object({ outbound: leg, inbound: leg, checklist: checklist.optional().catch(undefined) })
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
  for (const l of [outbound, inbound]) {
    if (l.flightNo && !/^[A-Z0-9]{2}[0-9]{1,4}[A-Z]?$/.test(l.flightNo)) return '편명을 KE123 형식으로 적어 주세요.'
    for (const clock of [l.time, l.arrivalTime]) {
      if (clock && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(clock)) return '시각을 HH:MM 형식으로 적어 주세요.'
    }
    if (l.time && !l.date || l.arrivalTime && !l.arrivalDate) return '시각과 함께 해당 공항의 현지 날짜도 적어 주세요.'
    if ((l.checkinLead || l.gateLead) && !l.time) return '마감 기준을 쓰려면 출발 시각을 입력하세요.'
    for (const minutes of [l.checkinLead, l.gateLead]) {
      if (minutes && (!/^[0-9]{1,4}$/.test(minutes) || +minutes < 1 || +minutes > 1440)) return '마감 기준은 1~1440분 사이의 정수로 적어 주세요.'
    }
  }
  for (const date of [outbound.date, inbound.date, outbound.arrivalDate, inbound.arrivalDate]) {
    if (date && !z.iso.date().safeParse(date).success) return '실제 날짜를 2027-03-01 형식으로 적어 주세요.'
  }
  for (const l of [outbound, inbound]) {
    const start = utcMinutes(l.from, l.date, l.time, airports)
    const end = utcMinutes(l.to, l.arrivalDate, l.arrivalTime, airports)
    if (start !== null && end !== null && end <= start) return '도착 시각이 출발보다 늦어야 합니다. 각 공항의 날짜와 현지 시각을 확인하세요.'
  }
  const arrival = utcMinutes(outbound.to, outbound.arrivalDate, outbound.arrivalTime, airports)
  const returning = utcMinutes(inbound.from, inbound.date, inbound.time, airports)
  if (arrival !== null && returning !== null && returning <= arrival) return '귀국편 출발 시각이 여행지 도착보다 늦어야 합니다.'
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
  return [`${name(leg.from)} → ${name(leg.to)}`, leg.date, leg.airline, leg.flightNo, leg.time && `출발 예정 ${leg.time}`].filter(Boolean).join(' · ')
}

// 대상 공항은 일광 절약 시간을 쓰지 않는다. 현지 달력의 날짜와 분으로 자정 경계를 계산한다.
export function stamp(day: string, clock: string) {
  if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(day) || !/^([01]?[0-9]|2[0-3]):?[0-5][0-9]$/.test(clock)) return null
  const date = new Date(day + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(day)) return null
  const digits = clock.replace(':', '')
  return date.getTime() / 60000 + Number(digits.slice(0, -2)) * 60 + Number(digits.slice(-2))
}

export function display(minutes: number) {
  return new Date(minutes * 60000).toISOString().slice(0, 16).replace('T', ' ')
}


export function savedLeg(trip: Trip | null, key: string, end: 'from' | 'to', airport: string, terminal: string) {
  const l = key === 'outbound' || key === 'inbound' ? trip?.[key] : undefined
  return l && l[end].airport === airport && l[end].terminal === terminal ? l : undefined
}

// 고정 시차를 쓰는 1차 대상 공항에 한해 양쪽 현지 시각을 같은 기준으로 비교한다.
function utcMinutes(point: Point, date: string | undefined, time: string | undefined, airports: Airport[]) {
  const zone = airports.find(a => a.id === point.airport)?.timeZone
  const local = stamp(date ?? '', time ?? '')
  if (!zone || local === null) return null
  const ref = new Date(local * 60000)
  const inZone = stamp(localDate(ref, zone), localTime(ref, zone))
  return inZone === null ? null : local - (inZone - local)
}

export function deadlines(l: Leg, now: Date, zone: string) {
  const flight = stamp(l.date, l.time ?? '')
  const current = stamp(localDate(now, zone), localTime(now, zone))
  if (flight === null || current === null) return null
  return { current, flight, checkin: l.checkinLead ? flight - Number(l.checkinLead) : null,
    gate: l.gateLead ? flight - Number(l.gateLead) : null }
}
